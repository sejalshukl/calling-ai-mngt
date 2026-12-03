import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, ExternalLink, KeyRound, PlusCircle, ShieldCheck, Wallet } from 'lucide-react';
import { billingApi } from '../api/billing';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import type {
  OrganizationSummary,
  PackageItem,
  PaymentItem,
  StripeGatewaySettings,
  WalletItem,
  WalletTransactionItem,
} from '../types/billing';
import axios from 'axios';

export const PaymentsWalletsPage: React.FC = () => {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'wallets' | 'payments' | 'gateway'>('wallets');

  const [wallets, setWallets] = useState<WalletItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [gateway, setGateway] = useState<StripeGatewaySettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Wallet detail & adjustment modal
  const [selectedWallet, setSelectedWallet] = useState<WalletItem | null>(null);
  const [walletTxns, setWalletTxns] = useState<WalletTransactionItem[]>([]);
  const [adjustForm, setAdjustForm] = useState({ direction: 'credit' as 'credit' | 'debit', amount: '', description: '' });
  const [adjusting, setAdjusting] = useState(false);

  // Stripe Checkout modal
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({ organization_id: '', package_id: '' });
  const [creatingCheckout, setCreatingCheckout] = useState(false);

  // Stripe Gateway form
  const [gwForm, setGwForm] = useState({
    is_active: true,
    mode: 'test' as 'test' | 'live',
    publishable_key: '',
    secret_key: '',
    webhook_secret: '',
  });
  const [savingGw, setSavingGw] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [wRes, pRes, oRes, pkgRes, gwRes] = await Promise.all([
        billingApi.listWallets(),
        billingApi.listPayments(),
        billingApi.listOrganizations(),
        billingApi.listPackages({ is_active: 'true' }),
        billingApi.getStripeGateway(),
      ]);
      setWallets(wRes.data);
      setPayments(pRes.data);
      setOrganizations(oRes.data);
      setPackages(pkgRes.data);
      setGateway(gwRes.data);
      setGwForm((prev) => ({
        ...prev,
        is_active: gwRes.data.is_active,
        mode: gwRes.data.mode,
        publishable_key: gwRes.data.publishable_key ?? '',
      }));
    } catch {
      showToast('Failed to load billing data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openWalletDetail = async (orgId: number) => {
    try {
      const res = await billingApi.getWalletDetail(orgId);
      setSelectedWallet(res.data.wallet);
      setWalletTxns(res.data.transactions);
      setAdjustForm({ direction: 'credit', amount: '', description: '' });
    } catch {
      showToast('Failed to load wallet ledger.', 'error');
    }
  };

  const handleAdjustWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWallet) return;
    setAdjusting(true);
    try {
      const res = await billingApi.adjustWallet(selectedWallet.organization_id, adjustForm);
      setSelectedWallet(res.data.wallet);
      setWalletTxns((prev) => [res.data.transaction, ...prev]);
      setAdjustForm({ direction: 'credit', amount: '', description: '' });
      showToast('Wallet balance updated.');
      void loadData();
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Adjustment failed.' : 'Adjustment failed.';
      showToast(msg, 'error');
    } finally {
      setAdjusting(false);
    }
  };

  const handleCreateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCheckout(true);
    try {
      const res = await billingApi.createCheckout({
        organization_id: Number(checkoutForm.organization_id),
        package_id: Number(checkoutForm.package_id),
      });
      showToast('Stripe Checkout Session created.');
      setCheckoutOpen(false);
      void loadData();
      if (res.data.checkout_url) {
        window.open(res.data.checkout_url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.message || 'Checkout failed.' : 'Checkout failed.';
      showToast(msg, 'error');
    } finally {
      setCreatingCheckout(false);
    }
  };

  const handleSaveGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGw(true);
    try {
      const res = await billingApi.updateStripeGateway(gwForm);
      setGateway(res.data);
      setGwForm((prev) => ({ ...prev, secret_key: '', webhook_secret: '' }));
      showToast('Encrypted Stripe credentials saved.');
    } catch {
      showToast('Failed to update Stripe settings.', 'error');
    } finally {
      setSavingGw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Wallets & Payments</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Organization credit wallets, Stripe Checkout sessions, and encrypted gateway keys.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCheckoutOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
        >
          <PlusCircle className="h-4 w-4" />
          New Stripe Checkout
        </button>
      </div>

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        {[
          { id: 'wallets', label: 'Organization Wallets', icon: Wallet },
          { id: 'payments', label: 'Payments', icon: CreditCard },
          { id: 'gateway', label: 'Stripe Gateway (Encrypted)', icon: KeyRound },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading...
        </div>
      ) : tab === 'wallets' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Organization</th>
                <th className="px-6 py-3.5 font-semibold">Balance</th>
                <th className="px-6 py-3.5 font-semibold">Currency</th>
                <th className="px-6 py-3.5 text-right font-semibold">Ledger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {wallets.map((w) => (
                <tr key={w.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">
                    {w.organization?.name ?? `Org #${w.organization_id}`}
                  </td>
                  <td className="px-6 py-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    {Number(w.balance).toFixed(4)}
                  </td>
                  <td className="px-6 py-4 text-slate-500 dark:text-slate-400">{w.currency}</td>
                  <td className="px-6 py-4 text-right">
                    <button
                      type="button"
                      onClick={() => void openWalletDetail(w.organization_id)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      View & Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'payments' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {payments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No Stripe checkout payments recorded yet.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">Organization</th>
                  <th className="px-6 py-3.5 font-semibold">Package</th>
                  <th className="px-6 py-3.5 font-semibold">Amount</th>
                  <th className="px-6 py-3.5 font-semibold">Status</th>
                  <th className="px-6 py-3.5 font-semibold">Stripe Session</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">{p.organization?.name}</td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-300">{p.package?.name ?? '—'}</td>
                    <td className="px-6 py-4 font-mono">${p.amount} {p.currency}</td>
                    <td className="px-6 py-4">
                      <Badge variant={p.status === 'succeeded' ? 'success' : p.status === 'pending' ? 'warning' : 'danger'}>
                        {p.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-500">{p.stripe_session_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleSaveGateway}
          className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center gap-2 rounded-xl bg-indigo-50 p-3 text-xs text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Secret keys are encrypted at rest and never returned in API responses. Leave secret fields blank to keep existing keys.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Mode</label>
              <select
                value={gwForm.mode}
                onChange={(e) => setGwForm({ ...gwForm, mode: e.target.value as 'test' | 'live' })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="test">Test Mode</option>
                <option value="live">Live Mode</option>
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={gwForm.is_active}
                  onChange={(e) => setGwForm({ ...gwForm, is_active: e.target.checked })}
                />
                Gateway Active
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
              Publishable Key
            </label>
            <input
              type="text"
              value={gwForm.publishable_key}
              onChange={(e) => setGwForm({ ...gwForm, publishable_key: e.target.value })}
              placeholder="pk_test_..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Secret Key</label>
              <Badge variant={gateway?.has_secret_key ? 'success' : 'neutral'}>
                {gateway?.has_secret_key ? 'Configured (Encrypted)' : 'Not Set'}
              </Badge>
            </div>
            <input
              type="password"
              value={gwForm.secret_key}
              onChange={(e) => setGwForm({ ...gwForm, secret_key: e.target.value })}
              placeholder="sk_test_... (enter to replace)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">Webhook Secret</label>
              <Badge variant={gateway?.has_webhook_secret ? 'success' : 'neutral'}>
                {gateway?.has_webhook_secret ? 'Configured (Encrypted)' : 'Not Set'}
              </Badge>
            </div>
            <input
              type="password"
              value={gwForm.webhook_secret}
              onChange={(e) => setGwForm({ ...gwForm, webhook_secret: e.target.value })}
              placeholder="whsec_... (enter to replace)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={savingGw}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {savingGw ? 'Saving...' : 'Save Gateway Credentials'}
          </button>
        </form>
      )}

      {/* Wallet Ledger & Adjustment Modal */}
      <Modal
        open={Boolean(selectedWallet)}
        title={`Wallet Ledger — ${selectedWallet?.organization?.name ?? ''}`}
        onClose={() => setSelectedWallet(null)}
        maxWidthClass="max-w-2xl"
      >
        {selectedWallet && (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
              <span className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Current Balance</span>
              <span className="font-mono text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {Number(selectedWallet.balance).toFixed(4)} {selectedWallet.currency}
              </span>
            </div>

            <form onSubmit={handleAdjustWallet} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <select
                value={adjustForm.direction}
                onChange={(e) => setAdjustForm({ ...adjustForm, direction: e.target.value as 'credit' | 'debit' })}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="credit">Credit (+)</option>
                <option value="debit">Debit (-)</option>
              </select>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                required
                placeholder="Amount"
                value={adjustForm.amount}
                onChange={(e) => setAdjustForm({ ...adjustForm, amount: e.target.value })}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                required
                placeholder="Reason / note"
                value={adjustForm.description}
                onChange={(e) => setAdjustForm({ ...adjustForm, description: e.target.value })}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="submit"
                disabled={adjusting}
                className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {adjusting ? 'Applying...' : 'Apply'}
              </button>
            </form>

            <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
              {walletTxns.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">No wallet transactions yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
                    <tr>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Amount</th>
                      <th className="px-3 py-2">After</th>
                      <th className="px-3 py-2">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {walletTxns.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-3 py-2 uppercase font-semibold">{tx.type}</td>
                        <td className="px-3 py-2 font-mono">{tx.amount}</td>
                        <td className="px-3 py-2 font-mono">{tx.balance_after}</td>
                        <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{tx.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Stripe Checkout Modal */}
      <Modal open={checkoutOpen} title="Create Stripe Checkout Session" onClose={() => setCheckoutOpen(false)}>
        <form onSubmit={handleCreateCheckout} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
              Organization
            </label>
            <select
              required
              value={checkoutForm.organization_id}
              onChange={(e) => setCheckoutForm({ ...checkoutForm, organization_id: e.target.value })}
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
              Package
            </label>
            <select
              required
              value={checkoutForm.package_id}
              onChange={(e) => setCheckoutForm({ ...checkoutForm, package_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">Select package...</option>
              {packages.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.name} — ${pkg.price} ({Number(pkg.credits).toFixed(0)} credits)
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCheckoutOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingCheckout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <ExternalLink className="h-4 w-4" />
              {creatingCheckout ? 'Creating...' : 'Launch Checkout'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
