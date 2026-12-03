<?php

namespace Tests\Feature;

use App\Models\Admin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_ok(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'ok');
    }

    public function test_admin_can_login_fetch_profile_and_logout(): void
    {
        $admin = Admin::create([
            'name' => 'Super Admin',
            'email' => 'admin@callforce.ai',
            'password' => 'Password123!',
            'is_active' => true,
        ]);

        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'email' => 'admin@callforce.ai',
            'password' => 'Password123!',
        ]);

        $loginResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.admin.email', $admin->email)
            ->assertJsonStructure([
                'success',
                'message',
                'data' => ['token', 'admin' => ['id', 'name', 'email', 'is_active']],
            ]);

        $token = $loginResponse->json('data.token');

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.email', $admin->email);

        $this->withHeader('Authorization', 'Bearer '.$token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_inactive_admin_cannot_login(): void
    {
        Admin::create([
            'name' => 'Inactive Admin',
            'email' => 'inactive@callforce.ai',
            'password' => 'Password123!',
            'is_active' => false,
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'inactive@callforce.ai',
            'password' => 'Password123!',
        ])->assertStatus(403)
            ->assertJsonPath('success', false);
    }

    public function test_invalid_credentials_return_401(): void
    {
        $this->postJson('/api/v1/auth/login', [
            'email' => 'missing@callforce.ai',
            'password' => 'WrongPassword',
        ])->assertStatus(401)
            ->assertJsonPath('success', false);
    }
}
