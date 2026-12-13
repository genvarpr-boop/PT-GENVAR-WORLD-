import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { ModuleId, ProfileCenterMePayload } from '../../types/ecosystem.ts';
import { NotificationCenterView } from './NotificationCenterView.tsx';
import { MembershipCenterView } from './MembershipCenterView.tsx';
import { SecurityCenterView } from './SecurityCenterView.tsx';

interface StandaloneProfileSectionProps {
  section: 'membership' | 'security' | 'notifications';
  onNavigateModule: (module: ModuleId) => void;
}

export const StandaloneProfileSection: React.FC<StandaloneProfileSectionProps> = ({
  section,
  onNavigateModule,
}) => {
  const { isAuthenticated, authFetch } = useAuth();
  const [payload, setPayload] = useState<ProfileCenterMePayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/profile-center/me');
      if (res.ok) {
        setPayload((await res.json()) as ProfileCenterMePayload);
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, authFetch]);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-[60vh] rounded-2xl border border-blue-500/40 bg-[#060C1D] p-8 flex flex-col items-center justify-center text-center gap-4">
        <Shield className="w-10 h-10 text-emerald-400" />
        <h2 className="text-xl font-extrabold text-white">Autentikasi Diperlukan</h2>
        <p className="text-xs text-slate-300 max-w-md">
          Silakan masuk melalui Portal Login 3D PT GENVAR WORLD untuk mengakses Membership, Keamanan Akun, atau Pusat Notifikasi pribadi Anda.
        </p>
        <button
          type="button"
          onClick={() => onNavigateModule('auth_portal')}
          className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-6 py-3 text-xs font-extrabold text-white cursor-pointer"
        >
          Masuk Sekarang
        </button>
      </div>
    );
  }

  if (loading && !payload) {
    return (
      <div className="min-h-[50vh] rounded-2xl border border-slate-800 bg-[#060C1D] p-10 flex flex-col items-center justify-center gap-3">
        <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin" />
        <p className="text-xs font-bold text-slate-300">Menyiapkan data akun PT GENVAR WORLD...</p>
      </div>
    );
  }

  if (section === 'notifications') {
    return (
      <NotificationCenterView
        payload={payload}
        onRefresh={loadMe}
        onBackDashboard={() => onNavigateModule('user_dashboard')}
      />
    );
  }

  if (section === 'membership') {
    return (
      <MembershipCenterView
        payload={payload}
        onRefresh={loadMe}
        onBackDashboard={() => onNavigateModule('user_dashboard')}
      />
    );
  }

  return (
    <SecurityCenterView
      payload={payload}
      onRefresh={loadMe}
      onBackDashboard={() => onNavigateModule('user_dashboard')}
      onOpenLoginPortal={() => onNavigateModule('auth_portal')}
    />
  );
};
