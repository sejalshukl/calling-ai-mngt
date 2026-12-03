<?php

namespace Database\Seeders;

use App\Models\Package;
use Illuminate\Database\Seeder;

class PackageSeeder extends Seeder
{
    public function run(): void
    {
        $packages = [
            [
                'name' => 'Starter Voice Pack',
                'slug' => 'starter-voice-pack',
                'description' => 'Entry credit bundle for pilot AI voice campaigns.',
                'price' => '49.00',
                'credits' => '50.0000',
                'is_active' => true,
            ],
            [
                'name' => 'Growth Scale Pack',
                'slug' => 'growth-scale-pack',
                'description' => 'High-volume outbound & inbound AI agent credits with bonus margin.',
                'price' => '199.00',
                'credits' => '225.0000',
                'is_active' => true,
            ],
            [
                'name' => 'Enterprise AI Pack',
                'slug' => 'enterprise-ai-pack',
                'description' => 'Dedicated enterprise credit pool for multi-agent fleets.',
                'price' => '799.00',
                'credits' => '1000.0000',
                'is_active' => true,
            ],
        ];

        foreach ($packages as $package) {
            Package::updateOrCreate(['slug' => $package['slug']], $package);
        }
    }
}
