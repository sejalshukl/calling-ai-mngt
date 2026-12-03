import React, { useCallback, useEffect, useState } from 'react';
import { Download, Wallet } from 'lucide-react';
import { adminApi, type CallTransactionRecord, type FinanceSummaryResponse, type OrganizationRecord } from '../api/admin';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/ui/Badge';

export const FinanceLedgerPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<FinanceSummaryResponse | null>(null);
  const [transactions, setTransactions] = useState<CallTransactionRecord[]>([]);
  const [orgs, setOrgs] = useState<OrganizationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [orgId, setOrgId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [profitType, setProfitType] = useState('');

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        organization_id: orgId || undefined,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
        profit_type: profitType || undefined,
      };
      const [sumRes, txRes, orgRes] = await Promise.all([
        adminApi.getFinanceSummary(params),
        adminApi.listFinanceTransactions(params),
        adminApi.listOrganizations({ per_page: 100 }),
      ]);
      setSummary(sumRes.data);
      setTransactions(txRes.data);
      setOrgs(orgRes.data);
    } catch {
      showToast('Failed to load finance ledger.', 'error');
    } finally {
      setLoading(false);
    }
  }, [orgId, fromDate, toDate, profitType, showToast]);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const handleExport = () => {
    const token = localStorage.getItem('cf_admin_token');
    const qs = new URLSearchParams();
    if (orgId) qs.set('organization_id', orgId);
    if (fromDate) qs.set('from_date', fromDate);
    if (toDate) qs.set('to_date', toDate);
    if (profitType) qs.set('profit_type', profitType);

    fetch(`/api/v1/finance/export?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'finance-ledger.csv';
        a.click();
        URL.revokeObjectURL(url);
      })
      .catch(() => showToast('Export failed.', 'error'));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Finance Ledger</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Per-call cost, revenue, profit/loss, and organization margin percentages.
          </p>
        </div>
        {hasPermission('finance.export') && (
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        )}
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-4">
        <select value={orgId} onChange={(e) => setOrgId(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
          <option value="">All Organizations</option>
          {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
        <select value={profitType} onChange={(e) => setProfitType(e.target.value)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
          <option value="">All P&L</option>
          <option value="profit">Profit Only</option>
          <option value="loss">Loss Only</option>
          <option value="breakeven">Break-even</option>
        </select>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs uppercase text-slate-500">Total Revenue</p>
            <p className="mt-1 font-mono text-xl font-bold text-indigo-600 dark:text-indigo-400">${summary.totals.total_revenue}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs uppercase text-slate-500">Total Cost</p>
            <p className="mt-1 font-mono text-xl font-bold text-rose-600 dark:text-rose-400">${summary.totals.total_cost}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs uppercase text-slate-500">Net Profit</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">${summary.totals.total_profit}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs uppercase text-slate-500">Margin %</p>
            <p className="mt-1 font-mono text-xl font-bold">{summary.totals.margin_percentage}%</p>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading call transactions...</div>
        ) : transactions.length === 0 ? (
          <div className="flex flex-col items-center p-12 text-center">
            <Wallet className="h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium">No call transactions recorded yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Cost</th>
                  <th className="px-4 py-3">Revenue</th>
                  <th className="px-4 py-3">Profit</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-4 py-3 font-semibold">{tx.organization?.name}</td>
                    <td className="px-4 py-3">{tx.agent?.name}</td>
                    <td className="px-4 py-3 font-mono">{tx.duration_seconds}s</td>
                    <td className="px-4 py-3 font-mono text-rose-500">${tx.cost}</td>
                    <td className="px-4 py-3 font-mono text-indigo-500">${tx.revenue}</td>
                    <td className={`px-4 py-3 font-mono font-semibold ${Number(tx.profit) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      ${tx.profit}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={tx.status === 'answered' ? 'success' : 'neutral'}>{tx.status}</Badge>
                    </td>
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
