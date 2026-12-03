<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        $permissions = [
            ['name' => 'dashboard.view', 'group' => 'dashboard'],
            ['name' => 'organizations.view', 'group' => 'organizations'],
            ['name' => 'organizations.create', 'group' => 'organizations'],
            ['name' => 'organizations.update', 'group' => 'organizations'],
            ['name' => 'organizations.delete', 'group' => 'organizations'],
            ['name' => 'organizations.export', 'group' => 'organizations'],
            ['name' => 'agents.view', 'group' => 'agents'],
            ['name' => 'agents.create', 'group' => 'agents'],
            ['name' => 'agents.update', 'group' => 'agents'],
            ['name' => 'agents.delete', 'group' => 'agents'],
            ['name' => 'packages.view', 'group' => 'packages'],
            ['name' => 'packages.manage', 'group' => 'packages'],
            ['name' => 'wallets.view', 'group' => 'wallets'],
            ['name' => 'wallets.adjust', 'group' => 'wallets'],
            ['name' => 'payments.view', 'group' => 'payments'],
            ['name' => 'payments.checkout', 'group' => 'payments'],
            ['name' => 'payments.gateway', 'group' => 'payments'],
            ['name' => 'finance.view', 'group' => 'finance'],
            ['name' => 'finance.export', 'group' => 'finance'],
            ['name' => 'campaigns.view', 'group' => 'campaigns'],
            ['name' => 'campaigns.manage', 'group' => 'campaigns'],
            ['name' => 'audit_logs.view', 'group' => 'audit_logs'],
            ['name' => 'roles.manage', 'group' => 'roles'],
        ];

        $permIds = [];
        foreach ($permissions as $perm) {
            $record = Permission::updateOrCreate(['name' => $perm['name']], $perm);
            $permIds[$perm['name']] = $record->id;
        }

        $superAdmin = Role::updateOrCreate(['name' => 'super_admin'], ['label' => 'Super Admin']);
        $superAdmin->permissions()->sync(array_values($permIds));

        $finance = Role::updateOrCreate(['name' => 'finance'], ['label' => 'Finance']);
        $finance->permissions()->sync(array_map(fn ($n) => $permIds[$n], [
            'dashboard.view',
            'organizations.view',
            'packages.view',
            'packages.manage',
            'wallets.view',
            'wallets.adjust',
            'payments.view',
            'payments.checkout',
            'payments.gateway',
            'finance.view',
            'finance.export',
        ]));

        $support = Role::updateOrCreate(['name' => 'support'], ['label' => 'Support']);
        $support->permissions()->sync(array_map(fn ($n) => $permIds[$n], [
            'organizations.view',
            'organizations.create',
            'organizations.update',
            'agents.view',
            'agents.create',
            'agents.update',
            'campaigns.view',
            'campaigns.manage',
        ]));
    }
}
