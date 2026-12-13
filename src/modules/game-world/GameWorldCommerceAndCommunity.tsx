import React, { useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
  ShoppingCart,
  Star,
  Trash2,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  GameAchievementItem,
  GameAssetItem,
  GameCategoryItem,
  GameCreatorProfileItem,
  GameCreatorRevenueItem,
  GameModerationLogItem,
  GameOrderItem,
  GamePayoutItem,
  GamePublicationItem,
  GameReportItem,
  GamingCatalogItem,
  GamingChatItem,
  GamingRoomItem,
  GamingTournamentItem,
  GamingUserItem,
} from '../../types/ecosystem.ts';

interface GameWorldCommerceAndCommunityProps {
  section: 'marketplace' | 'creator_center' | 'community' | 'tournament' | 'admin';
  games: GamingCatalogItem[];
  assets: GameAssetItem[];
  categories: GameCategoryItem[];
  orders: GameOrderItem[];
  achievements: GameAchievementItem[];
  creatorProfile: GameCreatorProfileItem | null;
  creatorRevenue: GameCreatorRevenueItem | null;
  payouts: GamePayoutItem[];
  rooms: GamingRoomItem[];
  tournaments: GamingTournamentItem[];
  leaderboard: GamingUserItem[];
  chatRows: GamingChatItem[];
  fxToIdr: Record<string, number>;
  isAdmin: boolean;
  isSignedIn: boolean;
  adminData: {
    publications?: GamePublicationItem[];
    reports?: GameReportItem[];
    payouts?: GamePayoutItem[];
    moderationLogs?: GameModerationLogItem[];
    creators?: GameCreatorProfileItem[];
  } | null;
  onRefreshBootstrap: () => Promise<void>;
  onRequireSignIn: () => void;
  onPlayGame: (game: GamingCatalogItem) => void;
}

