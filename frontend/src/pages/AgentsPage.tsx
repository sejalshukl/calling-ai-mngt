import React, { useCallback, useEffect, useState } from 'react';
import { Bot, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { adminApi, type AgentRecord, type OrganizationRecord } from '../api/admin';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import axios from 'axios';

export const AgentsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [orgs, setOrgs] = useState<OrganizationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AgentRecord | null>(null);
  const [form, setForm] = useState({
    organization_id: '',
    name: '',
    phone_number: '',
    voice: 'alloy',
    languages: 'en-US',
    call_transfer_enabled: false,
    transfer_number: '',
    direction: 'outbound',
    call_type: 'sip',
    status: 'active',
  });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, oRes] = await Promise.all([
        adminApi.listAgents({ search: search || undefined, per_page: 50 }),
        adminApi.listOrganizations({ per_page: 100 }),
      ]);
      setAgents(aRes.data);
      setOrgs(oRes.data);
    } catch {
      showToast('Failed to load AI agents.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      organization_id: '',
      name: '',
      phone_number: '',
      voice: 'alloy',
      languages: 'en-US',
      call_transfer_enabled: false,
      transfer_number: '',
      direction: 'outbound',
      call_type: 'sip',
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEdit = (agent: AgentRecord) => {
    setEditing(agent);
    setForm({
      organization_id: String(agent.organization_id),
      name: agent.name,
      phone_number: agent.phone_number ?? '',
      voice: agent.voice,
      languages: (agent.languages ?? ['en-US']).join(', '),
      call_transfer_enabled: agent.call_transfer_enabled,
      transfer_number: agent.transfer_number ?? '',
      direction: agent.direction,
      call_type: agent.call_type,
      status: agent.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        organization_id: Number(form.organization_id),
        name: form.name,
        phone_number: form.phone_number || null,
        voice: form.voice,
        languages: form.languages.split(',').map((s) => s.trim()).filter(Boolean),
        call_transfer_enabled: form.call_transfer_enabled,
        transfer_number: form.call_transfer_enabled && form.transfer_number ? form.transfer_number : null,
        direction: form.direction,
        call_type: form.call_type,
        status: form.status,
      };
      if (editing) {
        await adminApi.updateAgent(editing.id, payload);
        showToast('AI Agent updated.');
      } else {
        await adminApi.createAgent(payload);
        showToast('AI Agent created.');
      }
      setModalOpen(false);
      void loadData();
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Save failed.' : 'Save failed.';
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (agent: AgentRecord) => {
    if (!window.confirm(`Delete agent "${agent.name}"?`)) return;
    try {
      await adminApi.deleteAgent(agent.id);
      showToast('AI Agent deleted.');
      void loadData();
    } catch {
      showToast('Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">AI Agents</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Configure voice bots, SIP/Web call types, languages, and call transfer routing.
          </p>
        </div>
        {hasPermission('agents.create') && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            New AI Agent
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search agents by name or phone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading AI agents...</div>
        ) : agents.length === 0 ? (
          <div className="flex flex-col items-center p-12 text-center">
            <Bot className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium">No AI agents found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">Agent</th>
                  <th className="px-6 py-3.5 font-semibold">Organization</th>
                  <th className="px-6 py-3.5 font-semibold">Voice / Lang</th>
                  <th className="px-6 py-3.5 font-semibold">Type</th>
                  <th className="px-6 py-3.5 font-semibold">Status</th>
                  <th className="px-6 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {agents.map((ag) => (
                  <tr key={ag.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{ag.name}</p>
                      <p className="font-mono text-xs text-slate-500">{ag.phone_number || 'No DID'}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300">{ag.organization?.name}</td>
                    <td className="px-6 py-4 text-xs">{ag.voice} • {(ag.languages ?? []).join(', ')}</td>
                    <td className="px-6 py-4 text-xs uppercase font-semibold">{ag.direction} / {ag.call_type}</td>
                    <td className="px-6 py-4">
                      <Badge variant={ag.status === 'active' ? 'success' : 'neutral'}>{ag.status}</Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex gap-1.5">
                        {hasPermission('agents.update') && (
                          <button type="button" onClick={() => openEdit(ag)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                            <Edit2 className="h-4 w-4" />
                          </button>
                        )}
                        {hasPermission('agents.delete') && (
                          <button type="button" onClick={() => void handleDelete(ag)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10">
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

      <Modal open={modalOpen} title={editing ? 'Edit AI Agent' : 'Create AI Agent'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Organization</label>
            <select
              required
              value={form.organization_id}
              onChange={(e) => setForm({ ...form, organization_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">Select organization...</option>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Phone (E.164)</label>
              <input value={form.phone_number} placeholder="+14155550101" onChange={(e) => setForm({ ...form, phone_number: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Voice</label>
              <input value={form.voice} onChange={(e) => setForm({ ...form, voice: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Languages</label>
              <input value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <option value="outbound">Outbound</option>
              <option value="inbound">Inbound</option>
              <option value="both">Both</option>
            </select>
            <select value={form.call_type} onChange={(e) => setForm({ ...form, call_type: e.target.value })} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <option value="sip">SIP</option>
              <option value="web">Web</option>
            </select>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.call_transfer_enabled} onChange={(e) => setForm({ ...form, call_transfer_enabled: e.target.checked })} />
            Enable Call Transfer
          </label>
          {form.call_transfer_enabled && (
            <input value={form.transfer_number} placeholder="+14155550999" onChange={(e) => setForm({ ...form, transfer_number: e.target.value })} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Saving...' : 'Save Agent'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
