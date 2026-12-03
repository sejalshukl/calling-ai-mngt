<?php

namespace App\Services;

use App\Jobs\ProcessCampaignJob;
use App\Models\Campaign;
use App\Models\CampaignContact;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use SplFileObject;

class CampaignService
{
    private const E164_REGEX = '/^\+[1-9]\d{1,14}$/';

    /**
     * Import contacts from CSV/TXT with E.164 validation, deduplication,
     * custom column validation, active-campaign conflict checks, and upload limits.
     *
     * @return array{imported: int, skipped_duplicates: int, skipped_active_conflict: int, invalid_rows: int, errors: array<int, string>}
     */
    public function importContacts(Campaign $campaign, UploadedFile $file): array
    {
        $spl = new SplFileObject($file->getRealPath());
        $spl->setFlags(SplFileObject::READ_CSV | SplFileObject::SKIP_EMPTY | SplFileObject::DROP_NEW_LINE);

        $headers = null;
        $rows = [];

        foreach ($spl as $row) {
            if (! is_array($row) || (count($row) === 1 && ($row[0] === null || trim((string) $row[0]) === ''))) {
                continue;
            }
            if ($headers === null) {
                $headers = array_map(fn ($h) => strtolower(trim((string) $h)), $row);
                continue;
            }
            $rows[] = $row;
        }

        if ($headers === null) {
            throw new RuntimeException('The uploaded CSV file is empty.');
        }

        $phoneCol = array_search('phone_number', $headers, true);
        if ($phoneCol === false) {
            $phoneCol = array_search('phone', $headers, true);
        }
        if ($phoneCol === false) {
            throw new RuntimeException('CSV must contain a "phone_number" or "phone" column.');
        }

        $nameCol = array_search('name', $headers, true);

        // Validate custom column headers
        $customCols = [];
        foreach ($headers as $idx => $colName) {
            if ($idx === $phoneCol || $idx === $nameCol || $colName === '') {
                continue;
            }
            if (! preg_match('/^[a-z0-9_]{1,40}$/', $colName)) {
                throw new RuntimeException("Invalid custom column name \"{$colName}\". Use lowercase alphanumeric and underscores only.");
            }
            $customCols[$idx] = $colName;
        }

        $remainingCapacity = max(0, $campaign->max_contacts - $campaign->total_contacts);
        if (count($rows) > $remainingCapacity && $remainingCapacity === 0) {
            throw new RuntimeException("Campaign contact limit ({$campaign->max_contacts}) reached.");
        }

        $existingInCampaign = CampaignContact::where('campaign_id', $campaign->id)
            ->pluck('phone_number')
            ->flip()
            ->all();

        $activeOrgNumbers = CampaignContact::whereHas('campaign', function ($q) use ($campaign) {
            $q->where('organization_id', $campaign->organization_id)
                ->where('id', '!=', $campaign->id)
                ->whereIn('status', Campaign::ACTIVE_STATUSES);
        })->pluck('phone_number')->flip()->all();

        $seenInCsv = [];
        $toInsert = [];
        $skippedDuplicates = 0;
        $skippedActiveConflict = 0;
        $invalidRows = 0;
        $errors = [];
        $now = now();

        foreach ($rows as $rowIndex => $row) {
            if (count($toInsert) >= $remainingCapacity) {
                throw new RuntimeException("Upload exceeds campaign contact limit ({$campaign->max_contacts}).");
            }

            $rawPhone = trim((string) ($row[$phoneCol] ?? ''));
            if (! preg_match(self::E164_REGEX, $rawPhone)) {
                $invalidRows++;
                if (count($errors) < 10) {
                    $errors[] = 'Row '.($rowIndex + 2).": Invalid E.164 phone number \"{$rawPhone}\".";
                }
                continue;
            }

            if (isset($seenInCsv[$rawPhone]) || isset($existingInCampaign[$rawPhone])) {
                $skippedDuplicates++;
                continue;
            }

            if (isset($activeOrgNumbers[$rawPhone])) {
                $skippedActiveConflict++;
                continue;
            }

            $customFields = [];
            foreach ($customCols as $idx => $colName) {
                $val = isset($row[$idx]) ? trim((string) $row[$idx]) : '';
                if (strlen($val) > 255) {
                    $invalidRows++;
                    if (count($errors) < 10) {
                        $errors[] = 'Row '.($rowIndex + 2).": Custom column \"{$colName}\" exceeds 255 characters.";
                    }
                    continue 2;
                }
                if ($val !== '') {
                    $customFields[$colName] = $val;
                }
            }

            $seenInCsv[$rawPhone] = true;
            $toInsert[] = [
                'campaign_id' => $campaign->id,
                'phone_number' => $rawPhone,
                'name' => $nameCol !== false ? (trim((string) ($row[$nameCol] ?? '')) ?: null) : null,
                'custom_fields' => empty($customFields) ? null : json_encode($customFields),
                'status' => 'pending',
                'attempts' => 0,
                'duration_seconds' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if (! empty($toInsert)) {
            DB::transaction(function () use ($campaign, $toInsert) {
                foreach (array_chunk($toInsert, 500) as $chunk) {
                    CampaignContact::insert($chunk);
                }
                $campaign->increment('total_contacts', count($toInsert));
            });
        }

        return [
            'imported' => count($toInsert),
            'skipped_duplicates' => $skippedDuplicates,
            'skipped_active_conflict' => $skippedActiveConflict,
            'invalid_rows' => $invalidRows,
            'errors' => $errors,
        ];
    }

    public function start(Campaign $campaign): Campaign
    {
        if (! in_array($campaign->status, ['draft', 'stopped'], true)) {
            throw new RuntimeException('Only draft or stopped campaigns can be started.');
        }

        if ($campaign->total_contacts === 0) {
            throw new RuntimeException('Cannot start a campaign with zero contacts.');
        }

        $this->ensureAgentHasNoOtherActiveCampaign($campaign);
        $this->ensureNoActiveNumberConflicts($campaign);

        $campaign->update([
            'status' => 'queued',
            'started_at' => $campaign->started_at ?? now(),
            'completed_at' => null,
        ]);

        ProcessCampaignJob::dispatch($campaign->id);

        return $campaign->fresh();
    }

    public function pause(Campaign $campaign): Campaign
    {
        if (! in_array($campaign->status, ['queued', 'running'], true)) {
            throw new RuntimeException('Only queued or running campaigns can be paused.');
        }

        $campaign->update(['status' => 'paused']);

        return $campaign->fresh();
    }

    public function resume(Campaign $campaign): Campaign
    {
        if ($campaign->status !== 'paused') {
            throw new RuntimeException('Only paused campaigns can be resumed.');
        }

        $this->ensureAgentHasNoOtherActiveCampaign($campaign);

        $campaign->update(['status' => 'running']);

        ProcessCampaignJob::dispatch($campaign->id);

        return $campaign->fresh();
    }

    public function stop(Campaign $campaign): Campaign
    {
        if (! in_array($campaign->status, ['queued', 'running', 'paused'], true)) {
            throw new RuntimeException('Only active campaigns can be stopped.');
        }

        $campaign->update([
            'status' => 'stopped',
            'completed_at' => now(),
        ]);

        return $campaign->fresh();
    }

    private function ensureAgentHasNoOtherActiveCampaign(Campaign $campaign): void
    {
        $conflict = Campaign::where('agent_id', $campaign->agent_id)
            ->where('id', '!=', $campaign->id)
            ->whereIn('status', Campaign::ACTIVE_STATUSES)
            ->exists();

        if ($conflict) {
            throw new RuntimeException('This agent already has another active campaign.');
        }
    }

    private function ensureNoActiveNumberConflicts(Campaign $campaign): void
    {
        $pendingNumbers = CampaignContact::where('campaign_id', $campaign->id)
            ->where('status', 'pending')
            ->pluck('phone_number');

        if ($pendingNumbers->isEmpty()) {
            return;
        }

        $conflict = CampaignContact::whereIn('phone_number', $pendingNumbers)
            ->whereHas('campaign', function ($q) use ($campaign) {
                $q->where('organization_id', $campaign->organization_id)
                    ->where('id', '!=', $campaign->id)
                    ->whereIn('status', Campaign::ACTIVE_STATUSES);
            })
            ->exists();

        if ($conflict) {
            throw new RuntimeException('One or more contacts are already in another active campaign for this organization.');
        }
    }
}