export const GameWorldCommerceAndCommunity: React.FC<GameWorldCommerceAndCommunityProps> = ({
  section,
  games,
  assets,
  categories,
  orders,
  achievements,
  creatorProfile,
  creatorRevenue,
  payouts,
  rooms,
  tournaments,
  leaderboard,
  chatRows,
  fxToIdr,
  isAdmin,
  isSignedIn,
  adminData,
  onRefreshBootstrap,
  onRequireSignIn,
  onPlayGame,
}) => {
  const [currency, setCurrency] = useState('IDR');
  const [cart, setCart] = useState<Array<{ itemType: 'game' | 'asset'; itemId: number; title: string; priceIdr: number }>>([]);
  const [voucherCode, setVoucherCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('PT GENVAR Pay / Virtual Invoice');
  const [marketFilter, setMarketFilter] = useState('ALL');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Creator center
  const [studioName, setStudioName] = useState(creatorProfile?.studioName || '');
  const [studioBio, setStudioBio] = useState(creatorProfile?.bio || '');
  const [studioBank, setStudioBank] = useState(creatorProfile?.payoutBankInfo || '');
  const [payoutAmount, setPayoutAmount] = useState(50000);
  const [payoutDest, setPayoutDest] = useState(creatorProfile?.payoutBankInfo || '');

  // Community / Multiplayer / Chat
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomGameSlug, setNewRoomGameSlug] = useState(games[0]?.slug || 'genvar-racing-world');
  const [newRoomPrivate, setNewRoomPrivate] = useState(false);
  const [chatText, setChatText] = useState('');
  const [liveChat, setLiveChat] = useState<GamingChatItem[]>(chatRows);

  // Admin
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  useEffect(() => {
    setLiveChat(chatRows);
  }, [chatRows]);

  useEffect(() => {
    if (section !== 'community') return;
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${proto}://${window.location.host}/ws/gaming?channel=global`);
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed.type === 'chat' && parsed.payload) {
            setLiveChat((prev) => [...prev.slice(-39), parsed.payload]);
          }
        } catch {
          // Ignore malformed frame
        }
      };
    } catch {
      // Optional WS
    }
    return () => {
      ws?.close();
    };
  }, [section]);

  const formatMoney = (idr: number) => {
    if (idr <= 0) return 'GRATIS';
    const rate = fxToIdr[currency] || 1;
    if (currency === 'IDR') return `Rp ${idr.toLocaleString('id-ID')}`;
    const conv = idr / rate;
    return `${currency} ${conv.toFixed(2)}`;
  };

  const addToCart = (item: { itemType: 'game' | 'asset'; itemId: number; title: string; priceIdr: number }) => {
    setCart((prev) =>
      prev.some((x) => x.itemType === item.itemType && x.itemId === item.itemId) ? prev : [...prev, item]
    );
    setStatusMsg(`"${item.title}" ditambahkan ke keranjang.`);
  };

  const handleCheckout = async () => {
    if (!isSignedIn) return onRequireSignIn();
    if (!cart.length) return;
    setBusy(true);
    try {
      const res = await megaApiFetch<{ order: GameOrderItem }>('/api/game-world/marketplace/checkout', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({ itemType: c.itemType, itemId: c.itemId })),
          voucherCode,
          currency,
          paymentMethod,
        }),
      });
      setCart([]);
      setVoucherCode('');
      setStatusMsg(`Transaksi ${res.order.orderCode} berhasil diverifikasi! Item aktif di Library Anda.`);
      await onRefreshBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Checkout gagal.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCreatorProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return onRequireSignIn();
    setBusy(true);
    try {
      await megaApiFetch('/api/game-world/creator/profile', {
        method: 'POST',
        body: JSON.stringify({
          studioName,
          bio: studioBio,
          payoutBankInfo: studioBank,
        }),
      });
      setStatusMsg('Profil Creator Studio berhasil disimpan.');
      await onRefreshBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return onRequireSignIn();
    setBusy(true);
    try {
      await megaApiFetch('/api/game-world/creator/payout', {
        method: 'POST',
        body: JSON.stringify({
          amountIdr: payoutAmount,
          destinationInfo: payoutDest,
        }),
      });
      setStatusMsg('Permintaan pencairan saldo diajukan untuk review admin.');
      await onRefreshBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mengajukan pencairan.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return onRequireSignIn();
    if (!newRoomTitle.trim()) return;
    const g = games.find((x) => x.slug === newRoomGameSlug);
    setBusy(true);
    try {
      await megaApiFetch('/api/gaming/rooms', {
        method: 'POST',
        body: JSON.stringify({
          title: newRoomTitle.trim(),
          gameSlug: newRoomGameSlug,
          gameTitle: g?.title || newRoomGameSlug,
          consoleGen: 'Browser',
          isPrivate: newRoomPrivate,
          maxPlayers: 4,
        }),
      });
      setNewRoomTitle('');
      setStatusMsg('Room Multiplayer real-time berhasil dibuat.');
      await onRefreshBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal membuat room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (roomCode: string) => {
    if (!isSignedIn) return onRequireSignIn();
    setBusy(true);
    try {
      await megaApiFetch('/api/gaming/rooms/join', {
        method: 'POST',
        body: JSON.stringify({ roomCode }),
      });
      setStatusMsg(`Bergabung ke room ${roomCode}!`);
      await onRefreshBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal bergabung room.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) return onRequireSignIn();
    if (!chatText.trim()) return;
    try {
      await megaApiFetch('/api/gaming/chat', {
        method: 'POST',
        body: JSON.stringify({ channel: 'global', message: chatText.trim() }),
      });
      setChatText('');
      await onRefreshBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    }
  };

  const handleJoinTournament = async (id: number) => {
    if (!isSignedIn) return onRequireSignIn();
    setBusy(true);
    try {
      await megaApiFetch(`/api/gaming/tournaments/${id}/join`, { method: 'POST' });
      setStatusMsg('Anda resmi terdaftar di turnamen!');
      await onRefreshBootstrap();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mendaftar turnamen.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminPubStatus = async (pubId: number, status: string) => {
    setBusy(true);
    try {
      await megaApiFetch(`/api/game-world/admin/publications/${pubId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setStatusMsg(`Status publikasi #${pubId} diubah ke ${status}.`);
      await onRefreshBootstrap();
    } finally {
      setBusy(false);
    }
  };

  const handleAdminCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setBusy(true);
    try {
      await megaApiFetch('/api/game-world/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName.trim(), description: newCatDesc.trim() }),
      });
      setNewCatName('');
      setNewCatDesc('');
      await onRefreshBootstrap();
      setStatusMsg('Kategori baru ditambahkan ke GENVAR GAME WORLD.');
    } finally {
      setBusy(false);
    }
  };

  const subtotal = cart.reduce((s, c) => s + c.priceIdr, 0);
  const discount = voucherCode.trim().toUpperCase() === 'GENVAR20' ? Math.round(subtotal * 0.2) : 0;
  const total = Math.max(0, subtotal - discount);

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg('')} className="text-slate-300 cursor-pointer">Tutup</button>
        </div>
      )}

      {/* GAME MARKETPLACE */}
      {section === 'marketplace' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-2xl border border-blue-500/40 bg-[#0B1A33] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-emerald-400" /> GENVAR GAME MARKETPLACE
                </h2>
                <p className="text-xs text-slate-400">
                  Game Premium, Template Siap Edit, Pack Karakter, Peta, dan Sound Pack. Gunakan voucher <code className="text-emerald-300 font-bold">GENVAR20</code> untuk diskon 20%.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={marketFilter}
                  onChange={(e) => setMarketFilter(e.target.value)}
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-1.5 text-xs text-white"
                >
                  <option value="ALL">Semua Item</option>
                  <option value="Template">Template Game</option>
                  <option value="Character Pack">Character Pack</option>
                  <option value="Map Pack">Map Pack</option>
                  <option value="Sound Pack">Sound Pack</option>
                  <option value="GAMES">Full Games</option>
                </select>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-1.5 text-xs font-bold text-emerald-300"
                >
                  {Object.keys(fxToIdr).map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Assets & Templates */}
            {marketFilter !== 'GAMES' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {assets
                  .filter((a) => marketFilter === 'ALL' || a.assetType === marketFilter)
                  .map((a) => (
                    <div
                      key={a.id}
                      className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-500/30">
                            {a.assetType}
                          </span>
                          <span className="text-xs font-extrabold text-emerald-400">
                            {formatMoney(a.isFree ? 0 : a.priceIdr)}
                          </span>
                        </div>
                        <h3 className="text-sm font-extrabold text-white mt-2">{a.title}</h3>
                        <p className="text-xs text-slate-400 mt-1">{a.description}</p>
                      </div>
                      <button
                        onClick={() =>
                          addToCart({
                            itemType: 'asset',
                            itemId: a.id,
                            title: a.title,
                            priceIdr: a.isFree ? 0 : a.priceIdr,
                          })
                        }
                        className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        + Tambah ke Keranjang
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {/* Games in Marketplace */}
            {(marketFilter === 'ALL' || marketFilter === 'GAMES') && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white">Katalog Game Marketplace</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {games.slice(0, 12).map((g) => (
                    <div
                      key={g.id}
                      className="rounded-xl border border-slate-800 bg-[#0B1A33] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-white truncate">{g.title}</p>
                        <p className="text-[11px] text-emerald-400 font-bold">
                          {formatMoney(g.isFree ? 0 : g.priceIdr || 0)}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          addToCart({
                            itemType: 'game',
                            itemId: g.id,
                            title: g.title,
                            priceIdr: g.isFree ? 0 : g.priceIdr || 0,
                          })
                        }
                        className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-white shrink-0 cursor-pointer"
                      >
                        Ambil / Beli
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Cart & Orders */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-emerald-500/40 bg-[#0B1A33] p-4 space-y-3 text-xs">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-emerald-400" /> Keranjang ({cart.length})
              </h3>
              {cart.length === 0 ? (
                <p className="text-slate-400">Keranjang masih kosong.</p>
              ) : (
                <div className="space-y-2">
                  {cart.map((c, idx) => (
                    <div key={`${c.itemType}-${c.itemId}`} className="flex items-center justify-between bg-[#061021] p-2 rounded-lg">
                      <span className="text-white truncate pr-2">{c.title}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-emerald-400 font-bold">{formatMoney(c.priceIdr)}</span>
                        <button
                          onClick={() => setCart((p) => p.filter((_, i) => i !== idx))}
                          className="text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <input
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                placeholder="Kode Voucher (coba: GENVAR20)"
                className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
              />
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
              >
                <option>PT GENVAR Pay / Virtual Invoice</option>
                <option>Transfer Bank (BCA / Mandiri / BRI / BNI)</option>
                <option>QRIS / E-Wallet (GoPay / OVO / DANA)</option>
                <option>International Card Simulation</option>
              </select>

              <div className="border-t border-slate-800 pt-2 space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal</span>
                  <span>{formatMoney(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Diskon Voucher</span>
                    <span>-{formatMoney(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-white">
                  <span>Total</span>
                  <span className="text-emerald-400">{formatMoney(total)}</span>
                </div>
              </div>

              <button
                onClick={handleCheckout}
                disabled={busy || cart.length === 0}
                className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 py-2.5 font-extrabold text-white cursor-pointer disabled:opacity-50"
              >
                Checkout & Aktifkan Item
              </button>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2 text-xs">
              <h4 className="font-bold text-white">Riwayat Pesanan ({orders.length})</h4>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {orders.map((o) => (
                  <div key={o.id} className="rounded-xl bg-[#061021] border border-slate-800 p-2.5">
                    <div className="flex justify-between">
                      <strong className="text-white">{o.orderCode}</strong>
                      <span className="text-emerald-400 font-bold">{o.status}</span>
                    </div>
                    <p className="text-slate-400 mt-0.5">
                      Total: Rp {o.totalIdr.toLocaleString('id-ID')} • {o.itemsJson?.length || 1} item
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATOR CENTER */}
      {section === 'creator_center' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveCreatorProfile}
            className="lg:col-span-6 rounded-2xl border border-blue-500/40 bg-[#0B1A33] p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-400" /> GENVAR GAME CREATOR CENTER
              </h2>
              {creatorProfile?.isVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600/20 border border-blue-400 text-blue-300 font-bold text-[10px]">
                  <BadgeCheck className="w-3.5 h-3.5" /> TERVERIFIKASI
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-300 bg-blue-950/50 border border-blue-500/30 rounded-xl p-2.5">
              <strong>Ketentuan Monetisasi Transparan:</strong> Pembagian hasil resmi adalah <strong>85% untuk Kreator</strong> dan <strong>15% biaya platform PT GENVAR WORLD</strong> dari setiap penjualan sah. Tidak ada janji penghasilan otomatis — pendapatan bergantung pada pembelian aktual pengguna.
            </p>
            <div>
              <label className="block text-slate-400 mb-1">Nama Studio / Developer</label>
              <input
                value={studioName}
                onChange={(e) => setStudioName(e.target.value)}
                placeholder="Contoh: Nusantara Interactive Studio"
                className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Bio Studio</label>
              <textarea
                value={studioBio}
                onChange={(e) => setStudioBio(e.target.value)}
                rows={2}
                className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Rekening / E-Wallet Pencairan</label>
              <input
                value={studioBank}
                onChange={(e) => setStudioBank(e.target.value)}
                placeholder="BCA / Mandiri / GoPay a.n. Pemilik"
                className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 font-bold text-white cursor-pointer"
            >
              Simpan Profil Kreator
            </button>
          </form>

          <div className="lg:col-span-6 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-3">
                <p className="text-slate-400">Penjualan Kotor</p>
                <p className="text-sm font-extrabold text-white mt-1">
                  Rp {(creatorRevenue?.grossSalesIdr || 0).toLocaleString('id-ID')}
                </p>
              </div>
              <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-3">
                <p className="text-slate-400">Komisi (15%)</p>
                <p className="text-sm font-extrabold text-amber-400 mt-1">
                  Rp {(creatorRevenue?.platformCommissionIdr || 0).toLocaleString('id-ID')}
                </p>
              </div>
              <div className="rounded-xl bg-[#0B1A33] border border-emerald-500/40 p-3">
                <p className="text-slate-400">Saldo Tersedia</p>
                <p className="text-sm font-extrabold text-emerald-400 mt-1">
                  Rp {(creatorRevenue?.availableBalanceIdr || 0).toLocaleString('id-ID')}
                </p>
              </div>
              <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-3">
                <p className="text-slate-400">Sudah Ditarik</p>
                <p className="text-sm font-extrabold text-blue-400 mt-1">
                  Rp {(creatorRevenue?.withdrawnTotalIdr || 0).toLocaleString('id-ID')}
                </p>
              </div>
            </div>

            <form
              onSubmit={handleRequestPayout}
              className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3 text-xs"
            >
              <h3 className="font-bold text-white flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-emerald-400" /> Ajukan Penarikan Dana (Min. Rp 50.000)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="number"
                  min={50000}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(Number(e.target.value))}
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                />
                <input
                  value={payoutDest}
                  onChange={(e) => setPayoutDest(e.target.value)}
                  placeholder="Rekening / E-Wallet Tujuan"
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 font-bold text-white cursor-pointer"
              >
                Ajukan Penarikan
              </button>
              {payouts.length > 0 && (
                <div className="pt-2 space-y-1.5 max-h-36 overflow-y-auto">
                  {payouts.map((p) => (
                    <div key={p.id} className="flex justify-between rounded-lg bg-[#061021] px-3 py-2">
                      <span className="text-white">Rp {p.amountIdr.toLocaleString('id-ID')} → {p.destinationInfo}</span>
                      <span className="text-emerald-400 font-bold">{p.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* GAMER COMMUNITY & REAL-TIME MULTIPLAYER */}
      {section === 'community' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <form
              onSubmit={handleCreateRoom}
              className="rounded-2xl border border-blue-500/40 bg-[#0B1A33] p-4 space-y-3 text-xs"
            >
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" /> ROOM MULTIPLAYER REAL-TIME (WEBSOCKET)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={newRoomTitle}
                  onChange={(e) => setNewRoomTitle(e.target.value)}
                  placeholder="Nama Room (misal: Mabar Balap Jakarta)"
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                />
                <select
                  value={newRoomGameSlug}
                  onChange={(e) => setNewRoomGameSlug(e.target.value)}
                  className="rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                >
                  {games.slice(0, 15).map((g) => (
                    <option key={g.slug} value={g.slug}>
                      {g.title}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 font-bold text-white cursor-pointer"
                >
                  + Buat Room
                </button>
              </div>
              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newRoomPrivate}
                  onChange={(e) => setNewRoomPrivate(e.target.checked)}
                />
                Room Privat (khusus undangan kode room)
              </label>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {rooms.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-800 bg-[#0B1A33] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <strong className="text-white">{r.title}</strong>
                    <span className="px-2 py-0.5 rounded bg-blue-950 text-blue-300 font-mono text-[10px]">
                      {r.roomCode}
                    </span>
                  </div>
                  <p className="text-slate-400">
                    {r.gameTitle} • Host: {r.hostGamerTag} • {r.playersJson.length}/{r.maxPlayers} Pemain
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleJoinRoom(r.roomCode)}
                      className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 py-1.5 font-bold text-white cursor-pointer"
                    >
                      Gabung Room
                    </button>
                    {(() => {
                      const matched = games.find((x) => x.slug === r.gameSlug);
                      return matched ? (
                        <button
                          onClick={() => onPlayGame(matched)}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 font-bold text-white cursor-pointer"
                        >
                          Mainkan
                        </button>
                      ) : null;
                    })()}
                  </div>
                </div>
              ))}
            </div>

            {achievements.length > 0 && (
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2 text-xs">
                <h3 className="font-bold text-white">Pencapaian / Badges Anda ({achievements.length})</h3>
                <div className="flex flex-wrap gap-2">
                  {achievements.map((a) => (
                    <span
                      key={a.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 font-bold"
                    >
                      <Star className="w-3.5 h-3.5 text-amber-400" /> {a.title} (+{a.points} pts)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Global Live Chat */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-col h-[460px] text-xs">
            <h3 className="font-bold text-white flex items-center gap-2 pb-2 border-b border-slate-800">
              <MessageSquare className="w-4 h-4 text-emerald-400" /> Chat Komunitas Gamer Global
            </h3>
            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {liveChat.map((c) => (
                <div key={c.id} className="rounded-xl bg-[#061021] border border-slate-800 p-2.5">
                  <strong className="text-emerald-400">{c.senderTag}</strong>
                  <p className="text-slate-200 mt-0.5">{c.message}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendChat} className="flex gap-2 pt-2 border-t border-slate-800">
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Tulis pesan ke gamer lain..."
                className="flex-1 rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
              />
              <button
                type="submit"
                className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-white cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TOURNAMENT & LEADERBOARD */}
      {section === 'tournament' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" /> TURNAMEN RESMI GENVAR GAME WORLD
            </h2>
            {tournaments.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <h3 className="text-sm font-extrabold text-white">{t.title}</h3>
                  <p className="text-slate-400 mt-0.5">
                    Game: {t.gameTitle} • Hadiah: <strong className="text-emerald-300">{t.prizeInfo}</strong>
                  </p>
                  <p className="text-slate-400 mt-0.5">
                    Peserta: {t.participantsJson.length} / {t.maxSlots} • Status: {t.status}
                  </p>
                </div>
                <button
                  onClick={() => handleJoinTournament(t.id)}
                  disabled={busy}
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 px-4 py-2 font-extrabold text-white cursor-pointer"
                >
                  Daftar Turnamen
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400" /> Papan Peringkat Global (Top Gamers)
            </h3>
            <div className="space-y-2">
              {leaderboard.map((u, idx) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-xl bg-[#061021] border border-slate-800 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-blue-950 text-blue-300 font-bold flex items-center justify-center">
                      #{idx + 1}
                    </span>
                    <span className="font-bold text-white">{u.gamerTag}</span>
                  </div>
                  <span className="font-extrabold text-emerald-400">{u.rankPoints} pts</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* GAME ADMIN CONSOLE */}
      {section === 'admin' && (
        <div className="space-y-5 text-xs">
          {!isAdmin ? (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-950/50 p-6 text-center space-y-2">
              <ShieldAlert className="w-8 h-8 text-rose-400 mx-auto" />
              <h3 className="text-base font-extrabold text-white">Akses Terbatas — Khusus Administrator</h3>
              <p className="text-slate-300">
                GENVAR GAME ADMIN dilindungi RBAC server-side untuk moderasi game, pencairan dana, kategori, dan audit log.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-4">
                  <p className="text-slate-400">Total Game Katalog</p>
                  <p className="text-xl font-extrabold text-white mt-1">{games.length}</p>
                </div>
                <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-4">
                  <p className="text-slate-400">Publikasi Pending / Total</p>
                  <p className="text-xl font-extrabold text-emerald-400 mt-1">
                    {(adminData?.publications || []).filter((p) => p.status === 'UNDER REVIEW').length} /{' '}
                    {(adminData?.publications || []).length}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-4">
                  <p className="text-slate-400">Laporan Masuk</p>
                  <p className="text-xl font-extrabold text-amber-400 mt-1">
                    {(adminData?.reports || []).length}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B1A33] border border-slate-800 p-4">
                  <p className="text-slate-400">Audit Log Moderasi</p>
                  <p className="text-xl font-extrabold text-blue-400 mt-1">
                    {(adminData?.moderationLogs || []).length}
                  </p>
                </div>
              </div>

              {/* Publications Queue */}
              <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-white">Moderasi Publikasi Game Kreator</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {(adminData?.publications || []).map((pub) => (
                    <div
                      key={pub.id}
                      className="rounded-xl bg-[#061021] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <strong className="text-white">/games/{pub.permanentSlug}</strong>
                        <p className="text-slate-400">Status: {pub.status} • {pub.reviewNotes}</p>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleAdminPubStatus(pub.id, 'PUBLISHED')}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleAdminPubStatus(pub.id, 'REJECTED')}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => handleAdminPubStatus(pub.id, 'SUSPENDED')}
                          className="rounded-lg bg-amber-600 px-2.5 py-1 font-bold text-white cursor-pointer"
                        >
                          Suspend
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Category Manager + Audit Logs */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <form
                  onSubmit={handleAdminCreateCategory}
                  className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3"
                >
                  <h4 className="font-bold text-white flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-emerald-400" /> Tambah Kategori Game Baru
                  </h4>
                  <input
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Nama Kategori (misal: AA. CYBER ESPORTS)"
                    className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                  />
                  <input
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="Deskripsi singkat kategori"
                    className="w-full rounded-xl bg-[#061021] border border-slate-700 px-3 py-2 text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 font-bold text-white cursor-pointer"
                  >
                    Simpan Kategori Baru ({categories.length} total)
                  </button>
                </form>

                <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2">
                  <h4 className="font-bold text-white">Log Audit Moderasi</h4>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {(adminData?.moderationLogs || []).map((log) => (
                      <div key={log.id} className="rounded-lg bg-[#061021] px-3 py-2 flex justify-between gap-2">
                        <span className="text-emerald-300 font-bold">{log.actionType}</span>
                        <span className="text-slate-300 truncate">{log.notes}</span>
                        <span className="text-slate-500 shrink-0">{log.adminEmail}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
