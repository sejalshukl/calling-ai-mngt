import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, Pause, Play, Plus, RefreshCw, Square, Upload, Users } from 'lucide-react';
import { billingApi } from '../api/billing';
import { campaignApi } from '../api/campaign';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import type { OrganizationSummary } from '../types/billing';
import type { AgentSummary, CampaignContactItem, CampaignItem, ImportReport } from '../types/campaign';
import axios from 'axios';

const statusBadge = (status: CampaignItem['status']) => {
  switch (status) {
    case 'running':
    case 'queued':
      return 'info';
    case 'completed':
      return 'success';
    case 'paused':
      return 'warning';
    case 'stopped':
      return 'danger';
    default:
      return 'neutral';
  }
};

export const CampaignsPage: React.FC = () => {
  const { showToast } = useToast();
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    organization_id: '',
    agent_id: '',
    name: '',
    outbound_number: '+14155552671',
    max_contacts: '1000',
  });
  const [creating, setCreating] = useState(false);

  // Import CSV modal
  const [importTarget, setImportTarget] = useState<CampaignItem | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<ImportReport | null>(null);

  // Contacts modal
  const [contactsTarget, setContactsTarget] = useState<CampaignItem | null>(null);
  const [contacts, setContacts] = useState<CampaignContactItem[]>([]);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, oRes] = await Promise.all([
        campaignApi.listCampaigns({ status: statusFilter || undefined }),
        billingApi.listOrganizations(),
      ]);
      setCampaigns(cRes.data);
      setOrganizations(oRes.data);
    } catch {
      showToast('Failed to load campaigns.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  // Auto-refresh live progress every 2s while any campaign is queued or running
  useEffect(() => {
    const hasActive = campaigns.some((c) => c.status === 'queued' || c.status === 'running');
    if (!hasActive) return;

    const timer = setInterval(() => {
      void campaignApi.listCampaigns({ status: statusFilter || undefined }).then((res) => {
        setCampaigns(res.data);
      });
    }, 2000);

    return () => clearInterval(timer);
  }, [campaigns, statusFilter]);

  useEffect(() => {
    if (!form.organization_id) {
      setAgents([]);
      return;
    }
    void campaignApi.listAgents(Number(form.organization_id)).then((res) => setAgents(res.data));
  }, [form.organization_id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await campaignApi.createCampaign({
        organization_id: Number(form.organization_id),
        agent_id: Number(form.agent_id),
        name: form.name,
        outbound_number: form.outbound_number,
        max_contacts: Number(form.max_contacts) || 1000,
      });
      showToast('Campaign created.');
      setCreateOpen(false);
      setForm({ organization_id: '', agent_id: '', name: '', outbound_number: '+14155552671', max_contacts: '1000' });
      void loadCampaigns();
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Creation failed.' : 'Creation failed.';
      showToast(msg, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importTarget || !file) return;
    setImporting(true);
    try {
      const res = await campaignApi.importContacts(importTarget.id, file);
      setImportReport(res.data.report);
      showToast(`Imported ${res.data.report.imported} contacts.`);
      void loadCampaigns();
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Import failed.' : 'Import failed.';
      showToast(msg, 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleAction = async (id: number, action: 'start' | 'pause' | 'resume' | 'stop') => {
    try {
      await campaignApi[action](id);
      showToast(`Campaign ${action}ed.`);
      void loadCampaigns();
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Action failed.' : 'Action failed.';
      showToast(msg, 'error');
      void loadCampaigns();
    }
  };

  const openContacts = async (campaign: CampaignItem) => {
    setContactsTarget(campaign);
    try {
      const res = await campaignApi.getContacts(campaign.id);
      setContacts(res.data);
    } catch {
      showToast('Failed to load contacts.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Outbound Campaigns</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create AI dialing campaigns, import E.164 contacts, and monitor live queue progress.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadCampaigns()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            New Campaign
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="queued">Queued</option>
          <option value="running">Running</option>
          <option value="paused">Paused</option>
          <option value="stopped">Stopped</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading campaigns...</div>
        ) : campaigns.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <Megaphone className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">No campaigns yet</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Create an outbound campaign and upload a CSV contact list.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">Campaign</th>
                  <th className="px-6 py-3.5 font-semibold">Organization & Agent</th>
                  <th className="px-6 py-3.5 font-semibold">Status</th>
                  <th className="px-6 py-3.5 font-semibold">Progress</th>
                  <th className="px-6 py-3.5 text-right font-semibold">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{c.name}</p>
                      <p className="font-mono text-xs text-slate-500">{c.outbound_number}</p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-slate-800 dark:text-slate-200">{c.organization?.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{c.agent?.name}</p>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={statusBadge(c.status)}>{c.status}</Badge>
                    </td>
                    <td className="px-6 py-4">
                      <div className="w-40">
                        <div className="mb-1 flex justify-between text-xs text-slate-600 dark:text-slate-300">
                          <span>
                            {c.processed_contacts}/{c.total_contacts}
                          </span>
                          <span>{c.progress_percentage}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className="h-full bg-indigo-600 transition-all"
                            style={{ width: `${c.progress_percentage}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setImportTarget(c);
                            setFile(null);
                            setImportReport(null);
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          title="Import CSV"
                        >
                          <Upload className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void openContacts(c)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                          title="View Contacts"
                        >
                          <Users className="h-4 w-4" />
                        </button>
                        {(c.status === 'draft' || c.status === 'stopped') && (
                          <button
                            type="button"
                            onClick={() => void handleAction(c.id, 'start')}
                            className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-500"
                            title="Start"
                          >
                            <Play className="h-4 w-4" />
                          </button>
                        )}
                        {(c.status === 'running' || c.status === 'queued') && (
                          <button
                            type="button"
                            onClick={() => void handleAction(c.id, 'pause')}
                            className="rounded-lg bg-amber-500 p-1.5 text-white hover:bg-amber-400"
                            title="Pause"
                          >
                            <Pause className="h-4 w-4" />
                          </button>
                        )}
                        {c.status === 'paused' && (
                          <button
                            type="button"
                            onClick={() => void handleAction(c.id, 'resume')}
                            className="rounded-lg bg-indigo-600 p-1.5 text-white hover:bg-indigo-500"
                            title="Resume"
                          >
                            <Play className="h-4 w-4" />
                          </button>
                        )}
                        {['queued', 'running', 'paused'].includes(c.status) && (
                          <button
                            type="button"
                            onClick={() => void handleAction(c.id, 'stop')}
                            className="rounded-lg bg-rose-600 p-1.5 text-white hover:bg-rose-500"
                            title="Stop"
                          >
                            <Square className="h-4 w-4" />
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

      {/* Create Campaign Modal */}
      <Modal open={createOpen} title="Create Outbound Campaign" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
              Organization
            </label>
            <select
              required
              value={form.organization_id}
              onChange={(e) => setForm({ ...form, organization_id: e.target.value, agent_id: '' })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">Select organization...</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
              AI Agent
            </label>
            <select
              required
              disabled={!form.organization_id}
              value={form.agent_id}
              onChange={(e) => setForm({ ...form, agent_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">Select agent...</option>
              {agents.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.name} ({ag.call_type})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
              Campaign Name
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                Outbound Number (E.164)
              </label>
              <input
                type="text"
                required
                value={form.outbound_number}
                onChange={(e) => setForm({ ...form, outbound_number: e.target.value })}
                placeholder="+14155552671"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                Max Contacts
              </label>
              <input
                type="number"
                min="1"
                max="10000"
                required
                value={form.max_contacts}
                onChange={(e) => setForm({ ...form, max_contacts: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Campaign'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={Boolean(importTarget)}
        title={`Import Contacts — ${importTarget?.name ?? ''}`}
        onClose={() => setImportTarget(null)}
      >
        <form onSubmit={handleImport} className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Upload a CSV with a <code className="font-mono">phone_number</code> (E.164) column and optional{' '}
            <code className="font-mono">name</code> or lowercase custom columns.
          </p>
          <input
            type="file"
            accept=".csv,.txt"
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {importReport && (
            <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
              <p>Imported: <strong>{importReport.imported}</strong></p>
              <p>Skipped Duplicates: <strong>{importReport.skipped_duplicates}</strong></p>
              <p>Active Campaign Conflicts: <strong>{importReport.skipped_active_conflict}</strong></p>
              <p>Invalid Rows: <strong>{importReport.invalid_rows}</strong></p>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setImportTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={importing || !file}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {importing ? 'Importing...' : 'Upload CSV'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Contacts Modal */}
      <Modal
        open={Boolean(contactsTarget)}
        title={`Contacts — ${contactsTarget?.name ?? ''}`}
        onClose={() => setContactsTarget(null)}
        maxWidthClass="max-w-2xl"
      >
        <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
          {contacts.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">No contacts uploaded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                <tr>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Attempts</th>
                  <th className="px-3 py-2">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {contacts.map((ct) => (
                  <tr key={ct.id}>
                    <td className="px-3 py-2 font-mono">{ct.phone_number}</td>
                    <td className="px-3 py-2">{ct.name || '—'}</td>
                    <td className="px-3 py-2 uppercase font-semibold">{ct.status}</td>
                    <td className="px-3 py-2">{ct.attempts}</td>
                    <td className="px-3 py-2">{ct.duration_seconds}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Modal>
    </div>
  );
};
