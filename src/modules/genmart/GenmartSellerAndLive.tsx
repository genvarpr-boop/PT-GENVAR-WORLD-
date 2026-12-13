import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Edit3,
  Film,
  Flag,
  Heart,
  MessageSquare,
  Package,
  Pin,
  Plus,
  Radio,
  Send,
  Share2,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
  Users,
  Video,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GenmartCategoryItem,
  GenmartLiveMessageItem,
  GenmartLiveSessionItem,
  GenmartOrderEntry,
  GenmartProductItem,
  GenmartStoreItem,
  GenmartVideoItem,
} from '../../types/ecosystem.ts';

interface SellerCenterProps {
  categories: GenmartCategoryItem[];
  myStores: GenmartStoreItem[];
  allProducts: GenmartProductItem[];
  orders: GenmartOrderEntry[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isErr?: boolean) => void;
}

export const GenmartSellerCenter: React.FC<SellerCenterProps> = ({
  categories,
  myStores,
  allProducts,
  orders,
  onRefresh,
  onToast,
}) => {
  const [selectedStoreId, setSelectedStoreId] = useState<number>(myStores[0]?.id || 0);
  useEffect(() => {
    if (!selectedStoreId && myStores[0]?.id) setSelectedStoreId(myStores[0].id);
  }, [myStores, selectedStoreId]);

  const [storeForm, setStoreForm] = useState({
    name: '',
    tagline: '',
    description: '',
    city: 'Jakarta',
    country: 'Indonesia',
    address: '',
    storeTier: 'retail',
  });

  const [prodForm, setProdForm] = useState({
    title: '',
    categorySlug: categories[0]?.slug || 'electronics',
    subcategory: '',
    sku: '',
    priceIdr: '',
    discountPriceIdr: '',
    wholesaleMinQty: '',
    wholesalePriceIdr: '',
    stock: '25',
    weightGrams: '500',
    description: '',
    photoUrl: '',
    videoUrl: '',
    variationsText: 'Ukuran: S, M, L',
    isInternational: false,
    isLocalUmkm: true,
    isPremium: false,
    isDigital: false,
    isFlashSale: false,
  });

  const [editingProd, setEditingProd] = useState<GenmartProductItem | null>(null);
  const [shipInputs, setShipInputs] = useState<Record<number, { resi: string; status: string }>>({});
  const [busy, setBusy] = useState(false);

  const activeStore = myStores.find((s) => s.id === selectedStoreId) || myStores[0] || null;
  const storeProducts = activeStore
    ? allProducts.filter((p) => p.storeId === activeStore.id)
    : [];
  const storeOrders = activeStore
    ? orders.filter((o) => o.storeId === activeStore.id)
    : [];

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await megaApiFetch('/api/genmart/stores', {
        method: 'POST',
        body: JSON.stringify(storeForm),
      });
      setStoreForm({
        name: '',
        tagline: '',
        description: '',
        city: 'Jakarta',
        country: 'Indonesia',
        address: '',
        storeTier: 'retail',
      });
      await onRefresh();
      onToast('Toko berhasil didaftarkan & masuk antrean verifikasi GENMART.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mendaftarkan toko', true);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return onToast('Silakan buat toko terlebih dahulu.', true);
    setBusy(true);
    try {
      const variationsJson = prodForm.variationsText
        .split(';')
        .map((grp) => {
          const [name, opts] = grp.split(':');
          return {
            name: (name || 'Varian').trim(),
            options: (opts || 'Standard')
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean),
          };
        })
        .filter((v) => v.options.length > 0);

      await megaApiFetch('/api/genmart/products', {
        method: 'POST',
        body: JSON.stringify({
          storeId: activeStore.id,
          categorySlug: prodForm.categorySlug,
          subcategory: prodForm.subcategory,
          title: prodForm.title,
          sku: prodForm.sku,
          priceIdr: Number(prodForm.priceIdr),
          discountPriceIdr: Number(prodForm.discountPriceIdr) || 0,
          wholesaleMinQty: Number(prodForm.wholesaleMinQty) || 0,
          wholesalePriceIdr: Number(prodForm.wholesalePriceIdr) || 0,
          stock: Number(prodForm.stock) || 0,
          weightGrams: Number(prodForm.weightGrams) || 500,
          description: prodForm.description,
          photosJson: prodForm.photoUrl.trim() ? [prodForm.photoUrl.trim()] : [],
          videoUrl: prodForm.videoUrl.trim(),
          variationsJson,
          isInternational: prodForm.isInternational,
          isLocalUmkm: prodForm.isLocalUmkm,
          isPremium: prodForm.isPremium,
          isDigital: prodForm.isDigital,
          isFlashSale: prodForm.isFlashSale,
        }),
      });
      setProdForm((p) => ({ ...p, title: '', sku: '', priceIdr: '', discountPriceIdr: '', description: '' }));
      await onRefresh();
      onToast('Produk berhasil ditambahkan ke etalase GENMART.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah produk', true);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateProduct = async () => {
    if (!editingProd) return;
    setBusy(true);
    try {
      await megaApiFetch(`/api/genmart/products/${editingProd.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editingProd.title,
          priceIdr: editingProd.priceIdr,
          discountPriceIdr: editingProd.discountPriceIdr,
          stock: editingProd.stock,
          isFlashSale: editingProd.isFlashSale,
          description: editingProd.description,
        }),
      });
      setEditingProd(null);
      await onRefresh();
      onToast('Produk berhasil diperbarui.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui produk', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivateProduct = async (id: number) => {
    setBusy(true);
    try {
      await megaApiFetch(`/api/genmart/products/${id}`, { method: 'DELETE' });
      await onRefresh();
      onToast('Produk dinonaktifkan dari katalog publik.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menonaktifkan produk', true);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateShipping = async (orderId: number) => {
    const val = shipInputs[orderId] || { resi: '', status: 'in_transit' };
    setBusy(true);
    try {
      await megaApiFetch(`/api/genmart/orders/${orderId}/shipping`, {
        method: 'PATCH',
        body: JSON.stringify({
          trackingNumber: val.resi,
          deliveryStatus: val.status,
          locationNote: activeStore?.city || 'Hub Penjual',
        }),
      });
      await onRefresh();
      onToast('Nomor resi dan status pengiriman diperbarui.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui pengiriman', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Store Selector */}
      <div className="rounded-2xl border border-blue-500/30 bg-[#0A1833] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Store className="w-5 h-5 text-emerald-400" />
              GENMART Seller Center
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Kelola toko resmi, UMKM, grosir B2B, katalog produk, stok, harga bertingkat, dan pengiriman pesanan.
            </p>
          </div>
          {myStores.length > 0 && (
            <select
              value={activeStore?.id || ''}
              onChange={(e) => setSelectedStoreId(Number(e.target.value))}
              className="rounded-xl bg-[#071124] border border-slate-600 px-3 py-2 text-sm text-white"
            >
              {myStores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.verificationStatus.toUpperCase()})
                </option>
              ))}
            </select>
          )}
        </div>

        {activeStore && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-700/60">
            <div className="rounded-xl bg-[#071124] p-3">
              <p className="text-[11px] uppercase text-slate-400">Status Toko</p>
              <p className="text-sm font-bold text-emerald-400 mt-0.5 uppercase">
                {activeStore.verificationStatus}
              </p>
            </div>
            <div className="rounded-xl bg-[#071124] p-3">
              <p className="text-[11px] uppercase text-slate-400">Tipe Mitra</p>
              <p className="text-sm font-bold text-sky-300 mt-0.5 uppercase">{activeStore.storeTier}</p>
            </div>
            <div className="rounded-xl bg-[#071124] p-3">
              <p className="text-[11px] uppercase text-slate-400">Produk Aktif</p>
              <p className="text-sm font-bold text-white mt-0.5 tabular-nums">{storeProducts.length}</p>
            </div>
            <div className="rounded-xl bg-[#071124] p-3">
              <p className="text-[11px] uppercase text-slate-400">Pengikut Toko</p>
              <p className="text-sm font-bold text-white mt-0.5 tabular-nums">{activeStore.followerCount}</p>
            </div>
          </div>
        )}
      </div>

      {/* Create New Store */}
      <form
        onSubmit={handleCreateStore}
        className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-4"
      >
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-sky-400" />
          Buka Toko Baru / Daftar Penjual Terverifikasi
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            required
            placeholder="Nama Toko *"
            value={storeForm.name}
            onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })}
            className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
          />
          <select
            value={storeForm.storeTier}
            onChange={(e) => setStoreForm({ ...storeForm, storeTier: e.target.value })}
            className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
          >
            <option value="retail">Toko Retail</option>
            <option value="umkm">UMKM Nasional</option>
            <option value="official_brand">Official Brand</option>
            <option value="wholesale">Grosir / Wholesale</option>
            <option value="supplier">Supplier / Distributor</option>
            <option value="factory">Pabrik / Manufaktur</option>
            <option value="importer">Importir</option>
            <option value="exporter">Eksportir</option>
          </select>
          <input
            placeholder="Kota & Negara (cth: Bandung)"
            value={storeForm.city}
            onChange={(e) => setStoreForm({ ...storeForm, city: e.target.value })}
            className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
          />
          <input
            placeholder="Slogan / Tagline Toko"
            value={storeForm.tagline}
            onChange={(e) => setStoreForm({ ...storeForm, tagline: e.target.value })}
            className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
          />
          <input
            placeholder="Alamat Lengkap Toko / Gudang"
            value={storeForm.address}
            onChange={(e) => setStoreForm({ ...storeForm, address: e.target.value })}
            className="md:col-span-2 rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
        >
          Daftarkan Toko ke GENMART
        </button>
      </form>

      {/* Add Product Form */}
      {activeStore && (
        <form
          onSubmit={handleCreateProduct}
          className="rounded-2xl border border-emerald-500/30 bg-[#0A1833] p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-emerald-400" />
            Tambah Produk Baru ke {activeStore.name}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              placeholder="Nama Produk *"
              value={prodForm.title}
              onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
            />
            <select
              value={prodForm.categorySlug}
              onChange={(e) => setProdForm({ ...prodForm, categorySlug: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
            >
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              placeholder="Subkategori & SKU (cth: Audio)"
              value={prodForm.subcategory}
              onChange={(e) => setProdForm({ ...prodForm, subcategory: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
            />
            <input
              required
              type="number"
              min={100}
              placeholder="Harga Normal (IDR) *"
              value={prodForm.priceIdr}
              onChange={(e) => setProdForm({ ...prodForm, priceIdr: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white tabular-nums"
            />
            <input
              type="number"
              min={0}
              placeholder="Harga Diskon (IDR, opsional)"
              value={prodForm.discountPriceIdr}
              onChange={(e) => setProdForm({ ...prodForm, discountPriceIdr: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white tabular-nums"
            />
            <input
              required
              type="number"
              min={0}
              placeholder="Stok Tersedia *"
              value={prodForm.stock}
              onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white tabular-nums"
            />
            <input
              type="number"
              min={0}
              placeholder="Min Qty Grosir B2B (opsional)"
              value={prodForm.wholesaleMinQty}
              onChange={(e) => setProdForm({ ...prodForm, wholesaleMinQty: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white tabular-nums"
            />
            <input
              type="number"
              min={0}
              placeholder="Harga Grosir / Unit (IDR)"
              value={prodForm.wholesalePriceIdr}
              onChange={(e) => setProdForm({ ...prodForm, wholesalePriceIdr: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white tabular-nums"
            />
            <input
              type="number"
              min={0}
              placeholder="Berat (gram)"
              value={prodForm.weightGrams}
              onChange={(e) => setProdForm({ ...prodForm, weightGrams: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white tabular-nums"
            />
            <input
              placeholder="URL Foto Produk (https://... atau /src/assets/...)"
              value={prodForm.photoUrl}
              onChange={(e) => setProdForm({ ...prodForm, photoUrl: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
            />
            <input
              placeholder="Variasi (cth: Ukuran: M, L; Warna: Biru, Hitam)"
              value={prodForm.variationsText}
              onChange={(e) => setProdForm({ ...prodForm, variationsText: e.target.value })}
              className="sm:col-span-2 rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Deskripsi detail produk, spesifikasi, garansi resmi..."
            value={prodForm.description}
            onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
            className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
          />
          <div className="flex flex-wrap gap-4 text-xs text-slate-300">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={prodForm.isLocalUmkm}
                onChange={(e) => setProdForm({ ...prodForm, isLocalUmkm: e.target.checked })}
              />
              Produk UMKM Lokal
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={prodForm.isInternational}
                onChange={(e) => setProdForm({ ...prodForm, isInternational: e.target.checked })}
              />
              Ekspor / Internasional
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={prodForm.isDigital}
                onChange={(e) => setProdForm({ ...prodForm, isDigital: e.target.checked })}
              />
              Produk Digital
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={prodForm.isFlashSale}
                onChange={(e) => setProdForm({ ...prodForm, isFlashSale: e.target.checked })}
              />
              Flash Sale
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
          >
            Publikasikan Produk
          </button>
        </form>
      )}

      {/* Store Products Management */}
      {storeProducts.length > 0 && (
        <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Katalog Produk Toko ({storeProducts.length})</h3>
          <div className="space-y-2.5">
            {storeProducts.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#071124] border border-slate-800 p-3"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{p.title}</p>
                  <p className="text-xs text-slate-400 tabular-nums">
                    SKU: {p.sku} · QR: {p.qrCodeUid} · Harga: Rp {p.priceIdr.toLocaleString('id-ID')} · Stok: {p.stock} · Terjual: {p.soldCount}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProd(p)}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600/20 text-sky-300 text-xs flex items-center gap-1 hover:bg-blue-600/30"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeactivateProduct(p.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 text-rose-300 text-xs flex items-center gap-1 hover:bg-rose-600/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Nonaktifkan
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingProd && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-blue-500/40 bg-[#0A1833] p-5 space-y-3">
            <h4 className="text-sm font-bold text-white">Edit Produk — {editingProd.sku}</h4>
            <input
              value={editingProd.title}
              onChange={(e) => setEditingProd({ ...editingProd, title: e.target.value })}
              className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={editingProd.priceIdr}
                onChange={(e) => setEditingProd({ ...editingProd, priceIdr: Number(e.target.value) })}
                className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white tabular-nums"
              />
              <input
                type="number"
                value={editingProd.discountPriceIdr}
                onChange={(e) => setEditingProd({ ...editingProd, discountPriceIdr: Number(e.target.value) })}
                className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white tabular-nums"
              />
              <input
                type="number"
                value={editingProd.stock}
                onChange={(e) => setEditingProd({ ...editingProd, stock: Number(e.target.value) })}
                className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-sm text-white tabular-nums"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProd(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleUpdateProduct}
                className="px-4 py-1.5 rounded-lg bg-blue-600 text-xs font-bold text-white"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Store Order Shipping Fulfillment */}
      {storeOrders.length > 0 && (
        <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Truck className="w-4 h-4 text-sky-400" />
            Pesanan Masuk Toko &amp; Input Resi ({storeOrders.length})
          </h3>
          {storeOrders.map((o) => {
            const state = shipInputs[o.id] || {
              resi: o.trackingNumber || '',
              status: o.deliveryStatus === 'packed' ? 'in_transit' : o.deliveryStatus,
            };
            return (
              <div
                key={o.id}
                className="rounded-xl bg-[#071124] border border-slate-800 p-3 space-y-2"
              >
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-bold text-white">{o.orderNumber}</span>
                  <span className="text-slate-300 tabular-nums">
                    Rp {o.totalIdr.toLocaleString('id-ID')} · Bayar: {o.paymentStatus} · Kirim: {o.deliveryStatus}
                  </span>
                </div>
                {o.paymentStatus === 'paid_verified' ? (
                  <div className="flex flex-wrap gap-2">
                    <input
                      placeholder="Nomor Resi Kurir..."
                      value={state.resi}
                      onChange={(e) =>
                        setShipInputs({ ...shipInputs, [o.id]: { ...state, resi: e.target.value } })
                      }
                      className="flex-1 min-w-[180px] rounded-lg bg-[#0B1730] border border-slate-700 px-3 py-1.5 text-xs text-white"
                    />
                    <select
                      value={state.status}
                      onChange={(e) =>
                        setShipInputs({ ...shipInputs, [o.id]: { ...state, status: e.target.value } })
                      }
                      className="rounded-lg bg-[#0B1730] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="packed">Dikemas</option>
                      <option value="in_transit">Dalam Pengiriman</option>
                      <option value="delivered">Tiba di Tujuan</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleUpdateShipping(o.id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-xs font-bold text-white"
                    >
                      Simpan Resi
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-amber-300">
                    Menunggu verifikasi pembayaran sebelum resi dapat dikirim.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface LiveAndVideoProps {
  mode: 'live' | 'video';
  liveSessions: GenmartLiveSessionItem[];
  videos: GenmartVideoItem[];
  products: GenmartProductItem[];
  myStores: GenmartStoreItem[];
  isSignedIn: boolean;
  getToken: () => Promise<string | null>;
  onAddToCart: (productId: number, variation?: string) => Promise<void>;
  onFollowStore: (storeId: number) => Promise<void>;
  followedStoreIds: number[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isErr?: boolean) => void;
}

export const GenmartLiveAndVideoHub: React.FC<LiveAndVideoProps> = ({
  mode,
  liveSessions,
  videos,
  products,
  myStores,
  isSignedIn,
  getToken,
  onAddToCart,
  onFollowStore,
  followedStoreIds,
  onRefresh,
  onToast,
}) => {
  const [activeLiveId, setActiveLiveId] = useState<number>(liveSessions[0]?.id || 0);
  useEffect(() => {
    if (!activeLiveId && liveSessions[0]?.id) setActiveLiveId(liveSessions[0].id);
  }, [liveSessions, activeLiveId]);

  const activeLive = liveSessions.find((l) => l.id === activeLiveId) || liveSessions[0] || null;
  const [liveMessages, setLiveMessages] = useState<GenmartLiveMessageItem[]>([]);
  const [liveViewerCount, setLiveViewerCount] = useState<number>(0);
  const [chatInput, setChatInput] = useState('');
  const [newLiveForm, setNewLiveForm] = useState({
    title: '',
    streamUrl: '',
    promoVoucherCode: 'LIVESHOP15',
    status: 'live',
  });

  // Load initial live messages and subscribe via WebSocket /ws/genmart
  useEffect(() => {
    if (mode !== 'live' || !activeLive) return;
    let closed = false;

    fetch(`/api/genmart/live/${activeLive.id}/messages`)
      .then((r) => r.json())
      .then((d) => {
        if (!closed && Array.isArray(d.messages)) setLiveMessages(d.messages);
      })
      .catch(() => {});

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/genmart`);
    ws.onopen = async () => {
      const token = isSignedIn ? await getToken().catch(() => null) : null;
      ws.send(
        JSON.stringify({
          type: 'subscribe',
          channel: `live:${activeLive.id}`,
          token: token || '',
        })
      );
    };
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(String(ev.data)) as Record<string, unknown>;
        if (data.type === 'genmart:subscribed' || data.type === 'live:viewers') {
          setLiveViewerCount(Number(data.viewerCount) || 0);
        } else if (data.type === 'live:message' && data.message) {
          const msg = data.message as GenmartLiveMessageItem;
          setLiveMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
          );
        } else if (data.type === 'live:message_updated' && data.message) {
          const upd = data.message as GenmartLiveMessageItem;
          setLiveMessages((prev) =>
            upd.isModRemoved
              ? prev.filter((m) => m.id !== upd.id)
              : prev.map((m) => (m.id === upd.id ? upd : m))
          );
        }
      } catch {
        // ignore
      }
    };

    return () => {
      closed = true;
      ws.close();
    };
  }, [mode, activeLive?.id, isSignedIn, getToken]);

  const handleSendLiveChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLive || !chatInput.trim()) return;
    try {
      await megaApiFetch(`/api/genmart/live/${activeLive.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ messageText: chatInput.trim() }),
      });
      setChatInput('');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Harap login untuk mengirim chat live.', true);
    }
  };

  const handleCreateLive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myStores[0]) return onToast('Anda memerlukan toko penjual untuk memulai Live Shopping.', true);
    try {
      await megaApiFetch('/api/genmart/live', {
        method: 'POST',
        body: JSON.stringify({
          storeId: myStores[0].id,
          title: newLiveForm.title,
          streamUrl: newLiveForm.streamUrl,
          promoVoucherCode: newLiveForm.promoVoucherCode,
          status: newLiveForm.status,
          featuredProductIdsJson: products.slice(0, 3).map((p) => p.id),
        }),
      });
      setNewLiveForm({ title: '', streamUrl: '', promoVoucherCode: 'LIVESHOP15', status: 'live' });
      await onRefresh();
      onToast('Sesi Live Shopping dibuat.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat Live Shopping', true);
    }
  };

  const handleReportLive = async (sessionId: number) => {
    try {
      await megaApiFetch('/api/genmart/disputes', {
        method: 'POST',
        body: JSON.stringify({
          targetKind: 'live',
          targetId: sessionId,
          reason: 'Pelaporan Siaran Live Shopping',
          details: 'Dilaporkan pengguna untuk peninjauan Trust & Safety.',
        }),
      });
      onToast('Laporan dikirim ke tim Trust & Safety & Owner GENMART.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengirim laporan', true);
    }
  };

  // Video state
  const [newVideo, setNewVideo] = useState({
    title: '',
    videoKind: 'product',
    productId: products[0]?.id ? String(products[0].id) : '',
    videoUrl: '',
    caption: '',
  });
  const [commentByVideo, setCommentByVideo] = useState<Record<number, string>>({});

  const handleVideoInteract = async (videoId: number, interactionKind: 'like' | 'save' | 'share' | 'comment') => {
    try {
      const commentText = commentByVideo[videoId] || '';
      await megaApiFetch(`/api/genmart/videos/${videoId}/interact`, {
        method: 'POST',
        body: JSON.stringify({ interactionKind, commentText }),
      });
      if (interactionKind === 'comment') {
        setCommentByVideo({ ...commentByVideo, [videoId]: '' });
      }
      await onRefresh();
      if (interactionKind === 'share') onToast('Tautan video dibagikan!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Harap login untuk berinteraksi dengan video.', true);
    }
  };

  const handleCreateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myStores[0]) return onToast('Buka toko di Seller Center terlebih dahulu untuk mengunggah video.', true);
    try {
      await megaApiFetch('/api/genmart/videos', {
        method: 'POST',
        body: JSON.stringify({
          storeId: myStores[0].id,
          productId: newVideo.productId ? Number(newVideo.productId) : null,
          title: newVideo.title,
          videoKind: newVideo.videoKind,
          videoUrl: newVideo.videoUrl,
          caption: newVideo.caption,
        }),
      });
      setNewVideo({ ...newVideo, title: '', videoUrl: '', caption: '' });
      await onRefresh();
      onToast('Video social commerce berhasil dipublikasikan.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunggah video', true);
    }
  };

  if (mode === 'live') {
    const pinnedProducts = activeLive
      ? products.filter((p) => (activeLive.featuredProductIdsJson || []).includes(p.id))
      : [];

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Live Stage */}
          <div className="lg:col-span-2 rounded-2xl border border-blue-500/30 bg-[#0A1833] overflow-hidden">
            <div className="aspect-video bg-[#050C1B] relative flex items-center justify-center">
              {activeLive?.streamUrl ? (
                activeLive.streamUrl.includes('youtube.com') || activeLive.streamUrl.includes('youtu.be') ? (
                  <iframe
                    src={activeLive.streamUrl.replace('watch?v=', 'embed/')}
                    title={activeLive.title}
                    className="w-full h-full border-0"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <video src={activeLive.streamUrl} controls className="w-full h-full object-cover" />
                )
              ) : (
                <div className="p-6 text-center max-w-md space-y-2">
                  <Radio className="w-10 h-10 text-emerald-400 mx-auto" />
                  <p className="text-sm font-bold text-white">
                    {activeLive ? activeLive.title : 'Belum Ada Sesi Live Terhubung'}
                  </p>
                  <p className="text-xs text-slate-300">
                    INTEGRATION REQUIRED: Penjual belum menyematkan URL stream resmi (YouTube/HLS .m3u8) atau server RTMP ingest belum dikonfigurasi. Tidak ada siaran palsu yang diputar.
                  </p>
                </div>
              )}
            </div>

            {activeLive && (
              <div className="p-4 border-t border-slate-700/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
                      <Users className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{liveViewerCount} Penonton Real-Time</span>
                      <span>· {activeLive.storeName}</span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-0.5">{activeLive.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeLive.promoVoucherCode && (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-xs font-bold text-emerald-300">
                        Voucher: {activeLive.promoVoucherCode}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onFollowStore(activeLive.storeId)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-bold text-white"
                    >
                      {followedStoreIds.includes(activeLive.storeId) ? 'Diikuti' : 'Ikuti Toko'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportLive(activeLive.id)}
                      className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-rose-300"
                      title="Laporkan Siaran"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Pinned Featured Products */}
                {pinnedProducts.length > 0 && (
                  <div className="pt-2 border-t border-slate-800">
                    <p className="text-xs font-semibold text-slate-300 mb-2">
                      Produk Disematkan dalam Siaran:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {pinnedProducts.map((p) => (
                        <div
                          key={p.id}
                          className="rounded-xl bg-[#071124] border border-slate-800 p-2.5 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <p className="text-xs font-semibold text-white line-clamp-1">{p.title}</p>
                            <p className="text-xs font-bold text-emerald-400 tabular-nums mt-0.5">
                              Rp {(p.discountPriceIdr > 0 ? p.discountPriceIdr : p.priceIdr).toLocaleString('id-ID')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddToCart(p.id)}
                            className="w-full py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white flex items-center justify-center gap-1"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" /> + Keranjang
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live Chat Panel */}
          <div className="rounded-2xl border border-slate-700/70 bg-[#0A1833] flex flex-col h-[460px]">
            <div className="px-4 py-3 border-b border-slate-700/70 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-sky-400" />
                Live Chat Real-Time
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">{liveMessages.length} pesan</span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {liveMessages.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-10">
                  Belum ada chat. Jadilah pembeli pertama yang menyapa penjual di siaran ini.
                </p>
              ) : (
                liveMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl px-3 py-2 text-xs ${
                      m.isPinned
                        ? 'bg-blue-600/20 border border-blue-400/40'
                        : 'bg-[#071124] border border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sky-300">{m.senderName}</span>
                      {m.isPinned && <Pin className="w-3 h-3 text-amber-300" />}
                    </div>
                    <p className="text-slate-200 mt-0.5">{m.messageText}</p>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendLiveChat} className="p-3 border-t border-slate-700/70 flex gap-2">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Tanya penjual secara langsung..."
                className="flex-1 rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-500"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Live Schedule List & Host Form */}
        {myStores.length > 0 && (
          <form
            onSubmit={handleCreateLive}
            className="rounded-2xl border border-slate-700/70 bg-[#0A1833] p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Judul Sesi Live Shopping *</label>
              <input
                required
                value={newLiveForm.title}
                onChange={(e) => setNewLiveForm({ ...newLiveForm, title: e.target.value })}
                placeholder="Unboxing & Diskon Toko..."
                className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">URL Stream Resmi (YouTube / HLS)</label>
              <input
                value={newLiveForm.streamUrl}
                onChange={(e) => setNewLiveForm({ ...newLiveForm, streamUrl: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Voucher Eksklusif Live</label>
              <input
                value={newLiveForm.promoVoucherCode}
                onChange={(e) => setNewLiveForm({ ...newLiveForm, promoVoucherCode: e.target.value })}
                className="w-full rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
            >
              Mulai / Jadwalkan Live
            </button>
          </form>
        )}
      </div>
    );
  }

  // GENMART VIDEO (Social Commerce Feed)
  return (
    <div className="space-y-6">
      {myStores.length > 0 && (
        <form
          onSubmit={handleCreateVideo}
          className="rounded-2xl border border-blue-500/30 bg-[#0A1833] p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Video className="w-4 h-4 text-sky-400" />
            Publikasikan Video Social Commerce (Review / Unboxing / Tutorial)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              required
              placeholder="Judul Video *"
              value={newVideo.title}
              onChange={(e) => setNewVideo({ ...newVideo, title: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <select
              value={newVideo.videoKind}
              onChange={(e) => setNewVideo({ ...newVideo, videoKind: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            >
              <option value="product">Video Produk</option>
              <option value="review">Review Pembeli</option>
              <option value="unboxing">Unboxing</option>
              <option value="tutorial">Tutorial</option>
              <option value="promo">Promo Toko</option>
              <option value="seller">Cerita Penjual</option>
            </select>
            <select
              value={newVideo.productId}
              onChange={(e) => setNewVideo({ ...newVideo, productId: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  Tautkan: {p.title.slice(0, 32)}
                </option>
              ))}
            </select>
            <input
              placeholder="URL Video MP4/Embed (opsional)"
              value={newVideo.videoUrl}
              onChange={(e) => setNewVideo({ ...newVideo, videoUrl: e.target.value })}
              className="rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="flex gap-2">
            <input
              placeholder="Caption singkat video..."
              value={newVideo.caption}
              onChange={(e) => setNewVideo({ ...newVideo, caption: e.target.value })}
              className="flex-1 rounded-xl bg-[#071124] border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white"
            >
              Unggah Video
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {videos.map((v) => (
          <div
            key={v.id}
            className="rounded-2xl border border-slate-700/70 bg-[#0A1833] overflow-hidden flex flex-col"
          >
            <div className="aspect-[4/3] bg-[#071124] relative overflow-hidden">
              {v.videoUrl ? (
                <video src={v.videoUrl} controls poster={v.thumbnailUrl} className="w-full h-full object-cover" />
              ) : (
                <img
                  src={v.thumbnailUrl || '/src/assets/images/genmart_hero_marketplace_1795857476974.jpg'}
                  alt={v.title}
                  className="w-full h-full object-cover"
                />
              )}
              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#071124]/90 text-[10px] font-bold uppercase text-sky-300">
                {v.videoKind}
              </span>
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
              <div>
                <p className="text-[11px] uppercase text-emerald-400 font-semibold">{v.storeName}</p>
                <h4 className="text-sm font-bold text-white mt-0.5">{v.title}</h4>
                <p className="text-xs text-slate-300 mt-1 line-clamp-2">{v.caption}</p>
              </div>

              {v.productId && (
                <div className="rounded-xl bg-[#071124] border border-slate-800 p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{v.productTitle}</p>
                    <p className="text-xs font-bold text-emerald-400 tabular-nums">
                      Rp {(v.productPriceIdr || 0).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddToCart(v.productId!)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-[11px] font-bold text-white shrink-0"
                  >
                    + Keranjang
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs text-slate-300">
                <button
                  type="button"
                  onClick={() => handleVideoInteract(v.id, 'like')}
                  className="inline-flex items-center gap-1 hover:text-rose-400 tabular-nums"
                >
                  <Heart className="w-4 h-4" /> {v.likesCount}
                </button>
                <button
                  type="button"
                  onClick={() => handleVideoInteract(v.id, 'save')}
                  className="inline-flex items-center gap-1 hover:text-sky-400 tabular-nums"
                >
                  <Bookmark className="w-4 h-4" /> {v.savesCount}
                </button>
                <button
                  type="button"
                  onClick={() => handleVideoInteract(v.id, 'share')}
                  className="inline-flex items-center gap-1 hover:text-emerald-400 tabular-nums"
                >
                  <Share2 className="w-4 h-4" /> {v.sharesCount}
                </button>
                <button
                  type="button"
                  onClick={() => onFollowStore(v.storeId)}
                  className="text-xs font-semibold text-sky-300 hover:underline"
                >
                  {followedStoreIds.includes(v.storeId) ? 'Diikuti' : 'Ikuti'}
                </button>
              </div>

              <div className="flex gap-1.5">
                <input
                  value={commentByVideo[v.id] || ''}
                  onChange={(e) => setCommentByVideo({ ...commentByVideo, [v.id]: e.target.value })}
                  placeholder={`Tulis komentar (${v.commentsCount})...`}
                  className="flex-1 rounded-lg bg-[#071124] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => handleVideoInteract(v.id, 'comment')}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-xs font-bold text-white"
                >
                  <Film className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
