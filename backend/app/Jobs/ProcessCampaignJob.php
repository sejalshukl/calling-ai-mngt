<?php

namespace App\Jobs;

use App\Models\Campaign;
use App\Models\CampaignContact;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class ProcessCampaignJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(public readonly int $campaignId) {}

    public function handle(): void
    {
        $campaign = Campaign::with('organization')->find($this->campaignId);

        if (! $campaign || ! in_array($campaign->status, ['queued', 'running'], true)) {
            return;
        }

        if ($campaign->status === 'queued') {
            $campaign->update(['status' => 'running']);
        }

        $concurrencyLimit = max(1, (int) ($campaign->organization?->concurrency_limit ?? 5));

        $currentlyDialing = CampaignContact::whereHas('campaign', function ($q) use ($campaign) {
            $q->where('organization_id', $campaign->organization_id)
                ->whereIn('status', ['queued', 'running']);
        })->where('status', 'dialing')->count();

        $availableSlots = $concurrencyLimit - $currentlyDialing;

        if ($availableSlots <= 0) {
            return;
        }

        $pendingContacts = CampaignContact::where('campaign_id', $campaign->id)
            ->where('status', 'pending')
            ->orderBy('id')
            ->limit($availableSlots)
            ->get();

        if ($pendingContacts->isEmpty()) {
            $stillDialing = CampaignContact::where('campaign_id', $campaign->id)
                ->where('status', 'dialing')
                ->exists();

            if (! $stillDialing) {
                $campaign->update([
                    'status' => 'completed',
                    'completed_at' => now(),
                ]);
            }

            return;
        }

        foreach ($pendingContacts as $contact) {
            DialContactJob::dispatch($campaign->id, $contact->id);
        }
    }
}
