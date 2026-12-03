<?php

namespace Database\Seeders;

use App\Models\Organization;
use App\Models\Wallet;
use Illuminate\Database\Seeder;

class OrganizationSeeder extends Seeder
{
    public function run(): void
    {
        $orgs = [
            ['name' => 'Apex Health Systems', 'slug' => 'apex-health-systems', 'email' => 'billing@apexhealth.example', 'status' => 'active', 'concurrency_limit' => 10],
            ['name' => 'Nova Realty Group', 'slug' => 'nova-realty-group', 'email' => 'ops@novarealty.example', 'status' => 'active', 'concurrency_limit' => 5],
            ['name' => 'Vanguard Logistics', 'slug' => 'vanguard-logistics', 'email' => 'finance@vanguard.example', 'status' => 'active', 'concurrency_limit' => 8],
        ];

        foreach ($orgs as $orgData) {
            $org = Organization::updateOrCreate(['slug' => $orgData['slug']], $orgData);
            Wallet::firstOrCreate(
                ['organization_id' => $org->id],
                ['balance' => '250.0000', 'currency' => 'USD']
            );
        }
    }
}
