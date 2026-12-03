<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\AdminResource;
use App\Http\Traits\ApiResponse;
use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class RoleController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function index(): JsonResponse
    {
        $roles = Role::with('permissions')->orderBy('id')->get()->map(fn (Role $r) => [
            'id' => $r->id,
            'name' => $r->name,
            'label' => $r->label,
            'permissions' => $r->permissions->pluck('name')->values()->all(),
        ]);

        $permissions = Permission::orderBy('group')->orderBy('id')->get()->map(fn (Permission $p) => [
            'id' => $p->id,
            'name' => $p->name,
            'group' => $p->group,
        ]);

        return $this->success([
            'roles' => $roles,
            'permissions' => $permissions,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'label' => ['required', 'string', 'max:100'],
            'name' => ['nullable', 'string', 'max:50', 'unique:roles,name'],
            'permissions' => ['sometimes', 'array'],
            'permissions.*' => ['string', 'exists:permissions,name'],
        ]);

        $name = $data['name'] ?? Str::slug($data['label'], '_');
        if (Role::where('name', $name)->exists()) {
            return $this->error('A role with this name already exists.', 422);
        }

        $role = Role::create([
            'name' => $name,
            'label' => $data['label'],
        ]);

        if (! empty($data['permissions'])) {
            $permIds = Permission::whereIn('name', $data['permissions'])->pluck('id')->all();
            $role->permissions()->sync($permIds);
        }

        $this->auditLogger->log('role.created', $role, null, ['name' => $role->name, 'label' => $role->label]);

        return $this->success([
            'id' => $role->id,
            'name' => $role->name,
            'label' => $role->label,
            'permissions' => $role->permissions()->pluck('name')->values()->all(),
        ], 'Role created successfully.', 201);
    }

    public function syncPermissions(Request $request, Role $role): JsonResponse
    {
        $data = $request->validate([
            'permissions' => ['required', 'array'],
            'permissions.*' => ['string', 'exists:permissions,name'],
        ]);

        $perms = $data['permissions'];
        if ($role->name === 'super_admin' && ! in_array('roles.manage', $perms, true)) {
            $perms[] = 'roles.manage';
        }

        $old = $role->permissions()->pluck('name')->values()->all();
        $permIds = Permission::whereIn('name', $perms)->pluck('id')->all();
        $role->permissions()->sync($permIds);

        $updated = $role->permissions()->pluck('name')->values()->all();
        $this->auditLogger->log('role.permissions_updated', $role, ['permissions' => $old], ['permissions' => $updated]);

        return $this->success([
            'id' => $role->id,
            'name' => $role->name,
            'label' => $role->label,
            'permissions' => $updated,
        ], 'Permissions updated successfully.');
    }

    public function admins(Request $request): JsonResponse
    {
        $query = Admin::with('role.permissions');

        if ($search = $request->string('search')->trim()->value()) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($roleId = $request->input('role_id')) {
            $query->where('role_id', $roleId);
        }

        if ($request->has('is_active') && $request->input('is_active') !== '') {
            $query->where('is_active', filter_var($request->input('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        $admins = $query->orderBy('id')->get();

        return $this->success(AdminResource::collection($admins));
    }

    public function storeAdmin(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:admins,email'],
            'password' => ['required', 'string', 'min:8'],
            'role_id' => ['required', 'integer', 'exists:roles,id'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $admin = Admin::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role_id' => $data['role_id'],
            'is_active' => $data['is_active'] ?? true,
        ]);

        $this->auditLogger->log('admin.created', $admin, null, ['email' => $admin->email, 'role_id' => $admin->role_id]);

        return $this->success(new AdminResource($admin->load('role.permissions')), 'Admin user created.', 201);
    }

    public function updateAdmin(Request $request, Admin $admin): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'email' => ['sometimes', 'email', 'max:150', Rule::unique('admins', 'email')->ignore($admin->id)],
            'password' => ['nullable', 'string', 'min:8'],
            'role_id' => ['sometimes', 'integer', 'exists:roles,id'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (array_key_exists('password', $data) && ($data['password'] === null || $data['password'] === '')) {
            unset($data['password']);
        }

        if ($request->user()?->id === $admin->id) {
            if (array_key_exists('is_active', $data) && ! $data['is_active']) {
                return $this->error('You cannot deactivate your own active session.', 422);
            }
            $superRoleId = Role::where('name', 'super_admin')->value('id');
            if (array_key_exists('role_id', $data) && $superRoleId && (int) $data['role_id'] !== (int) $superRoleId) {
                return $this->error('You cannot remove your own Super Admin role.', 422);
            }
        }

        $old = $admin->only(['name', 'email', 'role_id', 'is_active']);
        $admin->update($data);

        $this->auditLogger->log('admin.updated', $admin, $old, $admin->fresh()->only(['name', 'email', 'role_id', 'is_active']));

        return $this->success(new AdminResource($admin->fresh('role.permissions')), 'Admin user updated.');
    }
}
