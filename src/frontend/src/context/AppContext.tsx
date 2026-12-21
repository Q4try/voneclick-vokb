import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../api/client';
import type { PublicOrgSettings, UserDto } from '../types';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  user: UserDto | null;
  authLoading: boolean;
  org: PublicOrgSettings;
  refreshOrg: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setSession: (token: string, user: UserDto, remember?: boolean) => void;
  logout: () => void;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_ORG: PublicOrgSettings = {
  shortName: 'УЗ «ВОКБ»',
  fullName: 'Учреждение здравоохранения «Витебская областная клиническая больница»',
  fullNameBe: 'Установа аховы здароўя «Віцебская абласная клінічная бальніца»',
  ministryRu: 'МИНИСТЕРСТВО ЗДРАВООХРАНЕНИЯ РЕСПУБЛИКИ БЕЛАРУСЬ',
  ministryBe: 'МІНІСТЭРСТВА АХОВЫ ЗДАРОЎЯ РЭСПУБЛІКІ БЕЛАРУСЬ',
  city: 'г. Витебск',
  cityBe: 'г. Віцебск',
  address: 'ул. Воинов-Интернационалистов, 37, 210037, г. Витебск',
  addressBe: 'вул. Воінаў-Інтэрнацыяналістаў, 37, 210037, г. Віцебск',
  phone: '+375 (212) 61-62-01',
  email: 'info@vokb.by',
  website: 'https://vokb.by',
  unp: '300002854',
  headTitle: 'Главному врачу\nУЗ «Витебская областная клиническая больница»',
  headName: 'Матусевичу Е.А.',
  headSignatureName: 'Е.А.Матусевич',
  primaryColor: '#0B4F8A',
  accentColor: '#0F766E',
  logoUrl: null,
  registrationMode: 'Open',
  documentFooterNote: 'Документ сформирован в системе «В один клик» УЗ «ВОКБ» (СТБ 6.38-2016)',
};

const AppContext = createContext<AppContextValue | null>(null);

function darkenHex(hex: string, factor = 0.8): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#083B68';
  const r = Math.max(0, Math.floor(parseInt(clean.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.floor(parseInt(clean.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.floor(parseInt(clean.slice(4, 6), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function applyThemeVars(org: PublicOrgSettings) {
  const root = document.documentElement;
  const primary = org.primaryColor || '#0B4F8A';
  const accent = org.accentColor || '#0F766E';
  root.style.setProperty('--brand-primary', primary);
  root.style.setProperty('--brand-primary-dark', darkenHex(primary, 0.78));
  root.style.setProperty('--brand-accent', accent);
  document.title = `В один клик — ${org.shortName}`;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserDto | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [org, setOrg] = useState<PublicOrgSettings>(DEFAULT_ORG);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshOrg = useCallback(async () => {
    try {
      const data = await api.getPublicSettings();
      setOrg(data);
      applyThemeVars(data);
    } catch {
      applyThemeVars(DEFAULT_ORG);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const me = await api.me();
      setUser(me);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshOrg();
    void refreshUser();
  }, [refreshOrg, refreshUser]);

  const setSession = useCallback((token: string, u: UserDto, remember = false) => {
    setStoredToken(token, remember);
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    showToast('Вы вышли из системы', 'info');
  }, [showToast]);

  return (
    <AppContext.Provider value={{ user, authLoading, org, refreshOrg, refreshUser, setSession, logout, showToast }}>
      {children}
      {/* Accessible live region for toast notifications */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-md pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
              t.type === 'success'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : t.type === 'error'
                ? 'bg-red-50 border-red-300 text-red-950'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />}
            {t.type === 'error' && <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />}
            {t.type === 'info' && <Info className="w-5 h-5 text-brand shrink-0 mt-0.5" />}
            <span className="flex-1 leading-snug">{t.text}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label="Закрыть уведомление"
              className="text-slate-500 hover:text-slate-800 p-0.5 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
