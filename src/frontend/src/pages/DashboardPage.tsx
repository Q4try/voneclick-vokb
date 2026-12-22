import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardList,
  Download,
  Eye,
  FileBadge,
  FileText,
  HeartHandshake,
  Mail,
  Palmtree,
  Search,
  Sparkles,
  Users,
  Layers,
  Clock,
} from 'lucide-react';
import { api, triggerBlobDownload } from '../api/client';
import { useApp } from '../context/AppContext';
import type { DashboardStats, FormTemplateDto, StatementDto } from '../types';
import { formatDateTimeRu, STATEMENT_STATUS_META } from '../utils/validation';
import { PdfPreviewModal } from '../components/PdfPreviewModal';

export function TemplateIcon({ name, className = 'w-5 h-5' }: { name: string; className?: string }) {
  switch (name) {
    case 'Palmtree':
      return <Palmtree className={className} />;
    case 'FileBadge':
      return <FileBadge className={className} />;
    case 'HeartHandshake':
      return <HeartHandshake className={className} />;
    case 'Mail':
      return <Mail className={className} />;
    case 'ClipboardList':
      return <ClipboardList className={className} />;
    default:
      return <FileText className={className} />;
  }
}

export const DashboardPage: React.FC = () => {
  const { user, org, showToast } = useApp();
  const navigate = useNavigate();

  const [templates, setTemplates] = useState<FormTemplateDto[]>([]);
  const [recentStatements, setRecentStatements] = useState<StatementDto[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Все');
  const [previewStmt, setPreviewStmt] = useState<StatementDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getTemplates(false), api.getMyStatements(), api.getStats()])
      .then(([tpls, stmts, st]) => {
        setTemplates(tpls);
        setRecentStatements(stmts.slice(0, 5));
        setStats(st);
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Ошибка загрузки данных', 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Все']);
    templates.forEach((t) => set.add(t.category));
    return Array.from(set);
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      const catOk = selectedCategory === 'Все' || t.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const qOk =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [templates, selectedCategory, search]);

  const handleQuickDocx = async (s: StatementDto) => {
    try {
      const blob = await api.fetchStatementDocxBlob(s.id);
      triggerBlobDownload(blob, `${s.registrationNumber}.docx`);
      showToast(`Файл ${s.registrationNumber}.docx скачан`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка скачивания DOCX', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Corporate Welcome Banner */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 lg:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-brand bg-brand-soft px-2.5 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Единая система заявлений {org.shortName}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight break-words leading-snug">
            Здравствуйте, {user?.fullName}!
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Выберите нужную форму документа — ваши реквизиты ({user?.position}, {user?.department}) подставятся автоматически.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 w-full lg:w-auto shrink-0">
          <div className="px-3.5 sm:px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/90">
            <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-brand shrink-0" />
              <span>Доступно форм</span>
            </div>
            <div className="text-2xl font-extrabold text-slate-950 mt-0.5">
              {stats?.activeTemplates ?? templates.length}
            </div>
          </div>
          <div className="px-3.5 sm:px-4 py-3 rounded-xl bg-slate-50 border border-slate-200/90">
            <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Мои заявления</span>
            </div>
            <div className="text-2xl font-extrabold text-slate-950 mt-0.5">
              {stats?.myStatements ?? recentStatements.length}
            </div>
          </div>
          {user?.role === 'Admin' && (
            <Link
              to="/admin/users"
              className="col-span-2 sm:col-span-1 px-3.5 sm:px-4 py-3 rounded-xl bg-amber-50 hover:bg-amber-100/70 border border-amber-200 transition-colors"
            >
              <div className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Заявки в ИТ</span>
              </div>
              <div className="text-2xl font-extrabold text-amber-950 mt-0.5">
                {(stats?.pendingUsers ?? 0) + (stats?.pendingProfileRequests ?? 0)}
              </div>
            </Link>
          )}
        </div>
      </section>

      {/* Template Catalog — One-Click Start */}
      <section aria-labelledby="catalog-heading" className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 id="catalog-heading" className="text-lg font-bold text-slate-950">
              Оформить заявление «в один клик»
            </h2>
            <p className="text-xs text-slate-600">
              Все бланки соответствуют утверждённым стандартам учреждения
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <div className="relative w-full sm:w-auto">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск по названию..."
                aria-label="Поиск шаблонов заявлений"
                className="pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 w-full sm:w-56"
              />
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Фильтр по категориям">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-brand text-white'
                      : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600 text-sm">
            По вашему запросу шаблонов не найдено.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredTemplates.map((tpl) => (
              <article
                key={tpl.id}
                className="bg-white rounded-2xl border border-slate-200/90 hover:border-brand/50 hover:shadow-md transition-all p-5 flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0 group-hover:bg-brand group-hover:text-white transition-colors">
                      <TemplateIcon name={tpl.icon} className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {tpl.category}
                      </span>
                      {tpl.useLetterhead && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                          Бланк
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-slate-950 mb-1.5 leading-snug">
                    {tpl.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {tpl.description}
                  </p>
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 truncate">
                    {tpl.okudCode ? `ОКУД ${tpl.okudCode}` : `Префикс: ${tpl.numberPrefix}`} · СТБ 6.38
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/new/${tpl.id}`)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold btn-brand cursor-pointer shrink-0"
                  >
                    Заполнить
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Recent Statements Widget */}
      <section aria-labelledby="recent-heading" className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="recent-heading" className="text-base font-bold text-slate-950">
            Последние оформленные заявления
          </h2>
          <Link to="/cabinet" className="text-xs font-bold text-brand hover:underline">
            Вся история →
          </Link>
        </div>

        {recentStatements.length === 0 ? (
          <div className="p-6 text-sm text-slate-600 text-center">
            Вы ещё не создали ни одного заявления. Выберите любой шаблон выше, чтобы начать.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                  <th className="py-3 px-4">Рег. номер</th>
                  <th className="py-3 px-4">Тип документа</th>
                  <th className="py-3 px-4">Дата создания</th>
                  <th className="py-3 px-4">Статус</th>
                  <th className="py-3 px-4 text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentStatements.map((s) => {
                  const st = STATEMENT_STATUS_META[s.status] ?? STATEMENT_STATUS_META.Submitted;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-xs text-slate-900 whitespace-nowrap">
                        {s.registrationNumber}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 min-w-[160px]">{s.templateTitle}</td>
                      <td className="py-3 px-4 text-slate-600 text-xs whitespace-nowrap">{formatDateTimeRu(s.createdAt)}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${st.className}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewStmt(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-brand-soft text-brand hover:bg-sky-100 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            PDF/A
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickDocx(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-800 hover:bg-slate-200 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            DOCX
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <PdfPreviewModal statement={previewStmt} onClose={() => setPreviewStmt(null)} />
    </div>
  );
};
