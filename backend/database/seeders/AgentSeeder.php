<?php

namespace Database\Seeders;

use App\Models\Agent;
use App\Models\Organization;
use Illuminate\Database\Seeder;

class AgentSeeder extends Seeder
{
    public function run(): void
    {
        $orgs = Organization::all();

        foreach ($orgs as $index => $org) {
            Agent::updateOrCreate(
                ['organization_id' => $org->id, 'name' => "{$org->name} Outbound AI"],
                [
                    'phone_number' => '+1415555010'.($index + 1),
                    'voice' => 'alloy',
                    'languages' => ['en-US'],
                    'call_transfer_enabled' => true,
                    'transfer_number' => '+1415555099'.($index + 1),
                    'direction' => 'outbound',
                    'call_type' => 'sip',
                    'status' => 'active',
                ]
            );
        }
    }
}
