import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Download, Edit2, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { adminApi, type OrganizationRecord } from '../api/admin';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import type { WalletTransactionItem } from '../types/billing';
import axios from 'axios';

export const OrganizationsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [orgs, setOrgs] = useState<OrganizationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OrganizationRecord | null>(null);
  const [form, setForm] = useState({ name: '', email: '', status: 'active', concurrency_limit: '5' });
  const [saving, setSaving] = useState(false);

  const [detailOrg, setDetailOrg] = useState<OrganizationRecord | null>(null);
  const [detailTxns, setDetailTxns] = useState<WalletTransactionItem[]>([]);

  const loadOrgs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listOrganizations({
        search: search || undefined,
        status: statusFilter || undefined,
        per_page: 25,
      });
      setOrgs(res.data);
    } catch {
      showToast('Failed to load organizations.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    void loadOrgs();
  }, [loadOrgs]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', email: '', status: 'active', concurrency_limit: '5' });
    setModalOpen(true);
  };

  const openEdit = (org: OrganizationRecord) => {
    setEditing(org);
    setForm({
      name: org.name,
      email: org.email ?? '',
      status: org.status,
      concurrency_limit: String(org.concurrency_limit),
    });
    setModalOpen(true);
  };

  const openDetail = async (org: OrganizationRecord) => {
    try {
      const res = await adminApi.getOrganization(org.id);
      setDetailOrg(res.data.organization);
      setDetailTxns(res.data.recent_transactions);
    } catch {
      showToast('Failed to load organization details.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        email: form.email || null,
        status: form.status,
        concurrency_limit: Number(form.concurrency_limit) || 5,
      };
      if (editing) {
        await adminApi.updateOrganization(editing.id, payload);
        showToast('Organization updated.');
      } else {
        await adminApi.createOrganization(payload);
        showToast('Organization created.');
      }
      setModalOpen(false);
      void loadOrgs();
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Save failed.' : 'Save failed.';
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (org: OrganizationRecord) => {
    if (!window.confirm(`Delete "${org.name}"?`)) return;
    try {
      await adminApi.deleteOrganization(org.id);
      showToast('Organization deleted.');
      void loadOrgs();
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Delete failed.' : 'Delete failed.';
      showToast(msg, 'error');
    }
  };

  const handleBulk = async (action: 'activate' | 'deactivate' | 'delete') => {
    if (selectedIds.length === 0) return;
    try {
      await adminApi.bulkOrganizations(selectedIds, action);
      showToast(`Bulk ${action} applied to ${selectedIds.length} organizations.`);
      setSelectedIds([]);
      void loadOrgs();
    } catch {
      showToast('Bulk action failed.', 'error');
    }
  };

  const handleExport = () => {
    const token = localStorage.getItem('cf_admin_token');
    fetch('/api/v1/organizations/export', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'organizations.csv';
        a.click();
        URL.revokeObjectURL(url);
      })
      .catch(() => showToast('Export failed.', 'error'));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Organizations</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage client organizations, concurrency limits, wallets, and AI agent fleets.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission('organizations.export') && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          )}
          {hasPermission('organizations.create') && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              New Organization
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search organizations..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        {selectedIds.length > 0 && hasPermission('organizations.delete') && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleBulk('activate')}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Activate ({selectedIds.length})
            </button>
            <button
              type="button"
              onClick={() => void handleBulk('deactivate')}
              className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Deactivate
            </button>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading organizations...</div>
        ) : orgs.length === 0 ? (
          <div className="flex flex-col items-center p-12 text-center">
            <Building2 className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">No organizations found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === orgs.length && orgs.length > 0}
                      onChange={(e) => setSelectedIds(e.target.checked ? orgs.map((o) => o.id) : [])}
                    />
                  </th>
                  <th className="px-4 py-3.5 font-semibold">Organization</th>
                  <th className="px-4 py-3.5 font-semibold">Agents</th>
                  <th className="px-4 py-3.5 font-semibold">Concurrency</th>
                  <th className="px-4 py-3.5 font-semibold">Wallet</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-4 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {orgs.map((org) => (
                  <tr key={org.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(org.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, org.id] : prev.filter((id) => id !== org.id)
                          )
                        }
                      />
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{org.name}</p>
                      <p className="text-xs text-slate-500">{org.email || org.slug}</p>
                    </td>
                    <td className="px-4 py-4 font-mono">{org.agents_count ?? 0}</td>
                    <td className="px-4 py-4 font-mono">{org.concurrency_limit}</td>
                    <td className="px-4 py-4 font-mono text-emerald-600 dark:text-emerald-400">
                      ${Number(org.wallet?.balance ?? 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-4">
                      <Badge variant={org.status === 'active' ? 'success' : 'neutral'}>{org.status}</Badge>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openDetail(org)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {hasPermission('organizations.update') && (
                          <button
                            type="button"
                            onClick={() => openEdit(org)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Edit"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                        )}
                        {hasPermission('organizations.delete') && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(org)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} title={editing ? 'Edit Organization' : 'Create Organization'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Billing Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Concurrency Limit</label>
              <input
                type="number"
                min="1"
                max="100"
                required
                value={form.concurrency_limit}
                onChange={(e) => setForm({ ...form, concurrency_limit: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailOrg)} title={`Organization — ${detailOrg?.name ?? ''}`} onClose={() => setDetailOrg(null)} maxWidthClass="max-w-2xl">
        {detailOrg && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
              <div>
                <p className="text-xs text-slate-500">Wallet Balance</p>
                <p className="font-mono text-lg font-bold text-emerald-500">${Number(detailOrg.wallet?.balance ?? 0).toFixed(4)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">AI Agents</p>
                <p className="text-lg font-bold">{detailOrg.agents?.length ?? 0}</p>
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase text-slate-500">Agents</h4>
              <div className="space-y-1">
                {(detailOrg.agents ?? []).map((ag) => (
                  <div key={ag.id} className="flex justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800">
                    <span className="font-semibold">{ag.name}</span>
                    <span className="font-mono text-slate-500">{ag.phone_number || 'Web'} • {ag.direction} • {ag.call_type}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase text-slate-500">Recent Wallet Transactions</h4>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {detailTxns.map((tx) => (
                  <div key={tx.id} className="flex justify-between rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-800">
                    <span>{tx.description}</span>
                    <span className="font-mono">{tx.type === 'debit' ? '-' : '+'}{tx.amount}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
