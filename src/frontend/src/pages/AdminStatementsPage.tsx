import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, Download, Eye, FileText, Search } from 'lucide-react';
import { api, triggerBlobDownload } from '../api/client';
import { useApp } from '../context/AppContext';
import type { FormTemplateDto, StatementDto, StatementStatus } from '../types';
import { formatDateTimeRu, STATEMENT_STATUS_META } from '../utils/validation';
import { PdfPreviewModal } from '../components/PdfPreviewModal';

export const AdminStatementsPage: React.FC = () => {
  const { showToast } = useApp();
  const [statements, setStatements] = useState<StatementDto[]>([]);
  const [templates, setTemplates] = useState<FormTemplateDto[]>([]);
  const [search, setSearch] = useState('');
  const [templateFilter, setTemplateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [previewStmt, setPreviewStmt] = useState<StatementDto | null>(null);

  const load = useCallback(() => {
    api
      .getAllStatements({
        search: search || undefined,
        templateId: templateFilter || undefined,
        status: statusFilter || undefined,
      })
      .then(setStatements)
      .catch(() => {});
  }, [search, templateFilter, statusFilter]);

  useEffect(() => {
    api.getTemplates(true).then(setTemplates).catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (s: StatementDto, nextStatus: StatementStatus) => {
    const comment =
      nextStatus === 'Rejected'
        ? window.prompt('Укажите причину отклонения (увидит заявитель):', s.adminComment ?? '') ?? undefined
        : s.adminComment ?? undefined;

    try {
      await api.updateStatementStatus(s.id, nextStatus, comment);
      showToast(`Статус заявления ${s.registrationNumber} обновлён`, 'success');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка обновления статуса', 'error');
    }
  };

  const handleDocx = async (s: StatementDto) => {
    const blob = await api.fetchStatementDocxBlob(s.id);
    triggerBlobDownload(blob, `${s.registrationNumber}.docx`);
  };

  const handlePdfA = async (s: StatementDto) => {
    const blob = await api.fetchStatementPdfBlob(s.id, true);
    triggerBlobDownload(blob, `${s.registrationNumber}_PDFA.pdf`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950 flex items-center gap-2.5">
          <ClipboardCheck className="w-6 h-6 text-brand" />
          Реестр заявлений учреждения
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Общий архив всех оформленных документов в формате PDF/A и DOCX с управлением статусами.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[230px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Номер, ФИО заявителя, подразделение..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
            />
          </div>
          <select
            value={templateFilter}
            onChange={(e) => setTemplateFilter(e.target.value)}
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
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
          >
            <option value="">Все статусы</option>
            <option value="Submitted">Отправлено</option>
            <option value="InReview">На рассмотрении</option>
            <option value="Approved">Одобрено</option>
            <option value="Rejected">Отклонено</option>
          </select>
        </div>

        {statements.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-600">Заявления не найдены.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                  <th className="py-3 px-4">Рег. номер</th>
                  <th className="py-3 px-4">Документ</th>
                  <th className="py-3 px-4">Заявитель</th>
                  <th className="py-3 px-4">Дата</th>
                  <th className="py-3 px-4">Статус</th>
                  <th className="py-3 px-4 text-right">Файлы</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {statements.map((s) => {
                  const st = STATEMENT_STATUS_META[s.status] ?? STATEMENT_STATUS_META.Submitted;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono font-bold text-xs text-slate-900">
                        {s.registrationNumber}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{s.templateTitle}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{s.authorFullName}</div>
                        <div className="text-xs text-slate-500">
                          {s.authorPosition} · {s.authorDepartment}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{formatDateTimeRu(s.createdAt)}</td>
                      <td className="py-3 px-4">
                        <select
                          value={s.status}
                          aria-label={`Статус заявления ${s.registrationNumber}`}
                          onChange={(e) => handleStatusChange(s, e.target.value as StatementStatus)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-bold border cursor-pointer ${st.className}`}
                        >
                          <option value="Submitted">Отправлено</option>
                          <option value="InReview">На рассмотрении</option>
                          <option value="Approved">Одобрено</option>
                          <option value="Rejected">Отклонено</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewStmt(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-brand-soft text-brand hover:bg-sky-100 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Просмотр
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePdfA(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF/A
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDocx(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-800 hover:bg-slate-200 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-sky-700" />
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
      </div>

      <PdfPreviewModal statement={previewStmt} onClose={() => setPreviewStmt(null)} />
    </div>
  );
};
