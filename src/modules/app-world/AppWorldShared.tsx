import React, { useState } from 'react';
import type { GenvarAppItem } from '../../types/ecosystem.ts';

export const CURRENCY_RATES: Record<string, { symbol: string; multiplier: number; label: string }> = {
  IDR: { symbol: 'Rp', multiplier: 15800, label: 'Rupiah Indonesia (IDR)' },
  USD: { symbol: '$', multiplier: 1, label: 'US Dollar (USD)' },
  SGD: { symbol: 'S$', multiplier: 1.34, label: 'Singapore Dollar (SGD)' },
  JPY: { symbol: '¥', multiplier: 152, label: 'Japanese Yen (JPY)' },
  EUR: { symbol: '€', multiplier: 0.92, label: 'Euro (EUR)' },
};

export function formatAppPrice(app: GenvarAppItem, currency: string): string {
  if (app.pricingType === 'free' || app.priceUsd <= 0) {
    return app.priceLabel || 'Gratis';
  }
  const cfg = CURRENCY_RATES[currency] || CURRENCY_RATES.IDR;
  const converted = app.priceUsd * cfg.multiplier;
  const formatted =
    currency === 'IDR' || currency === 'JPY'
      ? `${cfg.symbol} ${Math.round(converted).toLocaleString('id-ID')}`
      : `${cfg.symbol}${converted.toFixed(2)}`;
  return app.pricingType === 'freemium' ? `Gratis (Pro ${formatted})` : formatted;
}

export function isAppAvailableInCountry(app: GenvarAppItem, countryCode: string): boolean {
  if (!countryCode || countryCode === 'GLOBAL') return true;
  const countries = app.countriesJson || [];
  return countries.includes('GLOBAL') || countries.includes(countryCode);
}

export const AppIconTile: React.FC<{
  app: Pick<GenvarAppItem, 'name' | 'iconUrl' | 'iconBgColor' | 'iconInitials' | 'isGenvarOfficial'>;
  size?: 'sm' | 'md' | 'lg';
}> = ({ app, size = 'md' }) => {
  const [imgError, setImgError] = useState(false);

  const boxClass =
    size === 'lg'
      ? 'w-16 h-16 rounded-2xl text-xl'
      : size === 'sm'
      ? 'w-10 h-10 rounded-xl text-xs'
      : 'w-12 h-12 rounded-xl text-sm';

  if (app.iconUrl && !imgError) {
    return (
      <img
        src={app.iconUrl}
        alt={`Ikon resmi ${app.name}`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${boxClass} object-cover shrink-0 border border-slate-700/80 bg-slate-900`}
      />
    );
  }

  return (
    <div
      style={{ backgroundColor: app.iconBgColor || '#1D4ED8' }}
      className={`${boxClass} shrink-0 flex items-center justify-center font-extrabold tracking-tight text-white border border-white/15 shadow-sm select-none`}
      aria-label={`Ikon ${app.name}`}
    >
      {app.iconInitials || app.name.slice(0, 2).toUpperCase()}
    </div>
  );
};
