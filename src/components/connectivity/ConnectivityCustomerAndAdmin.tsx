import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  KeyRound,
  LifeBuoy,
  PackagePlus,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { megaApiFetch } from '../mega/mega-types.ts';
import type {
  ConnectivityComplaintItem,
  ConnectivityOrderItem,
  ConnectivityProductItem,
  ConnectivityProviderItem,
  ConnectivitySubscriptionItem,
} from '../../types/ecosystem.ts';

function formatIdr(n: number) {
  return `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
}

export const ConnectivityUnlimitedTiersView: React.FC<{
  products: ConnectivityProductItem[];
  onOrderProduct: (product: ConnectivityProductItem) => void;
}> = ({ products, onOrderProduct }) => {
  const tiers = products.filter((p) => p.category === 'unlimited_contract');
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-slate-900 text-white p-6">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-orange-400">
          GENVAR UNLIMITED CONNECTIVITY · KONTRAK JANGKA PANJANG & SLA RESMI
        </p>
        <h2 className="text-xl sm:text-2xl font-bold mt-1">
          5 Tingkatan Paket Unlimited dengan FUP Transparan & Kapasitas Kontrak Nyata
        </h2>
        <p className="text-xs text-slate-300 mt-2 max-w-3xl leading-relaxed">
          Semua paket menyatakan batas kecepatan (Mbps) dan Fair Usage Policy (FUP) secara jujur sesuai kapasitas jaringan fiber & perjanjian tingkat layanan (SLA). Tidak ada klaim kecepatan fisik tak terbatas yang tidak realistis.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {tiers.map((tier) => {
          const isPro = tier.contractTier === 'professional' || tier.contractTier === 'enterprise';
          return (
            <div
              key={tier.id}
              className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 ${
                isPro
                  ? 'border-orange-500 bg-white shadow-md'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
                    Tier {tier.contractTier || 'Standard'}
                  </span>
                  <span className="text-xs font-mono tabular-nums font-bold text-slate-700">
                    {tier.speedMbps} Mbps
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{tier.title}</h3>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900">
                  {formatIdr(tier.sellingPriceIdr)}
                  <span className="text-xs font-normal text-slate-500">
                    /{tier.billingCycle === 'tahunan' ? 'tahun' : 'bulan'}
                  </span>
                </p>
                <p className="text-xs font-semibold text-blue-700">{tier.quotaLabel}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{tier.fupPolicy}</p>
                <ul className="space-y-1.5 pt-2 border-t border-slate-100">
                  {tier.specsJson.map((sp) => (
                    <li key={sp} className="text-xs text-slate-700 flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{sp}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onOrderProduct(tier)}
                className="w-full rounded-xl bg-orange-600 hover:bg-orange-500 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Ajukan Kontrak & Pemasangan
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ConnectivityCustomerDashboard: React.FC<{
  isAuthenticated: boolean;
  onSignIn: () => void;
  orders: ConnectivityOrderItem[];
  subscriptions: ConnectivitySubscriptionItem[];
  complaints: ConnectivityComplaintItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}> = ({
  isAuthenticated,
  onSignIn,
  orders,
  subscriptions,
  complaints,
  onRefresh,
  onNotify,
}) => {
  const [busyId, setBusyId] = useState<string>('');
  const [ticketCat, setTicketCat] = useState('wifi_gangguan');
  const [ticketRef, setTicketRef] = useState('');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketPriority, setTicketPriority] = useState<'normal' | 'tinggi' | 'darurat'>('normal');
  const [submittingTicket, setSubmittingTicket] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
        <CreditCard className="w-10 h-10 text-orange-600 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900">Dashboard Pelanggan PT GENVAR WORLD</h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          Masuk untuk melihat riwayat transaksi Internet, Pulsa, Data, Listrik PLN, sisa kuota aktif, tagihan bulanan, perpanjangan paket, dan tiket pengaduan Anda.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="rounded-xl bg-orange-600 hover:bg-orange-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
        >
          Masuk Akun Pelanggan
        </button>
      </div>
    );
  }

  const handleConfirmPay = async (orderId: number) => {
    setBusyId(`pay-${orderId}`);
    try {
      const res = await megaApiFetch<{ message?: string }>(
        `/api/connectivity/orders/${orderId}/confirm-payment`,
        {
          method: 'POST',
          body: JSON.stringify({ paymentReference: `MANUAL-${Date.now()}` }),
        }
      );
      await onRefresh();
      onNotify(res?.message || 'Konfirmasi pembayaran dicatat.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal konfirmasi pembayaran.', 'error');
    } finally {
      setBusyId('');
    }
  };

  const handleRetryOrder = async (orderId: number) => {
    setBusyId(`retry-${orderId}`);
    try {
      const res = await megaApiFetch<{ message?: string }>(
        `/api/connectivity/orders/${orderId}/retry`,
        {
          method: 'POST',
        }
      );
      await onRefresh();
      onNotify(res?.message || 'Retry dikirim.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal retry pesanan.', 'error');
    } finally {
      setBusyId('');
    }
  };

  const handleRenewSub = async (subId: number) => {
    setBusyId(`renew-${subId}`);
    try {
      const res = await megaApiFetch<{ message?: string }>(
        `/api/connectivity/subscriptions/${subId}/renew`,
        {
          method: 'POST',
          body: JSON.stringify({ paymentMethod: 'QRIS' }),
        }
      );
      await onRefresh();
      onNotify(res?.message || 'Tagihan perpanjangan dibuat.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal membuat perpanjangan.', 'error');
    } finally {
      setBusyId('');
    }
  };

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingTicket(true);
    try {
      await megaApiFetch('/api/connectivity/complaints', {
        method: 'POST',
        body: JSON.stringify({
          category: ticketCat,
          targetRef: ticketRef,
          subject: ticketSubject,
          description: ticketDesc,
          priority: ticketPriority,
        }),
      });
      setTicketSubject('');
      setTicketDesc('');
      setTicketRef('');
      await onRefresh();
      onNotify('Tiket pengaduan berhasil dikirim ke tim teknis PT GENVAR WORLD.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengirim pengaduan.', 'error');
    } finally {
      setSubmittingTicket(false);
    }
  };

  const pendingPaymentsCount = orders.filter((o) => o.paymentStatus === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Customer Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Transaksi Saya</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-slate-900">
            {orders.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Langganan Terdaftar</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-blue-600">
            {subscriptions.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Menunggu Pembayaran</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-orange-600">
            {pendingPaymentsCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Tiket Pengaduan</p>
          <p className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-slate-900">
            {complaints.length}
          </p>
        </div>
      </div>

      {/* Active & Pending Subscriptions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h3 className="text-base font-bold text-slate-900">
          Paket Aktif, Sisa Kuota & Tagihan Bulanan
        </h3>
        {subscriptions.length === 0 ? (
          <p className="text-xs text-slate-500">
            Belum ada langganan WiFi/Internet tercatat di akun Anda.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {subscriptions.map((sub) => {
              const pct =
                sub.quotaTotalGb > 0
                  ? Math.min(100, Math.round((sub.quotaRemainingGb / sub.quotaTotalGb) * 100))
                  : 0;
              return (
                <div key={sub.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase text-blue-700">
                        {sub.status.replace('_', ' ')}
                      </p>
                      <h4 className="text-sm font-bold text-slate-900">{sub.planTitle}</h4>
                      <p className="text-xs text-slate-500 font-mono">
                        Target: {sub.targetNumberOrMeter} · {sub.speedMbps} Mbps
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === `renew-${sub.id}`}
                      onClick={() => handleRenewSub(sub.id)}
                      className="rounded-lg bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer shrink-0"
                    >
                      Perpanjang Paket
                    </button>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">Sisa Kuota / FUP</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {sub.quotaRemainingGb} GB / {sub.quotaTotalGb} GB
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>Biaya: {formatIdr(sub.monthlyFeeIdr)}</span>
                    <span>Berakhir: {new Date(sub.expiresAt).toLocaleDateString('id-ID')}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Purchase History Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Riwayat Pembelian & Status Real-Time</h3>
        {orders.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada transaksi Pulsa, Kuota, WiFi, atau Listrik PLN.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Kode</th>
                  <th className="py-2 pr-3">Produk & Tujuan</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2 pr-3">Pembayaran</th>
                  <th className="py-2 pr-3">Status Provider</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 pr-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {ord.orderCode}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-slate-900">{ord.productTitle}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {ord.operatorName} · {ord.targetNumber}
                      </p>
                      {ord.tokenCode && (
                        <p className="text-[11px] font-mono font-bold text-emerald-700 mt-0.5">
                          Token PLN: {ord.tokenCode}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-3 font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {formatIdr(ord.totalAmountIdr)}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`font-semibold uppercase ${
                          ord.paymentStatus === 'paid'
                            ? 'text-emerald-600'
                            : ord.paymentStatus === 'failed'
                            ? 'text-rose-600'
                            : 'text-amber-600'
                        }`}
                      >
                        {ord.paymentStatus}
                      </span>
                      <p className="text-[11px] text-slate-400">{ord.paymentMethod}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`font-semibold uppercase ${
                          ord.providerStatus === 'success'
                            ? 'text-emerald-600'
                            : ord.providerStatus === 'unconnected'
                            ? 'text-slate-600'
                            : 'text-blue-600'
                        }`}
                      >
                        {ord.providerStatus === 'unconnected'
                          ? 'BELUM TERHUBUNG'
                          : ord.providerStatus}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                      {ord.paymentStatus === 'pending' && (
                        <button
                          type="button"
                          disabled={busyId === `pay-${ord.id}`}
                          onClick={() => handleConfirmPay(ord.id)}
                          className="rounded-lg bg-orange-600 hover:bg-orange-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                        >
                          Konfirmasi Bayar
                        </button>
                      )}
                      {ord.paymentStatus === 'paid' && ord.providerStatus !== 'success' && (
                        <button
                          type="button"
                          disabled={busyId === `retry-${ord.id}`}
                          onClick={() => handleRetryOrder(ord.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Retry ({ord.retryCount}/{ord.maxRetries})
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Support & Complaints */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreateComplaint}
          className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
        >
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <LifeBuoy className="w-4 h-4 text-orange-600" />
            Ajukan Pengaduan & Bantuan Teknis
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <select
              value={ticketCat}
              onChange={(e) => setTicketCat(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
            >
              <option value="wifi_gangguan">Gangguan Sinyal / Router WiFi</option>
              <option value="pulsa_kuota">Pulsa / Data Belum Masuk</option>
              <option value="pln_listrik">Kendala Token / Tagihan Listrik PLN</option>
              <option value="billing_invoice">Tagihan & Perpanjangan</option>
            </select>
            <select
              value={ticketPriority}
              onChange={(e) => setTicketPriority(e.target.value as typeof ticketPriority)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
            >
              <option value="normal">Prioritas Normal</option>
              <option value="tinggi">Prioritas Tinggi</option>
              <option value="darurat">Darurat / Koneksi Putus Total</option>
            </select>
          </div>
          <input
            type="text"
            value={ticketRef}
            onChange={(e) => setTicketRef(e.target.value)}
            placeholder="Nomor Order / No. HP / ID Pelanggan PLN (Opsional)"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          />
          <input
            type="text"
            required
            value={ticketSubject}
            onChange={(e) => setTicketSubject(e.target.value)}
            placeholder="Ringkasan kendala..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          />
          <textarea
            rows={3}
            value={ticketDesc}
            onChange={(e) => setTicketDesc(e.target.value)}
            placeholder="Jelaskan detail kendala Anda..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          />
          <button
            type="submit"
            disabled={submittingTicket}
            className="rounded-xl bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            {submittingTicket ? 'Mengirim...' : 'Kirim Tiket Pengaduan'}
          </button>
        </form>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900">Daftar Tiket Bantuan Saya</h3>
          {complaints.length === 0 ? (
            <p className="text-xs text-slate-500">Tidak ada tiket pengaduan terbuka.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {complaints.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-700">{c.ticketCode}</span>
                    <span className="font-semibold uppercase text-blue-700">{c.status}</span>
                  </div>
                  <p className="font-bold text-slate-900">{c.subject}</p>
                  {c.adminNote && (
                    <p className="text-emerald-700 bg-emerald-50 rounded px-2 py-1">
                      Respon Admin: {c.adminNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ConnectivityAdminConsole: React.FC<{
  onRefreshParent: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}> = ({ onRefreshParent, onNotify }) => {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<{
    encryptionPersistent?: boolean;
    summary: {
      totalOrders: number;
      paidOrders: number;
      pendingOrdersCount: number;
      totalRevenueIdr: number;
      totalProfitIdr: number;
      activeSubscriptions: number;
      openComplaints: number;
      totalRouters: number;
    };
    products: ConnectivityProductItem[];
    providers: ConnectivityProviderItem[];
    orders: ConnectivityOrderItem[];
    complaints: ConnectivityComplaintItem[];
  } | null>(null);

  const [providerInputs, setProviderInputs] = useState<
    Record<number, { endpointUrl: string; apiSecret: string }>
  >({});
  const [orderTokenEdits, setOrderTokenEdits] = useState<Record<number, string>>({});

  // Add Product State
  const [prodTitle, setProdTitle] = useState('');
  const [prodCat, setProdCat] = useState('internet');
  const [prodOp, setProdOp] = useState('Telkomsel');
  const [prodQuota, setProdQuota] = useState('30 GB');
  const [prodFup, setProdFup] = useState('FUP transparan 30 GB kecepatan penuh');
  const [prodCost, setProdCost] = useState(50000);
  const [prodPrice, setProdPrice] = useState(58000);

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const data = await megaApiFetch<NonNullable<typeof overview>>(
        '/api/connectivity/admin/overview'
      );
      setOverview(data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat konsol admin.', 'error');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadAdmin();
  }, []);

  const handleSaveProvider = async (prov: ConnectivityProviderItem) => {
    const inp = providerInputs[prov.id] || { endpointUrl: prov.endpointUrl, apiSecret: '' };
    try {
      await megaApiFetch(`/api/connectivity/admin/providers/${prov.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          endpointUrl: inp.endpointUrl,
          apiSecret: inp.apiSecret || undefined,
        }),
      });
      setProviderInputs((prev) => ({
        ...prev,
        [prov.id]: { endpointUrl: inp.endpointUrl, apiSecret: '' },
      }));
      await Promise.all([loadAdmin(), onRefreshParent()]);
      onNotify(`Konfigurasi API ${prov.name} tersimpan aman (terenkripsi).`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan API provider.', 'error');
    }
  };

  const handleClearProviderSecret = async (prov: ConnectivityProviderItem) => {
    try {
      await megaApiFetch(`/api/connectivity/admin/providers/${prov.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ clearSecret: true }),
      });
      await Promise.all([loadAdmin(), onRefreshParent()]);
      onNotify(`Kunci API tersimpan untuk ${prov.name} telah dihapus.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus kunci.', 'error');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/connectivity/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          title: prodTitle,
          category: prodCat,
          operatorName: prodOp,
          quotaLabel: prodQuota,
          fupPolicy: prodFup,
          baseCostIdr: Number(prodCost),
          sellingPriceIdr: Number(prodPrice),
        }),
      });
      setProdTitle('');
      await Promise.all([loadAdmin(), onRefreshParent()]);
      onNotify('Produk konektivitas baru ditambahkan.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menambah produk.', 'error');
    }
  };

  const handleApproveOrder = async (ord: ConnectivityOrderItem) => {
    try {
      await megaApiFetch(`/api/connectivity/admin/orders/${ord.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          paymentStatus: 'paid',
          providerStatus: 'success',
          tokenCode: orderTokenEdits[ord.id] || ord.tokenCode,
          providerRef: ord.providerRef || `ADM-${Date.now().toString(36).toUpperCase()}`,
        }),
      });
      await Promise.all([loadAdmin(), onRefreshParent()]);
      onNotify(`Pesanan ${ord.orderCode} disetujui & layanan diaktifkan.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memproses pesanan.', 'error');
    }
  };

  const handleResolveComplaint = async (id: number) => {
    try {
      await megaApiFetch(`/api/connectivity/admin/complaints/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'resolved',
          adminNote: 'Ditindaklanjuti oleh NOC & Admin PT GENVAR WORLD.',
        }),
      });
      await loadAdmin();
      onNotify('Tiket pengaduan ditandai selesai.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal update tiket.', 'error');
    }
  };

  if (loading || !overview) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
        Memuat Konsol Admin GENVAR CONNECTIVITY...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Real Financial & Operational Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-slate-900 text-white p-4">
          <p className="text-xs text-slate-400">Omzet Terbayar (Nyata)</p>
          <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-emerald-400">
            {formatIdr(overview.summary.totalRevenueIdr)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
            Margin Keuntungan
          </p>
          <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-slate-900">
            {formatIdr(overview.summary.totalProfitIdr)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Pesanan Perlu Proses</p>
          <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-orange-600">
            {overview.summary.pendingOrdersCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Router & Pengaduan Terbuka</p>
          <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-slate-900">
            {overview.summary.totalRouters} / {overview.summary.openComplaints}
          </p>
        </div>
      </div>

      {/* Server-Side API & Payment Gateway Configuration */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-orange-600" />
            Konfigurasi API Provider, PLN PPOB, ISP WiFi & Payment Gateway
          </h3>
          <p className="text-xs text-slate-500">
            Kunci API disimpan terenkripsi AES-256-GCM di server dan tidak pernah dikirim ulang ke browser.
          </p>
          {overview.encryptionPersistent === false && (
            <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <strong>Peringatan Persistensi Enkripsi:</strong> Variabel <code>CONNECTIVITY_ENCRYPTION_KEY</code> atau <code>AUTH_SESSION_SECRET</code> belum disetel di panel Secrets server. Kredensial yang disimpan langsung di tabel DB akan direset saat server restart; untuk integrasi permanen, simpan kunci API melalui panel Secrets server.
            </div>
          )}
        </div>
        <div className="space-y-3">
          {overview.providers.map((prov) => {
            const draft = providerInputs[prov.id] || {
              endpointUrl: prov.endpointUrl,
              apiSecret: '',
            };
            const connected = prov.connectionStatus === 'TERHUBUNG';
            return (
              <div key={prov.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{prov.name}</h4>
                    <p className="text-[11px] text-slate-500">{prov.notes}</p>
                  </div>
                  <span
                    className={`text-xs font-bold uppercase flex items-center gap-1 ${
                      connected ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {connected ? (
                      <ShieldCheck className="w-4 h-4" />
                    ) : (
                      <AlertCircle className="w-4 h-4" />
                    )}
                    {prov.connectionStatus}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
                  <input
                    type="text"
                    value={draft.endpointUrl}
                    onChange={(e) =>
                      setProviderInputs((prev) => ({
                        ...prev,
                        [prov.id]: { ...draft, endpointUrl: e.target.value },
                      }))
                    }
                    placeholder="Endpoint URL Provider"
                    className="md:col-span-5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 font-mono"
                  />
                  <input
                    type="password"
                    value={draft.apiSecret}
                    onChange={(e) =>
                      setProviderInputs((prev) => ({
                        ...prev,
                        [prov.id]: { ...draft, apiSecret: e.target.value },
                      }))
                    }
                    placeholder={
                      prov.secretMasked
                        ? `Tersimpan (${prov.secretMasked}) — isi untuk mengganti`
                        : `Masukkan API Secret (${prov.envVarName})`
                    }
                    className="md:col-span-4 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 font-mono"
                  />
                  <div className="md:col-span-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveProvider(prov)}
                      className="flex-1 rounded-lg bg-slate-900 hover:bg-slate-800 px-3 py-2 font-bold text-white cursor-pointer"
                    >
                      Simpan API
                    </button>
                    {prov.hasConfiguredSecret && (
                      <button
                        type="button"
                        onClick={() => handleClearProviderSecret(prov)}
                        className="rounded-lg border border-rose-200 px-2.5 py-2 text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Catalog Product & Pricing Margin */}
      <form
        onSubmit={handleCreateProduct}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
      >
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <PackagePlus className="w-4 h-4 text-blue-600" />
          Tambah Produk & Atur Margin Harga Jual
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <input
            type="text"
            required
            value={prodTitle}
            onChange={(e) => setProdTitle(e.target.value)}
            placeholder="Nama Paket / Nominal"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
          />
          <select
            value={prodCat}
            onChange={(e) => setProdCat(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
          >
            <option value="internet">Internet</option>
            <option value="pulsa">Pulsa</option>
            <option value="data_kuota">Data Kuota</option>
            <option value="wifi_install">Pemasangan WiFi</option>
            <option value="listrik">Listrik PLN</option>
            <option value="unlimited_contract">Unlimited SLA</option>
          </select>
          <input
            type="text"
            value={prodOp}
            onChange={(e) => setProdOp(e.target.value)}
            placeholder="Operator / Penyedia"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
          />
          <input
            type="text"
            value={prodQuota}
            onChange={(e) => setProdQuota(e.target.value)}
            placeholder="Label Kuota / Speed"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
          />
          <input
            type="number"
            min={0}
            value={prodCost}
            onChange={(e) => setProdCost(Number(e.target.value))}
            placeholder="Harga Modal (IDR)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 font-mono tabular-nums"
          />
          <input
            type="number"
            min={0}
            value={prodPrice}
            onChange={(e) => setProdPrice(Number(e.target.value))}
            placeholder="Harga Jual (IDR)"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 font-mono tabular-nums"
          />
          <input
            type="text"
            value={prodFup}
            onChange={(e) => setProdFup(e.target.value)}
            placeholder="Ketentuan FUP"
            className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-orange-600 hover:bg-orange-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
        >
          Simpan ke Katalog Resmi
        </button>
      </form>

      {/* Admin Order Queue & Manual Token/Provisioning Fulfillment */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Zap className="w-4 h-4 text-orange-600" />
          Antrean Transaksi Pelanggan & Verifikasi Fulfillment ({overview.orders.length})
        </h3>
        {overview.orders.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada pesanan masuk.</p>
        ) : (
          <div className="space-y-2.5">
            {overview.orders.map((ord) => (
              <div
                key={ord.id}
                className="rounded-xl border border-slate-200 p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-mono font-bold text-slate-900">
                    {ord.orderCode} · {ord.productTitle}
                  </p>
                  <p className="text-slate-500">
                    Tujuan: {ord.targetNumber} · {formatIdr(ord.totalAmountIdr)} (Margin{' '}
                    {formatIdr(ord.profitIdr)}) · Bayar: {ord.paymentStatus} · Provider:{' '}
                    {ord.providerStatus}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {ord.category === 'listrik' && (
                    <input
                      type="text"
                      value={orderTokenEdits[ord.id] ?? ord.tokenCode}
                      onChange={(e) =>
                        setOrderTokenEdits((p) => ({ ...p, [ord.id]: e.target.value }))
                      }
                      placeholder="Input 20-digit Token PLN"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => handleApproveOrder(ord)}
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 font-bold text-white cursor-pointer"
                  >
                    Verifikasi & Aktifkan
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Complaints Queue */}
      {overview.complaints.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="text-base font-bold text-slate-900">Tiket Pengaduan Masuk</h3>
          <div className="space-y-2">
            {overview.complaints.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {c.ticketCode} — {c.subject} ({c.priority})
                  </p>
                  <p className="text-slate-500">{c.description}</p>
                </div>
                {c.status !== 'resolved' ? (
                  <button
                    type="button"
                    onClick={() => handleResolveComplaint(c.id)}
                    className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 font-bold text-white cursor-pointer shrink-0"
                  >
                    Tandai Selesai
                  </button>
                ) : (
                  <span className="font-bold text-emerald-600">SELESAI</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
