import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Crown,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GenmartCategoryItem,
  GenmartDisputeReportItem,
  GenmartFeatureStatusItem,
  GenmartOrderEntry,
  GenmartPaymentTxItem,
  GenmartProductItem,
  GenmartPromoItem,
  GenmartStoreItem,
} from '../../types/ecosystem.ts';

interface OwnerOverviewPayload {
  stats: {
    totalUsers: number;
    totalBuyers: number;
    totalSellers: number;
    totalStores: number;
    verifiedStores: number;
    totalProducts: number;
    totalOrders: number;
    verifiedPaidOrders: number;
    pendingOrders: number;
    refundedOrders: number;
    paidRevenueIdr: number;
    pendingRevenueIdr: number;
    totalApprovedCommissionsIdr: number;
    openDisputes: number;
    unreadAlertsCount: number;
  };
  categoryBreakdown: Record<string, number>;
  users: Array<{ id: number; email: string; displayName: string; role: string }>;
  stores: GenmartStoreItem[];
  products: GenmartProductItem[];
  orders: GenmartOrderEntry[];
  payments: GenmartPaymentTxItem[];
  disputes: GenmartDisputeReportItem[];
  logs: Array<{
    id: number;
    eventKind: string;
    severity: string;
    title: string;
    message: string;
    actorEmail: string;
    isReadByOwner: boolean;
    createdAt: string;
  }>;
  categories: GenmartCategoryItem[];
  promotions: GenmartPromoItem[];
  featureStatuses: GenmartFeatureStatusItem[];
}

