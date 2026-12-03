<?php

namespace App\Jobs;

use App\Models\CallTransaction;
use App\Models\Campaign;
use App\Models\CampaignContact;
use App\Services\FakeDialerService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;

class DialContactJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public readonly int $campaignId,
        public readonly int $contactId,
    ) {}

    public function handle(FakeDialerService $dialer): void
    {
        $campaign = Campaign::with('agent')->find($this->campaignId);

        // Always respect current campaign status before dialing
        if (! $campaign || $campaign->status !== 'running') {
            return;
        }

        $contact = CampaignContact::where('id', $this->contactId)
            ->where('campaign_id', $campaign->id)
            ->first();

        if (! $contact || $contact->status !== 'pending') {
            return;
        }

        $contact->update([
            'status' => 'dialing',
            'last_attempt_at' => now(),
        ]);

        $result = $dialer->dial($campaign->outbound_number, $contact->phone_number);

        DB::transaction(function () use ($campaign, $contact, $result) {
            $contact->update([
                'status' => $result['status'],
                'attempts' => $contact->attempts + 1,
                'duration_seconds' => $result['duration_seconds'],
                'error_message' => $result['error_message'],
            ]);

            CallTransaction::create([
                'organization_id' => $campaign->organization_id,
                'agent_id' => $campaign->agent_id,
                'campaign_id' => $campaign->id,
                'campaign_contact_id' => $contact->id,
                'direction' => 'outbound',
                'call_type' => $campaign->agent?->call_type ?? 'sip',
                'from_number' => $campaign->outbound_number,
                'to_number' => $contact->phone_number,
                'duration_seconds' => $result['duration_seconds'],
                'cost' => $result['cost'],
                'revenue' => $result['revenue'],
                'profit' => $result['profit'],
                'status' => $result['status'],
                'called_at' => now(),
            ]);

            $campaign->increment('processed_contacts');
            if ($result['status'] === 'answered') {
                $campaign->increment('successful_calls');
            } else {
                $campaign->increment('failed_calls');
            }
        });

        ProcessCampaignJob::dispatch($campaign->id);
    }
}
