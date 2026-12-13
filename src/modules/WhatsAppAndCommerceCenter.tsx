import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Info,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type {
  EcommerceProductItem,
  WhatsAppCenterConfigItem,
} from '../types/ecosystem.ts';

export const WhatsAppAndCommerceCenter: React.FC<{
  initialTab?: 'whatsapp' | 'ecommerce';
}> = ({ initialTab = 'whatsapp' }) => {
  const { authFetch, isOwner, isAdmin, firebaseUser, signInWithGoogle } = useAuth();
  const [tab, setTab] = useState<'whatsapp' | 'ecommerce'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const [waConfig, setWaConfig] = useState<WhatsAppCenterConfigItem | null>(null);
  const [products, setProducts] = useState<EcommerceProductItem[]>([]);

  // WhatsApp Opt-in & Config Edit State
  const [personalNum, setPersonalNum] = useState('');
  const [businessNum, setBusinessNum] = useState('');
  const [businessName, setBusinessName] = useState('PT GENVAR WORLD Official');
  const [greetingMsg, setGreetingMsg] = useState('');
  const [phoneNumberId, setPhoneNumberId] = useState('');

  const [recipientNumber, setRecipientNumber] = useState('');
  const [selectedTpl, setSelectedTpl] = useState('Sambutan Klien GJTV');
  const [sendBody, setSendBody] = useState('');
  const [sendChannel, setSendChannel] = useState<'business_api' | 'personal'>('business_api');
  const [optInConfirmed, setOptInConfirmed] = useState(false);
  const [waStatusMsg, setWaStatusMsg] = useState('');

  // New Product Form (Admin)
  const [prodTitle, setProdTitle] = useState('');
  const [prodCat, setProdCat] = useState('Merchandise Resmi');
  const [prodPrice, setProdPrice] = useState('150000');
  const [prodStock, setProdStock] = useState('25');
  const [prodDesc, setProdDesc] = useState('');
  const [prodWaCatalog, setProdWaCatalog] = useState(true);
  const [prodFeedback, setProdFeedback] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [waRes, ecRes] = await Promise.all([
        authFetch('/api/upgrade/whatsapp'),
        fetch('/api/upgrade/ecommerce'),
      ]);
      if (waRes.ok) {
        const wd = await waRes.json();
        const cfg: WhatsAppCenterConfigItem = wd.config;
        setWaConfig(cfg);
        setPersonalNum(cfg.personalNumber || '');
        setBusinessNum(cfg.businessNumber || '');
        setBusinessName(cfg.businessName || '');
        setGreetingMsg(cfg.greetingMessage || '');
        setPhoneNumberId(cfg.cloudApiPhoneNumberId || '');
        if (!sendBody && cfg.templatesJson?.[0]) {
          setSendBody(cfg.templatesJson[0].body);
        }
      }
      if (ecRes.ok) {
        const ed = await ecRes.json();
        setProducts(ed.products || []);
      }
    } catch (err) {
      console.error('Load WhatsApp/Ecommerce error:', err);
    }
  }, [authFetch, sendBody]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveWaConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/upgrade/whatsapp', {
      method: 'PUT',
      body: JSON.stringify({
        personalNumber: personalNum,
        businessNumber: businessNum,
        businessName,
        greetingMessage: greetingMsg,
        cloudApiPhoneNumberId: phoneNumberId,
      }),
    });
    if (res.ok) {
      setWaStatusMsg('Konfigurasi nomor WhatsApp & WhatsApp Business tersimpan.');
      loadData();
    } else {
      const err = await res.json();
      setWaStatusMsg(err.error || 'Gagal menyimpan konfigurasi WhatsApp.');
    }
  };

  const handleOptInSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    setWaStatusMsg('');
    const res = await authFetch('/api/upgrade/whatsapp/opt-in-send', {
      method: 'POST',
      body: JSON.stringify({
        recipientNumber,
        templateName: selectedTpl,
        messageBody: sendBody,
        optInConfirmed,
        channel: sendChannel,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setWaStatusMsg(data.error || 'Gagal memproses pesan WhatsApp.');
      return;
    }
    if (data.mode === 'cloud_api') {
      setWaStatusMsg('Pesan terkirim melalui Meta WhatsApp Cloud API resmi!');
    } else if (data.waMeUrl) {
      setWaStatusMsg(
        data.notice || 'Membuka tautan resmi WhatsApp (wa.me) dengan pesan siap kirim.'
      );
      window.open(data.waMeUrl, '_blank', 'noopener,noreferrer');
    }
    loadData();
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProdFeedback('');
    const res = await authFetch('/api/upgrade/ecommerce', {
      method: 'POST',
      body: JSON.stringify({
        title: prodTitle,
        category: prodCat,
        priceIdr: Number(prodPrice),
        stockCount: Number(prodStock),
        description: prodDesc,
        showInWhatsappCatalog: prodWaCatalog,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setProdFeedback(`Produk "${data.product.title}" ditambahkan ke E-Commerce!`);
      setProdTitle('');
      setProdDesc('');
      loadData();
    } else {
      setProdFeedback(data.error || 'Gagal menambah produk.');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    const res = await authFetch(`/api/upgrade/ecommerce/${id}`, { method: 'DELETE' });
    if (res.ok) loadData();
  };

  const buildWaOrderLink = (prod: EcommerceProductItem) => {
    const target = (businessNum || personalNum || '628110000000').replace(/[^\d]/g, '');
    const msg = `Halo ${businessName}, saya tertarik memesan produk:\n• ${prod.title}\n• Harga: Rp ${prod.priceIdr.toLocaleString('id-ID')}\nMohon informasi pembayarannya.`;
    return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            PT GENVAR WORLD · COMMUNICATIONS & STORE
          </p>
          <h1 className="text-2xl font-extrabold font-display text-white mt-0.5">
            {tab === 'whatsapp'
              ? 'GENVAR WhatsApp & WhatsApp Business Center'
              : 'GENVAR E-Commerce & Katalog Resmi'}
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Pemisahan resmi WhatsApp Personal & WhatsApp Business, pesan opt-in, katalog produk, dan integrasi Cloud API.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab('whatsapp')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              tab === 'whatsapp'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp Center
          </button>
          <button
            onClick={() => setTab('ecommerce')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
              tab === 'ecommerce'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            E-Commerce ({products.length})
          </button>
        </div>
      </div>

      {tab === 'whatsapp' ? (
        <div className="space-y-6">
          {/* Transparent Technical Compliance Note */}
          <div className="rounded-2xl border border-cyan-700/50 bg-cyan-950/30 p-4 flex items-start gap-3 text-xs text-cyan-100">
            <Info className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="space-y-1 leading-relaxed">
              <p className="font-bold text-white">
                Informasi Transparan Sistem Nomor & Kode WhatsApp (GENVAR CONNECT & WhatsApp Center)
              </p>
              <p>
                Sesuai standar internasional telekomunikasi & kebijakan Meta WhatsApp: aplikasi web tidak dapat menciptakan jutaan nomor telepon seluler aktif maupun kode OTP verifikasi gratis secara sepihak tanpa penyedia operator telekomunikasi/VoIP resmi. Gunakan nomor pribadi atau bisnis milik Anda di bawah ini untuk tautan <code className="text-cyan-300">wa.me</code>, katalog produk, dan Cloud API—atau sambungkan penyedia VoIP berlisensi melalui modul <strong>GENVAR CONNECT</strong>.
              </p>
            </div>
          </div>

          {/* Separated WhatsApp Personal & WhatsApp Business Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">WhatsApp Personal</h2>
                    <p className="text-[11px] text-slate-400">
                      Komunikasi langsung kreator & dukungan cepat
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                  OFFICIAL
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Nomor Terdaftar:{' '}
                <strong className="text-white font-mono-tabular">
                  {personalNum || 'Belum diatur (atur oleh Admin di bawah)'}
                </strong>
              </p>
              <a
                href={`https://wa.me/${(personalNum || '').replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                  greetingMsg || 'Halo tim PT GENVAR WORLD'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Chat via WhatsApp
              </a>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      WhatsApp Business ({businessName})
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Katalog produk, layanan B2B & Cloud API
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    waConfig?.hasCloudApiToken
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {waConfig?.hasCloudApiToken ? 'CLOUD API AKTIF' : 'MODE WA.ME'}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Nomor Bisnis:{' '}
                <strong className="text-white font-mono-tabular">
                  {businessNum || 'Belum diatur (atur oleh Admin di bawah)'}
                </strong>
              </p>
              <a
                href={`https://wa.me/${(businessNum || '').replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                  greetingMsg || 'Halo PT GENVAR WORLD Business'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Chat WhatsApp Business
              </a>
            </div>
          </div>

          {/* Opt-in Message Sender + Admin Configuration */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleOptInSend}
              className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-400" />
                Kirim Pesan Template (Wajib Persetujuan Opt-In)
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={recipientNumber}
                  onChange={(e) => setRecipientNumber(e.target.value)}
                  placeholder="No. Tujuan (mis: 628123456789)"
                  required
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <select
                  value={sendChannel}
                  onChange={(e) =>
                    setSendChannel(e.target.value as 'business_api' | 'personal')
                  }
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  <option value="business_api">Saluran: WhatsApp Business</option>
                  <option value="personal">Saluran: WhatsApp Personal</option>
                </select>
              </div>

              {waConfig?.templatesJson && waConfig.templatesJson.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {waConfig.templatesJson.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setSelectedTpl(tpl.name);
                        setSendBody(tpl.body);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-200 hover:border-emerald-500 cursor-pointer"
                    >
                      Pakai Template: {tpl.name}
                    </button>
                  ))}
                </div>
              )}

              <textarea
                value={sendBody}
                onChange={(e) => setSendBody(e.target.value)}
                rows={3}
                placeholder="Isi pesan WhatsApp resmi..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-xs text-white"
              />

              <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={optInConfirmed}
                  onChange={(e) => setOptInConfirmed(e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <span>
                  Saya memastikan penerima pesan ini telah memberikan persetujuan (opt-in) dan tidak melanggar kebijakan anti-spam WhatsApp.
                </span>
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
              >
                Kirim Pesan / Buka WhatsApp
              </button>

              {waStatusMsg && (
                <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/40 p-3 text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{waStatusMsg}</span>
                </div>
              )}
            </form>

            {/* Admin WhatsApp Numbers Config */}
            {(isOwner || isAdmin) && (
              <form
                onSubmit={handleSaveWaConfig}
                className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-400" />
                  Pengaturan Nomor Resmi WhatsApp (Admin)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      Nomor WhatsApp Personal (format 628xxx)
                    </label>
                    <input
                      value={personalNum}
                      onChange={(e) => setPersonalNum(e.target.value)}
                      placeholder="62812..."
                      className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      Nomor WhatsApp Business (format 628xxx)
                    </label>
                    <input
                      value={businessNum}
                      onChange={(e) => setBusinessNum(e.target.value)}
                      placeholder="62811..."
                      className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Nama Profil Bisnis"
                    className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value)}
                    placeholder="Meta Cloud API Phone Number ID (opsional)"
                    className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                </div>
                <textarea
                  value={greetingMsg}
                  onChange={(e) => setGreetingMsg(e.target.value)}
                  rows={2}
                  placeholder="Pesan sapaan default saat pelanggan menekan tombol Chat"
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] p-2.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
                >
                  Simpan Pengaturan WhatsApp
                </button>
              </form>
            )}
          </div>
        </div>
      ) : (
        /* GENVAR E-COMMERCE & WHATSAPP BUSINESS CATALOG */
        <div className="space-y-6">
          {(isOwner || isAdmin) && (
            <form
              onSubmit={handleCreateProduct}
              className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3"
            >
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-400" />
                Tambah Produk Baru ke Toko PT GENVAR WORLD & Katalog WhatsApp
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                  value={prodTitle}
                  onChange={(e) => setProdTitle(e.target.value)}
                  placeholder="Nama produk / layanan"
                  required
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <input
                  value={prodCat}
                  onChange={(e) => setProdCat(e.target.value)}
                  placeholder="Kategori"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  placeholder="Harga (IDR)"
                  required
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
                <input
                  type="number"
                  value={prodStock}
                  onChange={(e) => setProdStock(e.target.value)}
                  placeholder="Stok"
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                />
              </div>
              <textarea
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                rows={2}
                placeholder="Deskripsi singkat produk atau jasa produksi..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] p-2.5 text-xs text-white"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodWaCatalog}
                    onChange={(e) => setProdWaCatalog(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Tampilkan juga di Katalog WhatsApp Business
                </label>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Simpan Produk
                </button>
              </div>
              {prodFeedback && (
                <p className="text-xs text-emerald-300 font-medium">{prodFeedback}</p>
              )}
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden flex flex-col"
              >
                <div className="h-44 bg-slate-900 relative">
                  <img
                    src={prod.imageUrl || '/src/assets/images/gjtv_studio_hero_1794926039434.jpg'}
                    alt={prod.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2.5 left-2.5 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                    {prod.category}
                  </span>
                  {prod.showInWhatsappCatalog && (
                    <span className="absolute top-2.5 right-2.5 rounded-md bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                      WA Catalog
                    </span>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">{prod.title}</h3>
                    <p className="text-lg font-extrabold font-mono-tabular text-emerald-400 mt-1">
                      Rp {prod.priceIdr.toLocaleString('id-ID')}
                    </p>
                    <p className="text-xs text-slate-300 mt-1.5 line-clamp-2">
                      {prod.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-800">
                    <a
                      href={buildWaOrderLink(prod)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Order via WhatsApp Business
                    </a>
                    {(isOwner || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(prod.id)}
                        className="p-2 rounded-lg text-rose-400 hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
