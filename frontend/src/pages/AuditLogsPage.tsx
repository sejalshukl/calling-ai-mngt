import React, { useCallback, useEffect, useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { adminApi, type AuditLogRecord } from '../api/admin';
import { useToast } from '../context/ToastContext';

export const AuditLogsPage: React.FC = () => {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listAuditLogs({ action: action || undefined });
      setLogs(res.data);
    } catch {
      showToast('Failed to load audit logs.', 'error');
    } finally {
      setLoading(false);
    }
  }, [action, showToast]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Audit Logs</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Immutable trail of admin authentication, tenant changes, and platform actions.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={action}
            onChange={(e) => setAction(e.target.value)}
            placeholder="Filter by action (e.g. organization.created, admin.login)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-4 text-sm outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading audit logs...</div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center p-12 text-center">
            <FileText className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium">No audit logs found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Admin</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400">{log.action}</td>
                    <td className="px-4 py-3">{log.admin ? `${log.admin.name} (${log.admin.email})` : 'System'}</td>
                    <td className="px-4 py-3 font-mono">{log.auditable_type ? `${log.auditable_type} #${log.auditable_id}` : '—'}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{log.ip_address || '—'}</td>
                    <td className="px-4 py-3 text-slate-500">{log.created_at ? new Date(log.created_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
