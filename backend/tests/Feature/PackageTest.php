<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Organization;
use App\Models\Package;
use App\Models\PackagePurchase;
use App\Models\Role;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PackageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $admin = Admin::create([
            'role_id' => Role::where('name', 'super_admin')->firstOrFail()->id,
            'name' => 'Admin',
            'email' => 'admin@callforce.ai',
            'password' => 'Password123!',
            'is_active' => true,
        ]);
        Sanctum::actingAs($admin);
    }

    public function test_admin_can_crud_packages(): void
    {
        $create = $this->postJson('/api/v1/packages', [
            'name' => 'Pro Voice Pack',
            'description' => '500 AI minutes',
            'price' => '99.50',
            'credits' => '150.2500',
            'is_active' => true,
        ]);

        $create->assertCreated()
            ->assertJsonPath('data.name', 'Pro Voice Pack')
            ->assertJsonPath('data.price', '99.50')
            ->assertJsonPath('data.credits', '150.2500');

        $packageId = $create->json('data.id');

        $this->getJson('/api/v1/packages')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        $this->putJson("/api/v1/packages/{$packageId}", [
            'price' => '129.00',
            'is_active' => false,
        ])->assertOk()
            ->assertJsonPath('data.price', '129.00')
            ->assertJsonPath('data.is_active', false);

        $this->deleteJson("/api/v1/packages/{$packageId}")
            ->assertOk();

        $this->assertDatabaseMissing('packages', ['id' => $packageId]);
    }

    public function test_cannot_delete_package_with_existing_purchases(): void
    {
        $org = Organization::create([
            'name' => 'Acme Corp',
            'slug' => 'acme-corp',
            'status' => 'active',
        ]);

        $package = Package::create([
            'name' => 'Starter',
            'slug' => 'starter',
            'price' => '25.00',
            'credits' => '25.0000',
            'is_active' => true,
        ]);

        PackagePurchase::create([
            'organization_id' => $org->id,
            'package_id' => $package->id,
            'amount' => '25.00',
            'credits' => '25.0000',
            'status' => 'completed',
        ]);

        $this->deleteJson("/api/v1/packages/{$package->id}")
            ->assertStatus(422)
            ->assertJsonPath('success', false);
    }
}
