import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const RoleGuard: React.FC<{ permission: string; children: React.ReactNode }> = ({ permission, children }) => {
  const { hasPermission } = useAuth();

  if (!hasPermission(permission)) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 p-12 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
        <ShieldAlert className="h-10 w-10 text-rose-500" />
        <h3 className="mt-3 text-lg font-bold text-rose-800 dark:text-rose-200">Access Restricted</h3>
        <p className="mt-1 text-sm text-rose-600 dark:text-rose-300">
          Your role does not have the <code className="font-mono">{permission}</code> permission.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