export const GenmartOwnerControlCenter: React.FC<{
  getToken: () => Promise<string | null>;
  onRefreshPublic: () => Promise<void>;
  onToast: (msg: string, isErr?: boolean) => void;
}> = ({ getToken, onRefreshPublic, onToast }) => {
  const [data, setData] = useState<OwnerOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [newCat, setNewCat] = useState({ name: '', subcategories: '' });
  const [newPromo, setNewPromo] = useState({
    promoCode: '',
    title: '',
    discountPct: '10',
    minSpendIdr: '100000',
    usageLimit: '100',
  });
  const [roleForm, setRoleForm] = useState({ email: '', genmartRole: 'moderator' });
  const [announceForm, setAnnounceForm] = useState({ title: '', message: '' });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await megaApiFetch<OwnerOverviewPayload>('/api/genmart/owner/overview');
      setData(res);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memuat Owner Control Center', true);
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Real-time Owner Alert WebSocket subscription
  useEffect(() => {
    let closed = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/genmart`);
    ws.onopen = async () => {
      const token = await getToken().catch(() => null);
      if (token && !closed) {
        ws.send(JSON.stringify({ type: 'subscribe', channel: 'owner:alerts', token }));
      }
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { type?: string; alert?: { title: string } };
        if (msg.type === 'owner:alert' && msg.alert) {
          onToast(`Notifikasi Owner: ${msg.alert.title}`);
          loadOverview();
        }
      } catch {
        // ignore
      }
    };
    return () => {
      closed = true;
      ws.close();
    };
  }, [getToken, loadOverview, onToast]);

  const downloadWithAuth = async (url: string, filename: string) => {
    try {
      const token = await getToken();
      const resp = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Gagal mengunduh file laporan');
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
      onToast(`Berhasil mengunduh ${filename}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunduh laporan', true);
    }
  };

  const verifyPayment = async (txId: number, action: 'approve' | 'reject' | 'refund') => {
    try {
      await megaApiFetch(`/api/genmart/owner/payments/${txId}/verify`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      await Promise.all([loadOverview(), onRefreshPublic()]);
      onToast(`Transaksi #${txId} diperbarui (${action.toUpperCase()}).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memproses transaksi', true);
    }
  };

  const verifyStore = async (storeId: number, verificationStatus: 'verified' | 'suspended') => {
    try {
      await megaApiFetch(`/api/genmart/owner/stores/${storeId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus }),
      });
      await Promise.all([loadOverview(), onRefreshPublic()]);
      onToast(`Status verifikasi toko #${storeId} diubah.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui toko', true);
    }
  };

  const resolveDispute = async (id: number, status: 'resolved' | 'rejected') => {
    try {
      await megaApiFetch(`/api/genmart/owner/disputes/${id}/resolve`, {
        method: 'PATCH',
        body: JSON.stringify({ status, resolutionNote: `Ditinjau Owner PT GENVAR WORLD (${status})` }),
      });
      await loadOverview();
      onToast(`Tiket #${id} diselesaikan (${status}).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui sengketa', true);
    }
  };

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/genmart/owner/categories', {
        method: 'POST',
        body: JSON.stringify(newCat),
      });
      setNewCat({ name: '', subcategories: '' });
      await Promise.all([loadOverview(), onRefreshPublic()]);
      onToast('Kategori baru GENMART ditambahkan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah kategori', true);
    }
  };

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/genmart/owner/promotions', {
        method: 'POST',
        body: JSON.stringify(newPromo),
      });
      setNewPromo({ promoCode: '', title: '', discountPct: '10', minSpendIdr: '100000', usageLimit: '100' });
      await Promise.all([loadOverview(), onRefreshPublic()]);
      onToast('Promo platform baru diterbitkan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat promo', true);
    }
  };

  const assignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/genmart/owner/roles', {
        method: 'PATCH',
        body: JSON.stringify(roleForm),
      });
      setRoleForm({ email: '', genmartRole: 'moderator' });
      await loadOverview();
      onToast('Hak akses RBAC GENMART diperbarui.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui hak akses', true);
    }
  };

  const postAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/genmart/owner/announcements', {
        method: 'POST',
        body: JSON.stringify(announceForm),
      });
      setAnnounceForm({ title: '', message: '' });
      await Promise.all([loadOverview(), onRefreshPublic()]);
      onToast('Pengumuman resmi dipublikasikan ke halaman GENMART.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menerbitkan pengumuman', true);
    }
  };

  const markAlertsRead = async () => {
    await megaApiFetch('/api/genmart/owner/notifications/read-all', { method: 'POST' });
    await loadOverview();
  };

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-700 bg-[#0A1833] p-8 text-center text-sm text-slate-300">
        Memuat GENMART Super Admin — Owner Control Center...
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-[#07152E] via-[#0E244D] to-[#08302A] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300 flex items-center gap-1.5">
            <Crown className="w-4 h-4 text-amber-300" />
            GENMART SUPER ADMIN — OWNER: PT GENVAR WORLD
          </p>
          <h2 className="text-xl font-extrabold text-white mt-1">
            Pusat Kendali Pemilik, Audit Pembayaran &amp; Laporan Resmi
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Seluruh angka berasal langsung dari PostgreSQL secara real-time (0 transaksi palsu).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as 'daily' | 'weekly' | 'monthly' | 'yearly')}
            className="rounded-xl bg-[#071124] border border-slate-600 px-3 py-2 text-xs text-white"
          >
            <option value="daily">Harian</option>
            <option value="weekly">Mingguan</option>
            <option value="monthly">Bulanan</option>
            <option value="yearly">Tahunan</option>
          </select>
          <button
            type="button"
            onClick={() => downloadWithAuth(`/api/genmart/owner/report/pdf?period=${period}`, `genmart-report-${period}.pdf`)}
            className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4" /> Unduh PDF
          </button>
          <button
            type="button"
            onClick={() => downloadWithAuth(`/api/genmart/owner/report/xlsx?period=${period}`, `genmart-report-${period}.xlsx`)}
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4" /> Unduh Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => downloadWithAuth('/api/genmart/owner/backup', 'genmart-backup.json')}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5"
          >
            <Database className="w-4 h-4" /> Backup JSON
          </button>
          <button
            type="button"
            onClick={loadOverview}
            className="p-2 rounded-xl bg-slate-800 text-slate-200 hover:text-white"
            title="Segarkan Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Real-Time Global Overview KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Pengguna', value: data.stats.totalUsers },
          { label: 'Toko Terdaftar', value: `${data.stats.verifiedStores}/${data.stats.totalStores}` },
          { label: 'Produk Aktif', value: data.stats.totalProducts },
          { label: 'Pesanan Riil', value: data.stats.totalOrders },
          { label: 'Pendapatan Lunas', value: `Rp ${data.stats.paidRevenueIdr.toLocaleString('id-ID')}` },
          { label: 'Komisi Affiliasi', value: `Rp ${data.stats.totalApprovedCommissionsIdr.toLocaleString('id-ID')}` },
        ].map((k) => (
          <div key={k.label} className="rounded-xl bg-[#0A1833] border border-slate-700/70 p-3.5">
            <p className="text-[11px] text-slate-400 uppercase">{k.label}</p>
            <p className="text-base font-extrabold text-white mt-1 tabular-nums truncate">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Payment Verification Queue & Real-Time Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Antrean Rekonsiliasi &amp; Verifikasi Pembayaran ({data.payments.length})
          </h3>
          {data.payments.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada transaksi pembayaran yang masuk.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {data.payments.map((tx) => (
                <div key={tx.id} className="rounded-xl bg-[#071124] border border-slate-800 p-3 space-y-2 text-xs">
                  <div className="flex justify-between font-bold text-white">
                    <span>{tx.referenceCode} ({tx.paymentMethod})</span>
                    <span className="tabular-nums text-emerald-400">Rp {tx.amountIdr.toLocaleString('id-ID')}</span>
                  </div>
                  <p className="text-slate-400">
                    Status: <strong className="text-sky-300 uppercase">{tx.verificationStatus}</strong> · Trace/Ref: {tx.gatewayTraceId || '—'}
                  </p>
                  {tx.verificationStatus !== 'verified_paid' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => verifyPayment(tx.id, 'approve')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verifikasi Lunas
                      </button>
                      <button
                        type="button"
                        onClick={() => verifyPayment(tx.id, 'reject')}
                        className="px-2.5 py-1 rounded-lg bg-rose-600/20 text-rose-300 font-bold inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Tolak
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-300" />
              Notifikasi Real-Time &amp; Log Keamanan ({data.stats.unreadAlertsCount} baru)
            </h3>
            <button
              type="button"
              onClick={markAlertsRead}
              className="text-[11px] text-sky-300 hover:underline"
            >
              Tandai Dibaca
            </button>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {data.logs.map((l) => (
              <div
                key={l.id}
                className={`rounded-xl p-3 text-xs border ${
                  l.isReadByOwner
                    ? 'bg-[#071124] border-slate-800'
                    : 'bg-blue-900/20 border-blue-500/40'
                }`}
              >
                <div className="flex justify-between font-bold text-white">
                  <span>{l.title}</span>
                  <span className="text-[10px] uppercase text-slate-400">{l.eventKind}</span>
                </div>
                <p className="text-slate-300 mt-0.5">{l.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Store Verification & Dispute Resolution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Store className="w-4 h-4 text-sky-400" />
            Verifikasi &amp; Manajemen Penjual ({data.stores.length})
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {data.stores.map((s) => (
              <div key={s.id} className="rounded-xl bg-[#071124] border border-slate-800 p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-white">{s.name}</p>
                  <p className="text-slate-400">{s.storeTier} · {s.city} · Status: {s.verificationStatus}</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => verifyStore(s.id, 'verified')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => verifyStore(s.id, 'suspended')}
                    className="px-2.5 py-1 rounded-lg bg-rose-600/20 text-rose-300 font-bold"
                  >
                    Suspend
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            Sengketa, Retur &amp; Laporan Trust/Safety ({data.disputes.length})
          </h3>
          {data.disputes.length === 0 ? (
            <p className="text-xs text-slate-400">Tidak ada laporan sengketa terbuka.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {data.disputes.map((d) => (
                <div key={d.id} className="rounded-xl bg-[#071124] border border-slate-800 p-3 text-xs space-y-1.5">
                  <div className="flex justify-between font-bold text-white">
                    <span>{d.ticketUid} · {d.reason}</span>
                    <span className="text-amber-300 uppercase">{d.status}</span>
                  </div>
                  <p className="text-slate-400">{d.details}</p>
                  {d.status === 'open' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => resolveDispute(d.id, 'resolved')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        Selesaikan
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveDispute(d.id, 'rejected')}
                        className="px-2.5 py-1 rounded-lg bg-slate-700 text-slate-200 font-bold"
                      >
                        Tolak
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Management Tools: Custom Categories, Promos, RBAC, Announcements */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={createCategory} className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-sky-400" /> Tambah Kategori Baru GENMART
          </h4>
          <input
            required
            placeholder="Nama Kategori Baru..."
            value={newCat.name}
            onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <input
            placeholder="Subkategori (pisahkan dengan koma)"
            value={newCat.subcategories}
            onChange={(e) => setNewCat({ ...newCat, subcategories: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-xs font-bold text-white">
            Simpan Kategori
          </button>
        </form>

        <form onSubmit={createPromo} className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h4 className="text-sm font-bold text-white">Terbitkan Voucher Promo Platform</h4>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Kode (cth: MEGA20)"
              value={newPromo.promoCode}
              onChange={(e) => setNewPromo({ ...newPromo, promoCode: e.target.value.toUpperCase() })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <input
              required
              type="number"
              placeholder="Diskon %"
              value={newPromo.discountPct}
              onChange={(e) => setNewPromo({ ...newPromo, discountPct: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
          </div>
          <input
            required
            placeholder="Judul Kampanye Promo *"
            value={newPromo.title}
            onChange={(e) => setNewPromo({ ...newPromo, title: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-xs font-bold text-white">
            Terbitkan Promo
          </button>
        </form>

        <form onSubmit={assignRole} className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-400" /> Kontrol Hak Akses RBAC Pengguna
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="email"
              placeholder="Email Pengguna *"
              value={roleForm.email}
              onChange={(e) => setRoleForm({ ...roleForm, email: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <select
              value={roleForm.genmartRole}
              onChange={(e) => setRoleForm({ ...roleForm, genmartRole: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            >
              <option value="buyer">Buyer</option>
              <option value="seller">Seller</option>
              <option value="moderator">Moderator</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-xs font-bold text-white">
            Tetapkan Role
          </button>
        </form>

        <form onSubmit={postAnnouncement} className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-sky-400" /> Pengumuman Resmi Platform GENMART
          </h4>
          <input
            required
            placeholder="Judul Pengumuman..."
            value={announceForm.title}
            onChange={(e) => setAnnounceForm({ ...announceForm, title: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <input
            required
            placeholder="Isi Pesan Pengumuman..."
            value={announceForm.message}
            onChange={(e) => setAnnounceForm({ ...announceForm, message: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-xs font-bold text-white">
            Terbitkan Pengumuman
          </button>
        </form>
      </div>
    </div>
  );
};
