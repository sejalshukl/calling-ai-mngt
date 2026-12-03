import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Bot,
  Building2,
  ChevronDown,
  CreditCard,
  FileText,
  LayoutDashboard,
  Megaphone,
  Package,
  PhoneCall,
  Shield,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const navItems = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, permission: 'dashboard.view' },
  { label: 'Organizations', to: '/organizations', icon: Building2, permission: 'organizations.view' },
  { label: 'AI Agents', to: '/agents', icon: Bot, permission: 'agents.view' },
  { label: 'Packages', to: '/packages', icon: Package, permission: 'packages.view' },
  { label: 'Wallets & Payments', to: '/payments', icon: CreditCard, permission: 'wallets.view' },
  { label: 'Finance Ledger', to: '/finance', icon: Wallet, permission: 'finance.view' },
  { label: 'Campaigns', to: '/campaigns', icon: Megaphone, permission: 'campaigns.view' },
  { label: 'Audit Logs', to: '/audit-logs', icon: FileText, permission: 'audit_logs.view' },
];

export const Sidebar: React.FC<SidebarProps> = ({ open, onClose }) => {
  const { admin, hasPermission } = useAuth();
  const location = useLocation();
  const [userMgmtOpen, setUserMgmtOpen] = useState(
    location.pathname.startsWith('/user-management')
  );
  const visibleItems = navItems.filter((item) => hasPermission(item.permission));
  const canManageUsers = hasPermission('roles.manage');

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white shadow-sm">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                Call Force AI
              </span>
              <span className="block text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                {admin?.role?.label ?? 'Admin Panel'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}

          {canManageUsers && (
            <div className="space-y-1 pt-1">
              <button
                type="button"
                onClick={() => setUserMgmtOpen((prev) => !prev)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  location.pathname.startsWith('/user-management')
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Users className="h-4 w-4" />
                  User Management
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${userMgmtOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {userMgmtOpen && (
                <div className="ml-4 space-y-1 border-l border-slate-200 pl-3 dark:border-slate-800">
                  <NavLink
                    to="/user-management/users"
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`
                    }
                  >
                    <Users className="h-3.5 w-3.5" />
                    Users
                  </NavLink>
                  <NavLink
                    to="/user-management/roles"
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`
                    }
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Roles & Permissions
                  </NavLink>
                </div>
              )}
            </div>
          )}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>RBAC Active ({admin?.role?.label ?? 'Admin'})</span>
          </div>
        </div>
      </aside>
    </>
  );
};
