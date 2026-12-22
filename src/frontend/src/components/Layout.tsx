import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  FilePlus2,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Settings,
  Users,
  ClipboardCheck,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { OrgLogo } from './OrgLogo';
import { api } from '../api/client';
import type { DashboardStats } from '../types';

export const Layout: React.FC = () => {
  const { user, org, logout } = useApp();
  const location = useLocation();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    api.getStats().then(setStats).catch(() => {});
  }, [user, location.pathname]);

  // Auto-close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const isAdmin = user?.role === 'Admin';
  const adminPendingCount = (stats?.pendingUsers ?? 0) + (stats?.pendingProfileRequests ?? 0);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-brand text-white shadow-xs'
        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
    }`;

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-6">
      <div>
        <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Заявитель
        </div>
        <div className="space-y-1">
          <NavLink to="/" end className={navClass} onClick={onNavigate}>
            <span className="flex items-center gap-3">
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              Главная
            </span>
          </NavLink>
          <NavLink to="/new" className={navClass} onClick={onNavigate}>
            <span className="flex items-center gap-3">
              <FilePlus2 className="w-4 h-4 shrink-0" />
              Оформить заявление
            </span>
          </NavLink>
          <NavLink to="/cabinet" className={navClass} onClick={onNavigate}>
            <span className="flex items-center gap-3">
              <History className="w-4 h-4 shrink-0" />
              Личный кабинет
            </span>
            {stats && stats.myStatements > 0 && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-800 font-bold">
                {stats.myStatements}
              </span>
            )}
          </NavLink>
        </div>
      </div>

      {isAdmin && (
        <div>
          <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Администрирование
          </div>
          <div className="space-y-1">
            <NavLink to="/admin/templates" className={navClass} onClick={onNavigate}>
              <span className="flex items-center gap-3">
                <Layers className="w-4 h-4 shrink-0" />
                Конструктор форм
              </span>
            </NavLink>
            <NavLink to="/admin/statements" className={navClass} onClick={onNavigate}>
              <span className="flex items-center gap-3">
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                Реестр заявлений
              </span>
              {stats && stats.submittedStatements > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 font-bold">
                  {stats.submittedStatements}
                </span>
              )}
            </NavLink>
            <NavLink to="/admin/users" className={navClass} onClick={onNavigate}>
              <span className="flex items-center gap-3">
                <Users className="w-4 h-4 shrink-0" />
                Пользователи
              </span>
              {adminPendingCount > 0 && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 font-bold">
                  {adminPendingCount}
                </span>
              )}
            </NavLink>
            <NavLink to="/admin/settings" className={navClass} onClick={onNavigate}>
              <span className="flex items-center gap-3">
                <Settings className="w-4 h-4 shrink-0" />
                Настройки {org.shortName}
              </span>
            </NavLink>
          </div>
        </div>
      )}
    </nav>
  );

  const renderSidebarFooter = () => (
    <div className="mt-8 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 space-y-1">
      <div className="font-bold text-slate-800">Отдел АСУП {org.shortName}</div>
      <div>Тел.: {org.phone}</div>
      <div className="truncate">{org.email}</div>
      <div className="pt-1 text-[11px] text-slate-500">
        Поддержка клавиатуры: Tab / Shift+Tab
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FA] overflow-x-clip">
      {/* Keyboard accessibility skip link */}
      <a href="#main-content" className="skip-link">
        Перейти к основному содержимому
      </a>

      {/* Corporate Top Bar */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white border-b border-slate-200/90 shadow-2xs">
        <div className="h-full px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Открыть меню навигации"
              aria-expanded={mobileMenuOpen}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/" className="flex items-center gap-2.5 sm:gap-3 min-w-0 group">
              <OrgLogo size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-950 text-sm sm:text-base tracking-tight truncate">
                    «В один клик»
                  </span>
                  <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-brand-soft text-brand border border-sky-200 shrink-0">
                    {org.shortName}
                  </span>
                </div>
                <p className="text-xs text-slate-600 truncate hidden md:block">
                  {org.fullName}
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to="/cabinet"
              className="flex items-center gap-2 sm:gap-2.5 px-2 sm:px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
              title="Личный кабинет"
            >
              <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center font-bold text-xs shrink-0">
                {isAdmin ? <ShieldCheck className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
              </div>
              <div className="text-left leading-tight hidden sm:block">
                <div className="text-sm font-semibold text-slate-900 max-w-[200px] truncate">
                  {user?.fullName}
                </div>
                <div className="text-xs text-slate-600 max-w-[220px] truncate">
                  {isAdmin ? 'Администратор ИТ' : user?.category || 'Пользователь'} · {user?.department}
                </div>
              </div>
            </Link>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-red-700 hover:bg-red-50 border border-slate-200 hover:border-red-200 transition-colors cursor-pointer"
              title="Выйти из системы"
              aria-label="Выйти из системы"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden xl:inline">Выйти</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Мобильное меню навигации"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col justify-between p-4 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-200">
                <div className="flex items-center gap-2.5 min-w-0">
                  <OrgLogo size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-950 truncate">«В один клик»</div>
                    <div className="text-[11px] font-semibold text-slate-500 truncate">{org.shortName}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Закрыть меню"
                  className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {user && (
                <div className="mb-5 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-xs font-bold text-slate-900 truncate">{user.fullName}</div>
                  <div className="text-[11px] text-slate-600 truncate mt-0.5">
                    {user.position} · {user.department}
                  </div>
                </div>
              )}

              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>

            {renderSidebarFooter()}
          </aside>
        </div>
      )}

      {/* Main Workspace: Desktop Sidebar + Full-Width Mobile Content */}
      <div className="flex-1 flex min-h-[calc(100vh-3.5rem)] sm:min-h-[calc(100vh-4rem)] w-full">
        <aside
          aria-label="Основная навигация"
          className="hidden lg:flex w-60 xl:w-64 shrink-0 bg-white border-r border-slate-200/90 px-3.5 py-5 flex-col justify-between"
        >
          {renderNavLinks()}
          {renderSidebarFooter()}
        </aside>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-w-0 p-3.5 sm:p-5 lg:p-7 max-w-[1620px] mx-auto w-full outline-none overflow-x-clip"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};
