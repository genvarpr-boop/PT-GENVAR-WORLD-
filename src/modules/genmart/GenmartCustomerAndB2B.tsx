import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  Factory,
  Gift,
  Heart,
  Link2,
  MapPin,
  MessageSquare,
  Minus,
  Package,
  Plus,
  Send,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GenmartAddressItem,
  GenmartAffiliateProfile,
  GenmartCartEntry,
  GenmartCategoryItem,
  GenmartDisputeReportItem,
  GenmartOrderEntry,
  GenmartProductItem,
  GenmartPromoItem,
  GenmartRfqItem,
  GenmartStoreItem,
} from '../../types/ecosystem.ts';

interface CartDeliveryProps {
  cart: GenmartCartEntry[];
  addresses: GenmartAddressItem[];
  orders: GenmartOrderEntry[];
  promotions: GenmartPromoItem[];
  paymentGatewayConfigured: boolean;
  courierApiConfigured: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isErr?: boolean) => void;
}

export const GenmartCartAndDeliveryView: React.FC<CartDeliveryProps> = ({
  cart,
  addresses,
  orders,
  promotions,
  paymentGatewayConfigured,
  courierApiConfigured,
  onRefresh,
  onToast,
}) => {
  const [selectedAddrId, setSelectedAddrId] = useState<number>(addresses[0]?.id || 0);
  useEffect(() => {
    if (!selectedAddrId && addresses[0]?.id) setSelectedAddrId(addresses[0].id);
  }, [addresses, selectedAddrId]);

  const [inlineAddr, setInlineAddr] = useState({
    recipientName: '',
    phone: '',
    country: 'Indonesia',
    city: 'Jakarta',
    fullAddress: '',
    postalCode: '',
  });
  const [courierCode, setCourierCode] = useState('jne');
  const [courierService, setCourierService] = useState('Reguler');
  const [promoCode, setPromoCode] = useState('');
  const [affiliateCode, setAffiliateCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [buyerNote, setBuyerNote] = useState('');
  const [busy, setBusy] = useState(false);

  const [proofOrderId, setProofOrderId] = useState<number>(0);
  const [proofRef, setProofRef] = useState('');
  const [trackInput, setTrackInput] = useState('');
  const [trackResult, setTrackResult] = useState<{
    orderNumber: string;
    courierCode: string;
    courierService: string;
    trackingNumber: string;
    deliveryStatus: string;
    paymentStatus: string;
    destinationCity: string;
    history: Array<{ time: string; status: string; location: string }>;
  } | null>(null);

  const subtotal = cart.reduce((sum, item) => {
    const p = item.product;
    if (!p) return sum;
    let unit = p.discountPriceIdr > 0 ? p.discountPriceIdr : p.priceIdr;
    if (p.wholesaleMinQty > 0 && item.qty >= p.wholesaleMinQty && p.wholesalePriceIdr > 0) {
      unit = p.wholesalePriceIdr;
    }
    return sum + unit * item.qty;
  }, 0);

  const updateCartQty = async (id: number, qty: number) => {
    try {
      await megaApiFetch(`/api/genmart/cart/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ qty }),
      });
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengubah jumlah item', true);
    }
  };

  const removeCartItem = async (id: number) => {
    try {
      await megaApiFetch(`/api/genmart/cart/${id}`, { method: 'DELETE' });
      await onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus item', true);
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        addressId: selectedAddrId || undefined,
        addressOverride: selectedAddrId ? undefined : inlineAddr,
        courierCode,
        courierService,
        promoCode: promoCode.trim(),
        affiliateCode: affiliateCode.trim(),
        paymentMethod,
        buyerNote,
      };
      const res = await megaApiFetch<{ order: GenmartOrderEntry }>('/api/genmart/checkout', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await onRefresh();
      setProofOrderId(res.order.id);
      onToast(
        `Pesanan ${res.order.orderNumber} dibuat (Status: PENDING PAYMENT). Silakan kirim bukti referensi transfer untuk verifikasi resmi.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Checkout gagal diproses', true);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitProof = async (orderId: number) => {
    if (!proofRef.trim()) return onToast('Masukkan nomor referensi transaksi / bukti bayar.', true);
    setBusy(true);
    try {
      const res = await megaApiFetch<{ statusMessage: string }>('/api/genmart/payments/submit-proof', {
        method: 'POST',
        body: JSON.stringify({
          orderId,
          gatewayTraceId: proofRef.trim(),
          senderBankOrChannel: paymentMethod,
        }),
      });
      setProofRef('');
      setProofOrderId(0);
      await onRefresh();
      onToast(res.statusMessage);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengirim bukti pembayaran', true);
    } finally {
      setBusy(false);
    }
  };

  const handleTrackPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackInput.trim()) return;
    try {
      const res = await fetch(`/api/genmart/delivery/track/${encodeURIComponent(trackInput.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Resi tidak ditemukan');
      setTrackResult(data.tracking);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal melacak resi', true);
    }
  };

  const handleConfirmReceipt = async (orderId: number) => {
    try {
      await megaApiFetch(`/api/genmart/orders/${orderId}/confirm-receipt`, { method: 'POST' });
      await onRefresh();
      onToast('Pesanan dikonfirmasi telah diterima.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengkonfirmasi pesanan', true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cart + Checkout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-sky-400" />
            Keranjang Belanja GENMART ({cart.length})
          </h2>

          {cart.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Keranjang belanja Anda masih kosong. Jelajahi katalog GENMART untuk menambahkan produk.
            </p>
          ) : (
            <div className="space-y-3">
              {cart.map((c) => {
                const p = c.product;
                if (!p) return null;
                const activePrice =
                  p.wholesaleMinQty > 0 && c.qty >= p.wholesaleMinQty && p.wholesalePriceIdr > 0
                    ? p.wholesalePriceIdr
                    : p.discountPriceIdr > 0
                    ? p.discountPriceIdr
                    : p.priceIdr;
                return (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#071124] border border-slate-800 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={p.photosJson[0] || '/src/assets/images/genmart_hero_marketplace_1795857476974.jpg'}
                        alt={p.title}
                        className="w-16 h-12 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{p.title}</p>
                        <p className="text-xs text-slate-400">
                          Varian: {c.selectedVariation} · Stok: {p.stock}
                        </p>
                        <p className="text-xs font-bold text-emerald-400 tabular-nums">
                          Rp {activePrice.toLocaleString('id-ID')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCartQty(c.id, c.qty - 1)}
                        className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-white"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-bold text-white tabular-nums">
                        {c.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(c.id, c.qty + 1)}
                        className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-white"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCartItem(c.id)}
                        className="p-2 text-rose-400 hover:bg-rose-500/10 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Checkout Summary Form */}
        <form
          onSubmit={handleCheckout}
          className="rounded-2xl border border-blue-500/30 bg-[#0A1833] p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-400" />
            Checkout &amp; Pembayaran Resmi
          </h3>

          <div className="rounded-xl bg-[#071124] border border-slate-800 p-3 text-[11px] text-slate-300 space-y-1">
            <div className="flex items-center justify-between">
              <span>Status Payment Gateway:</span>
              <span className={paymentGatewayConfigured ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                {paymentGatewayConfigured ? 'ACTIVE' : 'INTEGRATION REQUIRED'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Status API Kurir Eksternal:</span>
              <span className={courierApiConfigured ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                {courierApiConfigured ? 'ACTIVE' : 'CONFIGURATION REQUIRED'}
              </span>
            </div>
            <p className="text-slate-400 pt-1">
              Keamanan: GENMART tidak pernah menyimpan PIN, CVV, atau kata sandi bank. Status pesanan tidak pernah otomatis lunas sebelum verifikasi resmi.
            </p>
          </div>

          {addresses.length > 0 ? (
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Alamat Pengiriman</label>
              <select
                value={selectedAddrId}
                onChange={(e) => setSelectedAddrId(Number(e.target.value))}
                className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
              >
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} — {a.recipientName} ({a.city})
                  </option>
                ))}
                <option value={0}>+ Isi Alamat Baru</option>
              </select>
            </div>
          ) : null}

          {(!selectedAddrId || addresses.length === 0) && (
            <div className="space-y-2">
              <input
                required
                placeholder="Nama Penerima *"
                value={inlineAddr.recipientName}
                onChange={(e) => setInlineAddr({ ...inlineAddr, recipientName: e.target.value })}
                className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="No. Telepon *"
                  value={inlineAddr.phone}
                  onChange={(e) => setInlineAddr({ ...inlineAddr, phone: e.target.value })}
                  className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
                />
                <input
                  required
                  placeholder="Kota / Negara *"
                  value={inlineAddr.city}
                  onChange={(e) => setInlineAddr({ ...inlineAddr, city: e.target.value })}
                  className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                required
                placeholder="Alamat Lengkap & Kode Pos *"
                value={inlineAddr.fullAddress}
                onChange={(e) => setInlineAddr({ ...inlineAddr, fullAddress: e.target.value })}
                className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <select
              value={courierCode}
              onChange={(e) => setCourierCode(e.target.value)}
              className="rounded-xl bg-[#071124] border border-slate-700 px-2.5 py-2 text-xs text-white"
            >
              <option value="jne">JNE</option>
              <option value="jnt">J&amp;T Express</option>
              <option value="sicepat">SiCepat</option>
              <option value="genmart_express">GENMART Express</option>
              <option value="dhl_intl">DHL International</option>
            </select>
            <select
              value={courierService}
              onChange={(e) => setCourierService(e.target.value)}
              className="rounded-xl bg-[#071124] border border-slate-700 px-2.5 py-2 text-xs text-white"
            >
              <option value="Reguler">Reguler</option>
              <option value="Express">Express</option>
              <option value="Same Day">Same Day</option>
              <option value="Instant">Instant</option>
              <option value="International Air">International Air</option>
            </select>
          </div>

          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          >
            <option value="bank_transfer">Transfer Bank Resmi (BCA / Mandiri / BRI / BNI)</option>
            <option value="virtual_account">Virtual Account (Verifikasi Gateway)</option>
            <option value="qris">QRIS Berlisensi Nasional</option>
            <option value="ewallet">E-Wallet Resmi</option>
            <option value="debit_card">Kartu Debit (Gateway Terenkripsi)</option>
            <option value="credit_card">Kartu Kredit (Gateway Terenkripsi)</option>
            <option value="international_payment">Pembayaran Internasional (SWIFT / Global)</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              placeholder="Kode Promo (cth: GENMARTOPEN)"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <input
              placeholder="Kode Affiliasi (opsional)"
              value={affiliateCode}
              onChange={(e) => setAffiliateCode(e.target.value.toUpperCase())}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
          </div>

          {promotions.length > 0 && (
            <p className="text-[11px] text-emerald-300">
              Promo tersedia: {promotions.map((p) => p.promoCode).join(', ')}
            </p>
          )}

          <input
            placeholder="Catatan untuk penjual..."
            value={buyerNote}
            onChange={(e) => setBuyerNote(e.target.value)}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-sm">
            <span className="text-slate-300">Subtotal Produk:</span>
            <span className="font-bold text-white tabular-nums">
              Rp {subtotal.toLocaleString('id-ID')}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Ongkos kirim + PPN 11% + diskon voucher dihitung secara akurat oleh server saat checkout.
          </p>

          <button
            type="submit"
            disabled={busy || cart.length === 0}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white"
          >
            Buat Pesanan Resmi (Verifikasi Pembayaran)
          </button>
        </form>
      </div>

      {/* Resi Tracking Box */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Truck className="w-4 h-4 text-sky-400" />
          Lacak Paket &amp; Nomor Resi GENMART
        </h3>
        <form onSubmit={handleTrackPackage} className="flex flex-wrap gap-2">
          <input
            value={trackInput}
            onChange={(e) => setTrackInput(e.target.value)}
            placeholder="Masukkan Nomor Pesanan (GM-ORD-...) atau Nomor Resi..."
            className="flex-1 min-w-[220px] rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
          >
            Lacak Pengiriman
          </button>
        </form>
        {trackResult && (
          <div className="rounded-xl bg-[#071124] border border-blue-500/30 p-4 space-y-2 text-xs">
            <div className="flex flex-wrap justify-between gap-2 font-bold text-white">
              <span>{trackResult.orderNumber} · {trackResult.courierCode.toUpperCase()} ({trackResult.courierService})</span>
              <span className="text-emerald-400 uppercase">{trackResult.deliveryStatus}</span>
            </div>
            <p className="text-slate-300">
              Resi: {trackResult.trackingNumber} · Tujuan: {trackResult.destinationCity} · Status Bayar: {trackResult.paymentStatus}
            </p>
            <div className="space-y-1 pt-2 border-t border-slate-800">
              {trackResult.history.map((h, i) => (
                <div key={i} className="text-slate-300">
                  <span className="text-slate-500">{h.time.slice(0, 16).replace('T', ' ')}</span> — {h.status} ({h.location})
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Buyer Order History & Payment Reference Submission */}
      <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">Riwayat Pesanan Saya ({orders.length})</h3>
        {orders.length === 0 ? (
          <p className="text-xs text-slate-400">Belum ada pesanan yang dibuat.</p>
        ) : (
          <div className="space-y-3">
            {orders.map((o) => (
              <div
                key={o.id}
                className="rounded-xl bg-[#071124] border border-slate-800 p-4 space-y-2"
              >
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-bold text-white">
                    {o.orderNumber} · {o.storeName}
                  </span>
                  <span className="font-bold text-emerald-400 tabular-nums">
                    Total: Rp {o.totalIdr.toLocaleString('id-ID')}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Pembayaran: <strong className="text-sky-300 uppercase">{o.paymentStatus}</strong> ·
                  Pesanan: <strong className="uppercase">{o.orderStatus}</strong> ·
                  Resi: {o.trackingNumber || 'Menunggu pengiriman'}
                </p>

                {o.paymentStatus === 'pending_payment' && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    <input
                      placeholder="Masukkan No. Referensi Transfer / Bukti Gateway..."
                      value={proofOrderId === o.id ? proofRef : ''}
                      onChange={(e) => {
                        setProofOrderId(o.id);
                        setProofRef(e.target.value);
                      }}
                      className="flex-1 min-w-[200px] rounded-lg bg-[#0B1730] border border-slate-700 px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleSubmitProof(o.id)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-bold text-white"
                    >
                      Kirim Bukti untuk Verifikasi
                    </button>
                  </div>
                )}

                {o.paymentStatus === 'paid_verified' && o.orderStatus !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => handleConfirmReceipt(o.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-xs font-bold text-white"
                  >
                    Konfirmasi Barang Diterima
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const GenmartAffiliateView: React.FC<{
  profile: GenmartAffiliateProfile | null;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isErr?: boolean) => void;
}> = ({ profile, onRefresh, onToast }) => {
  const register = async () => {
    try {
      await megaApiFetch('/api/genmart/affiliate/register', { method: 'POST' });
      await onRefresh();
      onToast('Akun Affiliasi GENMART aktif!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Harap login terlebih dahulu', true);
    }
  };

  const requestPayout = async () => {
    try {
      await megaApiFetch('/api/genmart/affiliate/payout', { method: 'POST' });
      onToast('Permintaan pencairan komisi dikirim ke Owner PT GENVAR WORLD.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengajukan pencairan', true);
    }
  };

  const referralUrl = profile
    ? `${window.location.origin}/genmart?ref=${profile.referralCode}`
    : '';

  return (
    <div className="rounded-2xl border border-blue-500/30 bg-[#0A1833] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Link2 className="w-5 h-5 text-emerald-400" />
            GENMART Affiliate Partner Program
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Bagikan tautan produk resmi. Komisi {profile?.commissionRatePct ?? 5}% dihitung otomatis hanya dari transaksi pembayaran yang benar-benar terverifikasi lunas.
          </p>
        </div>
        {!profile && (
          <button
            type="button"
            onClick={register}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
          >
            Daftar Jadi Affiliator GENMART
          </button>
        )}
      </div>

      {profile && (
        <>
          <div className="rounded-xl bg-[#071124] border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase text-slate-400">Kode &amp; Tautan Referral Anda</p>
              <p className="text-sm font-bold text-sky-300 mt-0.5">{referralUrl}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(referralUrl);
                onToast('Tautan referral disalin!');
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-bold text-white inline-flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" /> Salin Link ({profile.referralCode})
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#071124] p-3">
              <p className="text-[11px] text-slate-400">Total Klik Riil</p>
              <p className="text-lg font-bold text-white tabular-nums">{profile.totalClicks}</p>
            </div>
            <div className="rounded-xl bg-[#071124] p-3">
              <p className="text-[11px] text-slate-400">Penjualan Terverifikasi</p>
              <p className="text-lg font-bold text-white tabular-nums">{profile.totalVerifiedSales}</p>
            </div>
            <div className="rounded-xl bg-[#071124] p-3">
              <p className="text-[11px] text-slate-400">Komisi Disetujui</p>
              <p className="text-lg font-bold text-emerald-400 tabular-nums">
                Rp {profile.approvedCommissionIdr.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="rounded-xl bg-[#071124] p-3">
              <p className="text-[11px] text-slate-400">Sudah Dicairkan</p>
              <p className="text-lg font-bold text-sky-300 tabular-nums">
                Rp {profile.paidOutIdr.toLocaleString('id-ID')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={requestPayout}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
          >
            <Wallet className="w-4 h-4" /> Ajukan Pencairan Komisi (Min. Rp 50.000)
          </button>
        </>
      )}
    </div>
  );
};

export const GenmartWholesaleB2BView: React.FC<{
  stores: GenmartStoreItem[];
  products: GenmartProductItem[];
  categories: GenmartCategoryItem[];
  rfqs: GenmartRfqItem[];
  onAddToCart: (productId: number) => Promise<void>;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isErr?: boolean) => void;
}> = ({ stores, products, categories, rfqs, onAddToCart, onRefresh, onToast }) => {
  const wholesaleProducts = products.filter((p) => p.wholesaleMinQty > 0);
  const b2bStores = stores.filter((s) =>
    ['wholesale', 'supplier', 'factory', 'importer', 'exporter', 'official_brand'].includes(s.storeTier)
  );
  const [rfqForm, setRfqForm] = useState({
    companyName: '',
    productTitle: '',
    categorySlug: categories[0]?.slug || 'industrial-business',
    quantityNeeded: '100',
    targetUnitPriceIdr: '',
    destinationCountry: 'Indonesia',
    notes: '',
  });

  const submitRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/genmart/wholesale/rfq', {
        method: 'POST',
        body: JSON.stringify({
          ...rfqForm,
          quantityNeeded: Number(rfqForm.quantityNeeded),
          targetUnitPriceIdr: Number(rfqForm.targetUnitPriceIdr) || 0,
        }),
      });
      setRfqForm({
        ...rfqForm,
        companyName: '',
        productTitle: '',
        targetUnitPriceIdr: '',
        notes: '',
      });
      await onRefresh();
      onToast('Permintaan penawaran grosir (RFQ) berhasil diterbitkan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Harap login untuk mengirim RFQ B2B', true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-blue-500/30 bg-[#0A1833] p-5">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Factory className="w-5 h-5 text-sky-400" />
          GENMART Business &amp; Wholesale (B2B Trade Center)
        </h2>
        <p className="text-xs text-slate-300 mt-1">
          Harga bertingkat grosir, direktori Pabrik, Distributor, Importir &amp; Eksportir terverifikasi, serta Request for Quotation (RFQ).
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          {b2bStores.map((s) => (
            <div key={s.id} className="rounded-xl bg-[#071124] border border-slate-800 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase text-emerald-400">{s.storeTier}</span>
                <span className="text-[10px] text-sky-300 uppercase">{s.verificationStatus}</span>
              </div>
              <h4 className="text-sm font-bold text-white mt-1">{s.name}</h4>
              <p className="text-xs text-slate-400 mt-1">{s.city}, {s.country}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Wholesale Tiered Products */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {wholesaleProducts.map((p) => (
          <div key={p.id} className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-4 space-y-2">
            <p className="text-[11px] uppercase text-sky-300 font-semibold">{p.storeName}</p>
            <h4 className="text-sm font-bold text-white line-clamp-2">{p.title}</h4>
            <div className="text-xs space-y-1 text-slate-300 tabular-nums">
              <p>Harga Eceran: Rp {p.priceIdr.toLocaleString('id-ID')}</p>
              <p className="text-emerald-400 font-bold">
                Grosir (&ge;{p.wholesaleMinQty} unit): Rp {p.wholesalePriceIdr.toLocaleString('id-ID')}/unit
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAddToCart(p.id)}
              className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
            >
              Pesan Grosir / Tambah ke Keranjang
            </button>
          </div>
        ))}
      </div>

      {/* RFQ Form & Active Board */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={submitRfq} className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-400" />
            Buat Request for Quotation (RFQ Grosir &amp; Ekspor)
          </h3>
          <input
            required
            placeholder="Nama Perusahaan / Toko Usaha *"
            value={rfqForm.companyName}
            onChange={(e) => setRfqForm({ ...rfqForm, companyName: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <input
            required
            placeholder="Nama Barang / Bahan Baku yang Dicari *"
            value={rfqForm.productTitle}
            onChange={(e) => setRfqForm({ ...rfqForm, productTitle: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              required
              type="number"
              min={1}
              placeholder="Qty *"
              value={rfqForm.quantityNeeded}
              onChange={(e) => setRfqForm({ ...rfqForm, quantityNeeded: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white tabular-nums"
            />
            <input
              type="number"
              min={0}
              placeholder="Target Harga/Unit (IDR)"
              value={rfqForm.targetUnitPriceIdr}
              onChange={(e) => setRfqForm({ ...rfqForm, targetUnitPriceIdr: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white tabular-nums"
            />
            <input
              placeholder="Negara Tujuan"
              value={rfqForm.destinationCountry}
              onChange={(e) => setRfqForm({ ...rfqForm, destinationCountry: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Spesifikasi, standar sertifikasi, syarat pengiriman..."
            value={rfqForm.notes}
            onChange={(e) => setRfqForm({ ...rfqForm, notes: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
          >
            Kirim RFQ ke Supplier
          </button>
        </form>

        <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Papan Permintaan RFQ Terbuka ({rfqs.length})</h3>
          {rfqs.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada permintaan RFQ aktif.</p>
          ) : (
            <div className="space-y-2.5 max-h-[300px] overflow-y-auto">
              {rfqs.map((r) => (
                <div key={r.id} className="rounded-xl bg-[#071124] border border-slate-800 p-3 text-xs">
                  <div className="flex justify-between font-bold text-white">
                    <span>{r.productTitle}</span>
                    <span className="text-emerald-400 uppercase">{r.status}</span>
                  </div>
                  <p className="text-slate-400 mt-0.5 tabular-nums">
                    {r.companyName} · Qty: {r.quantityNeeded} · Target: Rp {r.targetUnitPriceIdr.toLocaleString('id-ID')} · Tujuan: {r.destinationCountry}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const GenmartCustomerAndAiView: React.FC<{
  stores: GenmartStoreItem[];
  products: GenmartProductItem[];
  wishlistProductIds: number[];
  addresses: GenmartAddressItem[];
  disputes: GenmartDisputeReportItem[];
  aiConfigured: boolean;
  onAddToCart: (productId: number) => Promise<void>;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isErr?: boolean) => void;
}> = ({
  stores,
  products,
  wishlistProductIds,
  addresses,
  disputes,
  aiConfigured,
  onAddToCart,
  onRefresh,
  onToast,
}) => {
  const [aiMode, setAiMode] = useState<'buyer_guide' | 'seller_seo' | 'customer_care'>('buyer_guide');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const [addrForm, setAddrForm] = useState({
    label: 'Rumah',
    recipientName: '',
    phone: '',
    country: 'Indonesia',
    city: 'Jakarta',
    fullAddress: '',
    postalCode: '',
  });

  const [chatStoreId, setChatStoreId] = useState<number>(stores[0]?.id || 0);
  const [chatMsgs, setChatMsgs] = useState<Array<{ id: number; senderName: string; senderRole: string; messageText: string }>>([]);
  const [chatText, setChatText] = useState('');

  const [disputeForm, setDisputeForm] = useState({
    targetKind: 'order',
    targetId: '0',
    reason: '',
    details: '',
    requestedResolution: 'refund',
  });

  useEffect(() => {
    if (!chatStoreId) return;
    megaApiFetch<{ messages: Array<{ id: number; senderName: string; senderRole: string; messageText: string }> }>(
      `/api/genmart/chat/${chatStoreId}`
    )
      .then((d) => setChatMsgs(d.messages || []))
      .catch(() => {});
  }, [chatStoreId]);

  const handleAskAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    try {
      const res = await megaApiFetch<{ text: string }>('/api/genmart/ai/ask', {
        method: 'POST',
        body: JSON.stringify({ mode: aiMode, prompt: aiPrompt.trim() }),
      });
      setAiAnswer(res.text);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghubungi GENMART AI', true);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/genmart/addresses', {
        method: 'POST',
        body: JSON.stringify({ ...addrForm, isDefault: addresses.length === 0 }),
      });
      setAddrForm({ label: 'Rumah', recipientName: '', phone: '', country: 'Indonesia', city: 'Jakarta', fullAddress: '', postalCode: '' });
      await onRefresh();
      onToast('Alamat tersimpan ke profil Anda.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Harap login untuk menyimpan alamat', true);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatStoreId || !chatText.trim()) return;
    try {
      const res = await megaApiFetch<{ message: { id: number; senderName: string; senderRole: string; messageText: string } }>(
        `/api/genmart/chat/${chatStoreId}`,
        {
          method: 'POST',
          body: JSON.stringify({ messageText: chatText.trim() }),
        }
      );
      setChatMsgs((p) => [...p, res.message]);
      setChatText('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Harap login untuk chat penjual', true);
    }
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await megaApiFetch('/api/genmart/disputes', {
        method: 'POST',
        body: JSON.stringify(disputeForm),
      });
      setDisputeForm({ ...disputeForm, reason: '', details: '' });
      await onRefresh();
      onToast('Tiket bantuan / komplain dikirim ke Trust & Safety GENMART.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengirim tiket komplain', true);
    }
  };

  const wishlistItems = products.filter((p) => wishlistProductIds.includes(p.id));

  return (
    <div className="space-y-6">
      {/* GENMART AI Assistant */}
      <div className="rounded-2xl border border-blue-500/30 bg-[#0A1833] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Bot className="w-5 h-5 text-sky-400" />
            GENMART AI Assistant (Belanja, SEO Penjual &amp; Bantuan)
          </h2>
          <span className={`text-[11px] font-bold ${aiConfigured ? 'text-emerald-400' : 'text-amber-300'}`}>
            {aiConfigured ? 'ACTIVE' : 'CONFIGURATION REQUIRED'}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'buyer_guide', label: 'Cari & Bandingkan Produk' },
            { id: 'seller_seo', label: 'Generator Judul & Deskripsi Toko' },
            { id: 'customer_care', label: 'Bantuan Pelanggan & Retur' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setAiMode(m.id as 'buyer_guide' | 'seller_seo' | 'customer_care')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                aiMode === m.id ? 'bg-blue-600 text-white' : 'bg-[#071124] text-slate-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <form onSubmit={handleAskAi} className="flex gap-2">
          <input
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Contoh: Rekomendasikan produk audio ANC atau buatkan deskripsi SEO produk skincare..."
            className="flex-1 rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            disabled={aiLoading}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" /> {aiLoading ? 'Memproses...' : 'Tanya AI'}
          </button>
        </form>
        {aiAnswer && (
          <div className="rounded-xl bg-[#071124] border border-slate-800 p-4 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
            {aiAnswer}
          </div>
        )}
      </div>

      {/* Wishlist + Seller Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-400" />
            Wishlist Saya ({wishlistItems.length})
          </h3>
          {wishlistItems.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada produk favorit disimpan.</p>
          ) : (
            <div className="space-y-2">
              {wishlistItems.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#071124] p-2.5 text-xs">
                  <span className="font-semibold text-white truncate">{p.title}</span>
                  <button
                    type="button"
                    onClick={() => onAddToCart(p.id)}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold shrink-0"
                  >
                    + Keranjang
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-sky-400" />
              Chat Penjual Resmi
            </h3>
            <select
              value={chatStoreId}
              onChange={(e) => setChatStoreId(Number(e.target.value))}
              className="rounded-lg bg-[#071124] border border-slate-700 px-2.5 py-1 text-xs text-white"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="h-40 overflow-y-auto rounded-xl bg-[#071124] border border-slate-800 p-3 space-y-2 text-xs">
            {chatMsgs.length === 0 ? (
              <p className="text-slate-500">Mulai tanya stok, garansi, atau grosir langsung ke penjual.</p>
            ) : (
              chatMsgs.map((m) => (
                <div key={m.id}>
                  <span className="font-bold text-sky-300">{m.senderName}: </span>
                  <span className="text-slate-200">{m.messageText}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Tulis pesan ke penjual..."
              className="flex-1 rounded-xl bg-[#071124] border border-slate-700 px-3 py-1.5 text-xs text-white"
            />
            <button type="submit" className="px-3 py-1.5 rounded-xl bg-blue-600 text-white">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Saved Addresses & Trust/Safety Disputes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveAddress} className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-400" />
            Buku Alamat Pembeli ({addresses.length})
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="Label (Rumah/Kantor)"
              value={addrForm.label}
              onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <input
              required
              placeholder="Nama Penerima *"
              value={addrForm.recipientName}
              onChange={(e) => setAddrForm({ ...addrForm, recipientName: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <input
              required
              placeholder="Telepon *"
              value={addrForm.phone}
              onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <input
              required
              placeholder="Kota *"
              value={addrForm.city}
              onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
          </div>
          <input
            required
            placeholder="Alamat Lengkap & Kode Pos *"
            value={addrForm.fullAddress}
            onChange={(e) => setAddrForm({ ...addrForm, fullAddress: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-xs font-bold text-white">
            Simpan Alamat
          </button>
        </form>

        <form onSubmit={handleSubmitDispute} className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            Pusat Bantuan, Retur &amp; Perlindungan Pembeli ({disputes.length})
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={disputeForm.targetKind}
              onChange={(e) => setDisputeForm({ ...disputeForm, targetKind: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            >
              <option value="order">Komplain Pesanan</option>
              <option value="product">Laporkan Produk</option>
              <option value="store">Laporkan Toko</option>
            </select>
            <select
              value={disputeForm.requestedResolution}
              onChange={(e) => setDisputeForm({ ...disputeForm, requestedResolution: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            >
              <option value="refund">Pengembalian Dana (Refund)</option>
              <option value="return">Retur / Tukar Barang</option>
              <option value="moderation">Moderasi Keamanan</option>
            </select>
          </div>
          <input
            required
            placeholder="Judul Keluhan / Alasan Laporan *"
            value={disputeForm.reason}
            onChange={(e) => setDisputeForm({ ...disputeForm, reason: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <textarea
            rows={2}
            placeholder="Kronologi & detail kendala..."
            value={disputeForm.details}
            onChange={(e) => setDisputeForm({ ...disputeForm, details: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 text-xs font-bold text-white">
            Kirim Tiket Trust &amp; Safety
          </button>
        </form>
      </div>
    </div>
  );
};
