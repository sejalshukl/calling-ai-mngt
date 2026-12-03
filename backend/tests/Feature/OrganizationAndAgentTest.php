<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Role;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrganizationAndAgentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);

        $admin = Admin::create([
            'role_id' => Role::where('name', 'super_admin')->firstOrFail()->id,
            'name' => 'Super Admin',
            'email' => 'super@callforce.ai',
            'password' => 'Password123!',
            'is_active' => true,
        ]);

        Sanctum::actingAs($admin);
    }

    public function test_organization_crud_bulk_action_detail_and_export(): void
    {
        $create = $this->postJson('/api/v1/organizations', [
            'name' => 'Horizon AI',
            'email' => 'ops@horizon.example',
            'concurrency_limit' => 8,
        ]);

        $create->assertCreated()->assertJsonPath('data.name', 'Horizon AI');
        $orgId = $create->json('data.id');

        $this->getJson("/api/v1/organizations/{$orgId}")
            ->assertOk()
            ->assertJsonPath('data.organization.name', 'Horizon AI');

        $this->putJson("/api/v1/organizations/{$orgId}", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive');

        $this->postJson('/api/v1/organizations/bulk-action', [
            'ids' => [$orgId],
            'action' => 'activate',
        ])->assertOk()->assertJsonPath('data.affected', 1);

        $this->get('/api/v1/organizations/export')->assertOk();

        $this->deleteJson("/api/v1/organizations/{$orgId}")->assertOk();
        $this->assertSoftDeleted('organizations', ['id' => $orgId]);
    }

    public function test_agent_crud(): void
    {
        $orgId = $this->postJson('/api/v1/organizations', ['name' => 'Delta Corp'])->json('data.id');

        $create = $this->postJson('/api/v1/agents', [
            'organization_id' => $orgId,
            'name' => 'Delta Support Bot',
            'phone_number' => '+14155550199',
            'voice' => 'nova',
            'languages' => ['en-US', 'es-ES'],
            'call_transfer_enabled' => true,
            'transfer_number' => '+14155550888',
            'direction' => 'both',
            'call_type' => 'sip',
        ]);

        $create->assertCreated()->assertJsonPath('data.name', 'Delta Support Bot');
        $agentId = $create->json('data.id');

        $this->putJson("/api/v1/agents/{$agentId}", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive');

        $this->deleteJson("/api/v1/agents/{$agentId}")->assertOk();
        $this->assertSoftDeleted('agents', ['id' => $agentId]);
    }
}
