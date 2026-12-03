<?php

namespace Database\Seeders;

use App\Models\Agent;
use App\Models\CallTransaction;
use App\Models\Organization;
use Carbon\Carbon;
use Illuminate\Database\Seeder;

class CallTransactionSeeder extends Seeder
{
    public function run(): void
    {
        if (CallTransaction::count() >= 50) {
            return;
        }

        $orgs = Organization::with('agents')->get();
        if ($orgs->isEmpty()) {
            return;
        }

        $year = now()->year;
        // Realistic monthly growth curve (Jan -> Dec)
        $monthlyProfile = [
            1 => ['calls' => 12, 'rev_base' => 14.50, 'cost_base' => 6.20],
            2 => ['calls' => 15, 'rev_base' => 18.20, 'cost_base' => 7.40],
            3 => ['calls' => 18, 'rev_base' => 24.80, 'cost_base' => 9.60],
            4 => ['calls' => 16, 'rev_base' => 21.40, 'cost_base' => 8.80],
            5 => ['calls' => 22, 'rev_base' => 31.60, 'cost_base' => 11.90],
            6 => ['calls' => 26, 'rev_base' => 38.40, 'cost_base' => 14.10],
            7 => ['calls' => 24, 'rev_base' => 34.90, 'cost_base' => 13.20],
            8 => ['calls' => 29, 'rev_base' => 44.50, 'cost_base' => 16.00],
            9 => ['calls' => 32, 'rev_base' => 49.80, 'cost_base' => 17.40],
            10 => ['calls' => 36, 'rev_base' => 56.20, 'cost_base' => 19.30],
            11 => ['calls' => 40, 'rev_base' => 64.90, 'cost_base' => 21.50],
            12 => ['calls' => 45, 'rev_base' => 74.00, 'cost_base' => 24.10],
        ];

        $statuses = ['answered', 'answered', 'answered', 'declined', 'unanswered', 'failed'];
        $rows = [];
        $now = now();

        foreach ($monthlyProfile as $month => $cfg) {
            $count = $cfg['calls'];
            for ($i = 0; $i < $count; $i++) {
                $org = $orgs[$i % $orgs->count()];
                $agent = $org->agents->first() ?? Agent::where('organization_id', $org->id)->first();
                if (! $agent) {
                    continue;
                }

                $status = $statuses[($i + $month) % count($statuses)];
                $duration = $status === 'answered' ? random_int(45, 210) : ($status === 'declined' ? random_int(3, 10) : 0);

                $revPerCall = bcdiv((string) $cfg['rev_base'], (string) $count, 4);
                $costPerCall = bcdiv((string) $cfg['cost_base'], (string) $count, 4);

                $revenue = $status === 'answered' ? bcmul($revPerCall, '1.2500', 4) : '0.0000';
                $cost = $status === 'answered' ? $costPerCall : ($status === 'failed' ? '0.0150' : '0.0250');
                $profit = bcsub($revenue, $cost, 4);

                $calledAt = Carbon::create($year, $month, min(28, 1 + ($i % 27)), random_int(8, 19), random_int(0, 59), 0);

                $rows[] = [
                    'organization_id' => $org->id,
                    'agent_id' => $agent->id,
                    'campaign_id' => null,
                    'campaign_contact_id' => null,
                    'direction' => 'outbound',
                    'call_type' => $agent->call_type ?? 'sip',
                    'from_number' => $agent->phone_number ?? '+14155550100',
                    'to_number' => '+1415555'.str_pad((string) random_int(1000, 9999), 4, '0', STR_PAD_LEFT),
                    'duration_seconds' => $duration,
                    'cost' => $cost,
                    'revenue' => $revenue,
                    'profit' => $profit,
                    'status' => $status,
                    'called_at' => $calledAt,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        foreach (array_chunk($rows, 200) as $chunk) {
            CallTransaction::insert($chunk);
        }
    }
}
