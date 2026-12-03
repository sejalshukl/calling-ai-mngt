<?php

namespace Database\Seeders;

use App\Models\Admin;
use App\Models\Role;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $superRole = Role::where('name', 'super_admin')->first();
        $financeRole = Role::where('name', 'finance')->first();
        $supportRole = Role::where('name', 'support')->first();

        // Keep user's existing admin@gmail.com if present, or seed superadmin@callforce.ai
        $existingGmail = Admin::where('email', 'admin@gmail.com')->first();
        if ($existingGmail) {
            $existingGmail->update(['role_id' => $superRole?->id, 'is_active' => true]);
        } else {
            Admin::updateOrCreate(
                ['email' => 'admin@callforce.ai'],
                [
                    'role_id' => $superRole?->id,
                    'name' => 'Super Admin',
                    'password' => 'Password123!',
                    'is_active' => true,
                ]
            );
        }

        Admin::updateOrCreate(
            ['email' => 'finance@callforce.ai'],
            [
                'role_id' => $financeRole?->id,
                'name' => 'Finance Manager',
                'password' => 'Password123!',
                'is_active' => true,
            ]
        );

        Admin::updateOrCreate(
            ['email' => 'support@callforce.ai'],
            [
                'role_id' => $supportRole?->id,
                'name' => 'Support Specialist',
                'password' => 'Password123!',
                'is_active' => true,
            ]
        );
    }
}
