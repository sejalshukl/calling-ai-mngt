<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Role;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RbacTest extends TestCase
{
    use RefreshDatabase;

    private Admin $superAdmin;

    private Admin $financeAdmin;

    private Admin $supportAdmin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);

        $this->superAdmin = Admin::create([
            'role_id' => Role::where('name', 'super_admin')->firstOrFail()->id,
            'name' => 'Super Admin',
            'email' => 'super@callforce.ai',
            'password' => 'Password123!',
            'is_active' => true,
        ]);

        $this->financeAdmin = Admin::create([
            'role_id' => Role::where('name', 'finance')->firstOrFail()->id,
            'name' => 'Finance Admin',
            'email' => 'finance@callforce.ai',
            'password' => 'Password123!',
            'is_active' => true,
        ]);

        $this->supportAdmin = Admin::create([
            'role_id' => Role::where('name', 'support')->firstOrFail()->id,
            'name' => 'Support Admin',
            'email' => 'support@callforce.ai',
            'password' => 'Password123!',
            'is_active' => true,
        ]);
    }

    public function test_super_admin_has_access_to_all_protected_modules(): void
    {
        Sanctum::actingAs($this->superAdmin);

        $this->getJson('/api/v1/dashboard/summary')->assertOk();
        $this->getJson('/api/v1/organizations')->assertOk();
        $this->getJson('/api/v1/agents')->assertOk();
        $this->getJson('/api/v1/packages')->assertOk();
        $this->getJson('/api/v1/wallets')->assertOk();
        $this->getJson('/api/v1/finance/summary')->assertOk();
        $this->getJson('/api/v1/campaigns')->assertOk();
        $this->getJson('/api/v1/audit-logs')->assertOk();
    }

    public function test_finance_role_can_access_billing_and_finance_but_is_blocked_from_agents_campaigns_and_audit(): void
    {
        Sanctum::actingAs($this->financeAdmin);

        $this->getJson('/api/v1/dashboard/summary')->assertOk();
        $this->getJson('/api/v1/packages')->assertOk();
        $this->getJson('/api/v1/wallets')->assertOk();
        $this->getJson('/api/v1/payments')->assertOk();
        $this->getJson('/api/v1/finance/summary')->assertOk();

        $this->postJson('/api/v1/organizations', ['name' => 'Blocked'])->assertStatus(403);
        $this->getJson('/api/v1/agents')->assertStatus(403);
        $this->getJson('/api/v1/campaigns')->assertStatus(403);
        $this->getJson('/api/v1/audit-logs')->assertStatus(403);
    }

    public function test_support_role_can_manage_orgs_agents_campaigns_but_is_blocked_from_finance_and_destructive_org_delete(): void
    {
        Sanctum::actingAs($this->supportAdmin);

        $this->getJson('/api/v1/organizations')->assertOk();
        $this->getJson('/api/v1/agents')->assertOk();
        $this->getJson('/api/v1/campaigns')->assertOk();

        $this->getJson('/api/v1/dashboard/summary')->assertStatus(403);
        $this->getJson('/api/v1/packages')->assertStatus(403);
        $this->getJson('/api/v1/wallets')->assertStatus(403);
        $this->getJson('/api/v1/finance/summary')->assertStatus(403);
        $this->getJson('/api/v1/audit-logs')->assertStatus(403);
        $this->postJson('/api/v1/organizations/bulk-action', ['ids' => [1], 'action' => 'delete'])->assertStatus(403);
    }

    public function test_super_admin_can_manage_roles_permissions_and_admins_while_others_are_blocked(): void
    {
        Sanctum::actingAs($this->financeAdmin);
        $this->getJson('/api/v1/roles')->assertStatus(403);
        $this->getJson('/api/v1/admins')->assertStatus(403);

        Sanctum::actingAs($this->superAdmin);
        $this->getJson('/api/v1/roles')->assertOk();

        $roleRes = $this->postJson('/api/v1/roles', [
            'label' => 'Auditor',
            'permissions' => ['audit_logs.view'],
        ]);
        $roleRes->assertCreated()->assertJsonPath('data.name', 'auditor');
        $roleId = $roleRes->json('data.id');

        $this->putJson("/api/v1/roles/{$roleId}/permissions", [
            'permissions' => ['audit_logs.view', 'dashboard.view'],
        ])->assertOk()->assertJsonCount(2, 'data.permissions');

        $this->postJson('/api/v1/admins', [
            'name' => 'New Auditor',
            'email' => 'auditor@callforce.ai',
            'password' => 'Password123!',
            'role_id' => $roleId,
            'is_active' => true,
        ])->assertCreated()->assertJsonPath('data.role.name', 'auditor');
    }
}
