<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Agent;
use App\Models\CallTransaction;
use App\Models\Organization;
use App\Models\Role;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FinanceAndDashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);

        $admin = Admin::create([
            'role_id' => Role::where('name', 'finance')->firstOrFail()->id,
            'name' => 'Finance Admin',
            'email' => 'finance@callforce.ai',
            'password' => 'Password123!',
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);
    }

    public function test_dashboard_and_finance_totals_and_margin_are_accurate(): void
    {
        $org = Organization::create(['name' => 'Alpha Co', 'slug' => 'alpha-co', 'status' => 'active']);
        $agent = Agent::create(['organization_id' => $org->id, 'name' => 'Alpha Bot', 'status' => 'active']);

        CallTransaction::create([
            'organization_id' => $org->id,
            'agent_id' => $agent->id,
            'duration_seconds' => 60,
            'cost' => '2.0000',
            'revenue' => '10.0000',
            'profit' => '8.0000',
            'status' => 'answered',
            'called_at' => now(),
        ]);

        CallTransaction::create([
            'organization_id' => $org->id,
            'agent_id' => $agent->id,
            'duration_seconds' => 30,
            'cost' => '3.0000',
            'revenue' => '2.0000',
            'profit' => '-1.0000',
            'status' => 'declined',
            'called_at' => now(),
        ]);

        $this->getJson('/api/v1/dashboard/summary')
            ->assertOk()
            ->assertJsonPath('data.active_organizations', 1)
            ->assertJsonPath('data.active_agents', 1)
            ->assertJsonPath('data.total_calls', 2)
            ->assertJsonPath('data.total_revenue', '12.0000')
            ->assertJsonPath('data.total_cost', '5.0000')
            ->assertJsonPath('data.total_profit', '7.0000');

        $this->getJson('/api/v1/finance/summary')
            ->assertOk()
            ->assertJsonPath('data.totals.total_revenue', '12.0000')
            ->assertJsonPath('data.totals.total_profit', '7.0000')
            ->assertJsonPath('data.totals.margin_percentage', '58.33');

        $this->getJson('/api/v1/finance/transactions?profit_type=loss')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        $this->get('/api/v1/finance/export')->assertOk();
    }
}
