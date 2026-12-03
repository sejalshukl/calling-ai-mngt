<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\AdminResource;
use App\Http\Traits\ApiResponse;
use App\Models\Admin;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function login(LoginRequest $request): JsonResponse
    {
        $admin = Admin::with('role.permissions')->where('email', $request->validated('email'))->first();

        if (! $admin || ! Hash::check($request->validated('password'), $admin->password)) {
            return $this->error('Invalid email or password.', 401);
        }

        if (! $admin->is_active) {
            return $this->error('Your admin account is inactive. Please contact a Super Admin.', 403);
        }

        $admin->forceFill(['last_login_at' => now()])->save();

        $token = $admin->createToken('admin-panel')->plainTextToken;

        $this->auditLogger->log('admin.login', $admin, null, ['email' => $admin->email], $admin->id, $request);

        return $this->success([
            'token' => $token,
            'admin' => new AdminResource($admin),
        ], 'Authenticated successfully.');
    }

    public function me(Request $request): JsonResponse
    {
        $admin = $request->user()->load('role.permissions');

        return $this->success(new AdminResource($admin), 'Admin profile retrieved.');
    }

    public function logout(Request $request): JsonResponse
    {
        $admin = $request->user();
        $this->auditLogger->log('admin.logout', $admin, null, null, $admin?->id, $request);
        $admin?->currentAccessToken()?->delete();

        return $this->success(null, 'Logged out successfully.');
    }
}
