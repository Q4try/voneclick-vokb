import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  KeyRound,
  Lock,
  Search,
  User as UserIcon,
  Clock,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { api, triggerBlobDownload } from '../api/client';
import { useApp } from '../context/AppContext';
import type { FormTemplateDto, ProfileChangeRequestDto, StatementDto } from '../types';
import { formatDateTimeRu, STATEMENT_STATUS_META } from '../utils/validation';
import { PdfPreviewModal } from '../components/PdfPreviewModal';
import { ProfileRequestModal } from '../components/ProfileRequestModal';

export const CabinetPage: React.FC = () => {
  const { user, showToast } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'history' | 'requests'>('history');
  const [statements, setStatements] = useState<StatementDto[]>([]);
  const [templates, setTemplates] = useState<FormTemplateDto[]>([]);
  const [requests, setRequests] = useState<ProfileChangeRequestDto[]>([]);

  const [search, setSearch] = useState('');
  const [templateFilter, setTemplateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [previewStmt, setPreviewStmt] = useState<StatementDto | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Change password modal
  const [pwOpen, setPwOpen] = useState(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const loadStatements = useCallback(() => {
    api
      .getMyStatements({
        search: search || undefined,
        templateId: templateFilter || undefined,
        status: statusFilter || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      })
      .then(setStatements)
      .catch(() => {});
  }, [search, templateFilter, statusFilter, dateFrom, dateTo]);

  const loadRequests = useCallback(() => {
    api.getMyProfileRequests().then(setRequests).catch(() => {});
  }, []);

  useEffect(() => {
    api.getTemplates(false).then(setTemplates).catch(() => {});
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    loadStatements();
  }, [loadStatements]);

  const handleDownloadPdfA = async (s: StatementDto) => {
    try {
      const blob = await api.fetchStatementPdfBlob(s.id, true);
      triggerBlobDownload(blob, `${s.registrationNumber}_PDFA.pdf`);
      showToast(`Скачан архивный файл ${s.registrationNumber}_PDFA.pdf`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка скачивания PDF/A', 'error');
    }
  };

  const handleDownloadDocx = async (s: StatementDto) => {
    try {
      const blob = await api.fetchStatementDocxBlob(s.id);
      triggerBlobDownload(blob, `${s.registrationNumber}.docx`);
      showToast(`Скачан документ ${s.registrationNumber}.docx`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка скачивания DOCX', 'error');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSaving(true);
    try {
      await api.changePassword(curPw, newPw);
      showToast('Пароль успешно изменён', 'success');
      setCurPw('');
      setNewPw('');
      setPwOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка смены пароля', 'error');
    } finally {
      setPwSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Profile Header Card */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 lg:p-6 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-brand text-white flex items-center justify-center shrink-0">
              <UserIcon className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-extrabold text-slate-950">{user.fullName}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-brand-soft text-brand">
                  {user.role === 'Admin' ? 'Администратор' : user.category}
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">
                {user.position} · {user.department}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold btn-brand cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              Запросить изменение профиля
            </button>
            <button
              type="button"
              onClick={() => setPwOpen((v) => !v)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              Сменить пароль
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
          {[
            { label: 'Логин', value: user.username },
            { label: 'Табельный / студ. №', value: user.employeeNumber || '—' },
            { label: 'Телефон', value: user.phone },
            { label: 'E-mail', value: user.email },
          ].map((x) => (
            <div key={x.label} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <Lock className="w-3 h-3" /> {x.label}
              </div>
              <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">{x.value}</div>
            </div>
          ))}
        </div>

        {pwOpen && (
          <form onSubmit={handlePasswordChange} className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-auto">
              <label htmlFor="cur-pw" className="block text-xs font-bold text-slate-700 mb-1">
                Текущий пароль
              </label>
              <input
                id="cur-pw"
                type="password"
                required
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="w-full sm:w-auto">
              <label htmlFor="new-pw" className="block text-xs font-bold text-slate-700 mb-1">
                Новый пароль (мин. 6 симв.)
              </label>
              <input
                id="new-pw"
                type="password"
                required
                minLength={6}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="w-full sm:w-auto px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={pwSaving}
              className="px-4 py-2 rounded-xl text-sm font-bold btn-brand cursor-pointer"
            >
              {pwSaving ? 'Сохранение...' : 'Обновить пароль'}
            </button>
          </form>
        )}
      </section>

      {/* Tabs: History vs Profile Change Requests */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="px-3.5 sm:px-5 pt-3 sm:pt-4 border-b border-slate-200 flex items-center justify-between flex-wrap gap-3 overflow-x-auto">
          <div className="flex gap-2 whitespace-nowrap" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'history'}
              onClick={() => setTab('history')}
              className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
                tab === 'history'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              История заявлений ({statements.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'requests'}
              onClick={() => setTab('requests')}
              className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
                tab === 'requests'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Запросы на изменение профиля ({requests.length})
            </button>
          </div>
        </div>

        {tab === 'history' ? (
          <div>
            {/* Filters */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Номер или название..."
                  aria-label="Поиск по заявлениям"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
              <select
                value={templateFilter}
                onChange={(e) => setTemplateFilter(e.target.value)}
                aria-label="Фильтр по типу заявления"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">Все типы заявлений</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Фильтр по статусу"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">Все статусы</option>
                <option value="Submitted">Отправлено</option>
                <option value="InReview">На рассмотрении</option>
                <option value="Approved">Одобрено</option>
                <option value="Rejected">Отклонено</option>
              </select>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Дата с"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="Дата по"
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>

            {statements.length === 0 ? (
              <div className="p-10 text-center text-slate-600 text-sm">
                Заявления по заданным фильтрам не найдены.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                      <th className="py-3 px-4">Рег. номер</th>
                      <th className="py-3 px-4">Тип документа</th>
                      <th className="py-3 px-4">Дата создания</th>
                      <th className="py-3 px-4">Статус и комментарий</th>
                      <th className="py-3 px-4 text-right">Документы</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {statements.map((s) => {
                      const st = STATEMENT_STATUS_META[s.status] ?? STATEMENT_STATUS_META.Submitted;
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/80">
                          <td className="py-3.5 px-4 font-mono font-bold text-xs text-slate-900">
                            {s.registrationNumber}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-900">{s.templateTitle}</td>
                          <td className="py-3.5 px-4 text-xs text-slate-600">{formatDateTimeRu(s.createdAt)}</td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${st.className}`}>
                              {st.label}
                            </span>
                            {s.adminComment && (
                              <div className="text-xs text-slate-600 mt-1 max-w-xs">{s.adminComment}</div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                              <button
                                type="button"
                                onClick={() => setPreviewStmt(s)}
                                title="Просмотр PDF и печать"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-brand-soft text-brand hover:bg-sky-100 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Просмотр
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadPdfA(s)}
                                title="Скачать архивный PDF/A"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                PDF/A
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadDocx(s)}
                                title="Скачать редактируемый DOCX"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-800 hover:bg-slate-200 cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5 text-sky-700" />
                                DOCX
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(`/new/${s.templateId}`, {
                                    state: { prefillValues: s.fieldValues },
                                  })
                                }
                                title="Создать новое заявление на основе этого"
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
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
          </div>
        ) : (
          <div className="p-5 space-y-3">
            {requests.length === 0 ? (
              <p className="text-sm text-slate-600 text-center py-6">
                У вас пока нет запросов на изменение данных профиля.
              </p>
            ) : (
              requests.map((r) => (
                <div key={r.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-500">{formatDateTimeRu(r.createdAt)}</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        r.status === 'Approved'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : r.status === 'Rejected'
                          ? 'bg-red-100 text-red-900 border-red-300'
                          : 'bg-amber-100 text-amber-950 border-amber-300'
                      }`}
                    >
                      {r.status === 'Approved' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {r.status === 'Rejected' && <XCircle className="w-3.5 h-3.5" />}
                      {r.status === 'Pending' && <Clock className="w-3.5 h-3.5" />}
                      {r.status === 'Approved' ? 'Одобрено' : r.status === 'Rejected' ? 'Отклонено' : 'На рассмотрении'}
                    </span>
                  </div>
                  <div className="text-sm text-slate-900">
                    <span className="font-bold">Причина:</span> {r.reason}
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {r.requestedFullName && <span className="px-2 py-1 rounded bg-white border border-slate-200">ФИО → <b>{r.requestedFullName}</b></span>}
                    {r.requestedPosition && <span className="px-2 py-1 rounded bg-white border border-slate-200">Должность → <b>{r.requestedPosition}</b></span>}
                    {r.requestedDepartment && <span className="px-2 py-1 rounded bg-white border border-slate-200">Подразделение → <b>{r.requestedDepartment}</b></span>}
                    {r.requestedPhone && <span className="px-2 py-1 rounded bg-white border border-slate-200">Телефон → <b>{r.requestedPhone}</b></span>}
                    {r.requestedEmail && <span className="px-2 py-1 rounded bg-white border border-slate-200">Email → <b>{r.requestedEmail}</b></span>}
                  </div>
                  {r.reviewComment && (
                    <div className="text-xs text-slate-700 pt-1 border-t border-slate-200">
                      <b>Комментарий администратора ({r.reviewedByName}):</b> {r.reviewComment}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <PdfPreviewModal statement={previewStmt} onClose={() => setPreviewStmt(null)} />
      <ProfileRequestModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        onCreated={loadRequests}
      />
    </div>
  );
};
