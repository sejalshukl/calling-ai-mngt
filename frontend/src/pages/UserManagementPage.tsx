import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit2, Plus, Save, Search, Shield, UserPlus, Users } from 'lucide-react';
import { adminApi, type PermissionRecord, type RoleRecord } from '../api/admin';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import type { AdminUser } from '../types/auth';
import axios from 'axios';

export const UserManagementPage: React.FC<{ initialTab?: 'users' | 'roles' }> = ({ initialTab = 'users' }) => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'users' | 'roles'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);

  // User filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Role & permission matrix state
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [checkedPerms, setCheckedPerms] = useState<string[]>([]);
  const [savingPerms, setSavingPerms] = useState(false);

  // Create Role modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [newRoleLabel, setNewRoleLabel] = useState('');

  // Create / Edit User modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role_id: '',
    is_active: true,
  });
  const [savingUser, setSavingUser] = useState(false);

  const loadRoles = useCallback(async () => {
    try {
      const rpRes = await adminApi.listRolesAndPermissions();
      setRoles(rpRes.data.roles);
      setPermissions(rpRes.data.permissions);
      if (rpRes.data.roles.length > 0) {
        setSelectedRoleId((prev) => {
          const targetId = prev ?? rpRes.data.roles[0].id;
          const found = rpRes.data.roles.find((r) => r.id === targetId) ?? rpRes.data.roles[0];
          setCheckedPerms(found.permissions);
          return found.id;
        });
      }
    } catch {
      showToast('Failed to load roles & permissions.', 'error');
    }
  }, [showToast]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const admRes = await adminApi.listAdmins({
        search: userSearch || undefined,
        role_id: roleFilter || undefined,
        is_active: statusFilter || undefined,
      });
      setAdmins(admRes.data);
    } catch {
      showToast('Failed to load users.', 'error');
    } finally {
      setLoading(false);
    }
  }, [userSearch, roleFilter, statusFilter, showToast]);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const groupedPermissions = useMemo(() => {
    const groups: Record<string, PermissionRecord[]> = {};
    for (const p of permissions) {
      if (!groups[p.group]) groups[p.group] = [];
      groups[p.group].push(p);
    }
    return groups;
  }, [permissions]);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null;

  const selectRole = (role: RoleRecord) => {
    setSelectedRoleId(role.id);
    setCheckedPerms(role.permissions);
  };

  const togglePerm = (name: string) => {
    setCheckedPerms((prev) => (prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]));
  };

  const handleSavePermissions = async () => {
    if (!selectedRole) return;
    setSavingPerms(true);
    try {
      const res = await adminApi.syncRolePermissions(selectedRole.id, checkedPerms);
      setRoles((prev) => prev.map((r) => (r.id === res.data.id ? res.data : r)));
      setCheckedPerms(res.data.permissions);
      showToast(`Permissions saved for ${res.data.label}.`);
    } catch {
      showToast('Failed to save permissions.', 'error');
    } finally {
      setSavingPerms(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminApi.createRole({ label: newRoleLabel, permissions: [] });
      setRoles((prev) => [...prev, res.data]);
      setNewRoleLabel('');
      setRoleModalOpen(false);
      selectRole(res.data);
      setTab('roles');
      showToast('Role created.');
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Failed.' : 'Failed.';
      showToast(msg, 'error');
    }
  };

  const openCreateUser = () => {
    setEditingUser(null);
    setUserForm({
      name: '',
      email: '',
      password: '',
      role_id: roles[0] ? String(roles[0].id) : '',
      is_active: true,
    });
    setUserModalOpen(true);
  };

  const openEditUser = (adm: AdminUser) => {
    setEditingUser(adm);
    setUserForm({
      name: adm.name,
      email: adm.email,
      password: '',
      role_id: adm.role ? String(adm.role.id) : '',
      is_active: adm.is_active,
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      if (editingUser) {
        await adminApi.updateAdmin(editingUser.id, {
          name: userForm.name,
          email: userForm.email,
          role_id: Number(userForm.role_id),
          is_active: userForm.is_active,
          password: userForm.password || undefined,
        });
        showToast('User updated successfully.');
      } else {
        await adminApi.createAdmin({
          name: userForm.name,
          email: userForm.email,
          password: userForm.password,
          role_id: Number(userForm.role_id),
          is_active: userForm.is_active,
        });
        showToast('User created successfully.');
      }
      setUserModalOpen(false);
      void loadUsers();
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Save failed.' : 'Save failed.';
      showToast(msg, 'error');
    } finally {
      setSavingUser(false);
    }
  };

  const handleQuickToggleActive = async (adm: AdminUser) => {
    try {
      const res = await adminApi.updateAdmin(adm.id, { is_active: !adm.is_active });
      setAdmins((prev) => prev.map((a) => (a.id === res.data.id ? res.data : a)));
      showToast(`${res.data.name} is now ${res.data.is_active ? 'Active' : 'Inactive'}.`);
    } catch {
      showToast('Status update failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">User Management</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage admin users, assign roles, and configure role-based permissions.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setRoleModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Plus className="h-4 w-4" />
            New Role
          </button>
          <button
            type="button"
            onClick={openCreateUser}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <UserPlus className="h-4 w-4" />
            New User
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setTab('users');
            navigate('/user-management/users');
          }}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'users'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
          }`}
        >
          <Users className="h-4 w-4" />
          Users ({admins.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('roles');
            navigate('/user-management/roles');
          }}
          className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'roles'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
          }`}
        >
          <Shield className="h-4 w-4" />
          Roles & Permissions ({roles.length})
        </button>
      </div>

      {tab === 'users' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Roles</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading users...</div>
            ) : admins.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">No users match your filters.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                    <tr>
                      <th className="px-6 py-3.5">User</th>
                      <th className="px-6 py-3.5">Role</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5">Last Login</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {admins.map((adm) => (
                      <tr key={adm.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-6 py-4">
                          <p className="font-semibold text-slate-900 dark:text-white">{adm.name}</p>
                          <p className="text-xs text-slate-500">{adm.email}</p>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={adm.role?.name === 'super_admin' ? 'info' : 'neutral'}>
                            {adm.role?.label ?? 'Unassigned'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={adm.is_active ? 'success' : 'danger'}>
                            {adm.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-500">
                          {adm.last_login_at ? new Date(adm.last_login_at).toLocaleString() : 'Never'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditUser(adm)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                              title="Edit User"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleQuickToggleActive(adm)}
                              className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              {adm.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-4">
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Roles</p>
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => selectRole(r)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                  r.id === selectedRoleId
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>{r.label}</span>
                <span className="font-mono text-xs opacity-70">{r.permissions.length}</span>
              </button>
            ))}
          </div>

          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-3">
            {selectedRole && (
              <>
                <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">{selectedRole.label}</h3>
                    <p className="font-mono text-xs text-slate-500">key: {selectedRole.name}</p>
                  </div>
                  <button
                    type="button"
                    disabled={savingPerms}
                    onClick={() => void handleSavePermissions()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {savingPerms ? 'Saving...' : 'Save Permissions'}
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {Object.entries(groupedPermissions).map(([group, perms]) => (
                    <div key={group} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        {group.replace('_', ' ')}
                      </p>
                      <div className="space-y-2">
                        {perms.map((p) => (
                          <label key={p.id} className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                            <input
                              type="checkbox"
                              checked={checkedPerms.includes(p.name)}
                              onChange={() => togglePerm(p.name)}
                              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                            />
                            <span className="font-mono">{p.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <Modal open={roleModalOpen} title="Create New Role" onClose={() => setRoleModalOpen(false)}>
        <form onSubmit={handleCreateRole} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Role Label</label>
            <input
              required
              value={newRoleLabel}
              onChange={(e) => setNewRoleLabel(e.target.value)}
              placeholder="e.g. Campaign Auditor"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRoleModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Create</button>
          </div>
        </form>
      </Modal>

      <Modal open={userModalOpen} title={editingUser ? `Edit User — ${editingUser.name}` : 'Create User'} onClose={() => setUserModalOpen(false)}>
        <form onSubmit={handleSaveUser} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Full Name</label>
            <input required value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Email</label>
            <input required type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
              {editingUser ? 'New Password (leave blank to keep current)' : 'Password (min 8 chars)'}
            </label>
            <input
              type="password"
              required={!editingUser}
              minLength={8}
              value={userForm.password}
              onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Role</label>
            <select required value={userForm.role_id} onChange={(e) => setUserForm({ ...userForm, role_id: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <option value="">Select role...</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={userForm.is_active} onChange={(e) => setUserForm({ ...userForm, is_active: e.target.checked })} />
            Active account
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUserModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" disabled={savingUser} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
              {savingUser ? 'Saving...' : editingUser ? 'Update User' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
