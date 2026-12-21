import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  FilePlus2,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  Settings,
  Users,
  ClipboardCheck,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { OrgLogo } from './OrgLogo';
import { api } from '../api/client';
import type { DashboardStats } from '../types';

export const Layout: React.FC = () => {
  const { user, org, logout } = useApp();
  const location = useLocation();
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    if (!user) return;
    api.getStats().then(setStats).catch(() => {});
  }, [user, location.pathname]);

  const isAdmin = user?.role === 'Admin';
  const adminPendingCount = (stats?.pendingUsers ?? 0) + (stats?.pendingProfileRequests ?? 0);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-brand text-white shadow-xs'
        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FA]">
      {/* Keyboard accessibility skip link */}
      <a href="#main-content" className="skip-link">
        Перейти к основному содержимому
      </a>

      {/* Corporate Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200/90 shadow-2xs">
        <div className="h-full px-5 lg:px-7 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 min-w-0 group">
            <OrgLogo size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-950 text-base tracking-tight truncate">
                  «В один клик»
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-brand-soft text-brand border border-sky-200">
                  {org.shortName}
                </span>
              </div>
              <p className="text-xs text-slate-600 truncate hidden md:block">
                {org.fullName}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/cabinet"
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-brand-soft text-brand flex items-center justify-center font-bold text-xs">
                {isAdmin ? <ShieldCheck className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
              </div>
              <div className="text-left leading-tight hidden sm:block">
                <div className="text-sm font-semibold text-slate-900 max-w-[200px] truncate">
                  {user?.fullName}
                </div>
                <div className="text-xs text-slate-600">
                  {isAdmin ? 'Администратор ИТ' : user?.category || 'Пользователь'} · {user?.department}
                </div>
              </div>
            </Link>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:text-red-700 hover:bg-red-50 border border-slate-200 hover:border-red-200 transition-colors cursor-pointer"
              title="Выйти из системы"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden xl:inline">Выйти</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace: Sidebar + Content */}
      <div className="flex-1 flex min-h-[calc(100vh-4rem)]">
        <aside
          aria-label="Основная навигация"
          className="w-60 xl:w-64 shrink-0 bg-white border-r border-slate-200/90 px-3.5 py-5 flex flex-col justify-between"
        >
          <nav className="space-y-6">
            <div>
              <div className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Заявитель
              </div>
              <div className="space-y-1">
                <NavLink to="/" end className={navClass}>
                  <span className="flex items-center gap-3">
                    <LayoutDashboard className="w-4 h-4 shrink-0" />
                    Главная
                  </span>
                </NavLink>
                <NavLink to="/new" className={navClass}>
                  <span className="flex items-center gap-3">
                    <FilePlus2 className="w-4 h-4 shrink-0" />
                    Оформить заявление
                  </span>
                </NavLink>
                <NavLink to="/cabinet" className={navClass}>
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
                  <NavLink to="/admin/templates" className={navClass}>
                    <span className="flex items-center gap-3">
                      <Layers className="w-4 h-4 shrink-0" />
                      Конструктор форм
                    </span>
                  </NavLink>
                  <NavLink to="/admin/statements" className={navClass}>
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
                  <NavLink to="/admin/users" className={navClass}>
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
                  <NavLink to="/admin/settings" className={navClass}>
                    <span className="flex items-center gap-3">
                      <Settings className="w-4 h-4 shrink-0" />
                      Настройки {org.shortName}
                    </span>
                  </NavLink>
                </div>
              </div>
            )}
          </nav>

          {/* Compact Corporate Footer inside Sidebar */}
          <div className="mt-8 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 space-y-1">
            <div className="font-bold text-slate-800">Отдел АСУП {org.shortName}</div>
            <div>Тел.: {org.phone}</div>
            <div className="truncate">{org.email}</div>
            <div className="pt-1 text-[11px] text-slate-500">
              Поддержка клавиатуры: Tab / Shift+Tab
            </div>
          </div>
        </aside>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-w-0 p-5 lg:p-7 max-w-[1620px] mx-auto w-full outline-none"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};
