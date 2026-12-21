import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Copy,
  Edit,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Layers,
  FileCheck2,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import type { FormTemplateDto } from '../types';
import { TemplateIcon } from './DashboardPage';

export const AdminTemplatesPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [templates, setTemplates] = useState<FormTemplateDto[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .getTemplates(true)
      .then(setTemplates)
      .catch((err) => showToast(err instanceof Error ? err.message : 'Ошибка загрузки шаблонов', 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleClone = async (t: FormTemplateDto) => {
    try {
      const cloned = await api.cloneTemplate(t.id);
      showToast(`Создана копия шаблона «${cloned.title}»`, 'success');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка копирования', 'error');
    }
  };

  const handleTogglePublish = async (t: FormTemplateDto) => {
    try {
      await api.updateTemplate(t.id, {
        code: t.code,
        numberPrefix: t.numberPrefix,
        title: t.title,
        category: t.category,
        description: t.description,
        icon: t.icon,
        okudCode: t.okudCode,
        retentionPeriod: t.retentionPeriod,
        layoutStyle: t.layoutStyle,
        isPublished: !t.isPublished,
        sortOrder: t.sortOrder,
        useLetterhead: t.useLetterhead,
        stepTitles: t.stepTitles,
        fields: t.fields,
        leftHeaderTemplate: t.leftHeaderTemplate,
        headerTemplate: t.headerTemplate,
        titleTemplate: t.titleTemplate,
        subtitleTemplate: t.subtitleTemplate,
        bodyTemplate: t.bodyTemplate,
        footerTemplate: t.footerTemplate,
      });
      showToast(!t.isPublished ? 'Шаблон опубликован' : 'Шаблон переведён в черновик', 'success');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка обновления статуса', 'error');
    }
  };

  const handleDelete = async (t: FormTemplateDto) => {
    if (!window.confirm(`Удалить или архивировать шаблон «${t.title}»?`)) return;
    try {
      const res = await api.deleteTemplate(t.id);
      showToast(res.message, 'info');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка удаления', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-950 flex items-center gap-2.5">
            <Layers className="w-6 h-6 text-brand" />
            Конструктор форм и шаблонов заявлений
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Управляйте типами заявлений, полями валидации (regex), зависимыми списками и печатными макетами A4.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/templates/new')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold btn-brand shadow-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Создать новый шаблон
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-40 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {templates.map((t) => (
            <article
              key={t.id}
              className={`bg-white rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-4 ${
                t.isPublished ? 'border-slate-200/90' : 'border-dashed border-slate-300 bg-slate-50/70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
                    <TemplateIcon name={t.icon} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-slate-950">{t.title}</h2>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          t.isPublished
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-slate-200 text-slate-700 border-slate-300'
                        }`}
                      >
                        {t.isPublished ? 'Опубликован' : 'Черновик'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{t.description}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2.5 text-xs text-slate-500 font-medium">
                      <span>Код: <b className="text-slate-800 font-mono">{t.code}</b></span>
                      {t.okudCode && (
                        <span>ОКУД: <b className="text-slate-800 font-mono">{t.okudCode}</b></span>
                      )}
                      <span>Префикс: <b className="text-slate-800">{t.numberPrefix}</b> (след. №{t.nextSequenceNumber})</span>
                      <span>Полей: <b className="text-slate-800">{t.fields.length}</b></span>
                      <span className="inline-flex items-center gap-1">
                        <FileCheck2 className="w-3.5 h-3.5 text-brand" />
                        Заявлений: <b className="text-slate-800">{t.statementsCount}</b>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                  {t.category} · {t.layoutStyle === 'stb_letterhead' || t.useLetterhead ? 'Двуязычный бланк (СТБ 6.38)' : t.layoutStyle === 'stb_angular' ? 'Угловой СТБ 6.38-2016' : 'Классический'}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/templates/${t.id}`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold btn-brand cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    Редактор
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(t)}
                    title={t.isPublished ? 'Снять с публикации' : 'Опубликовать'}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {t.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleClone(t)}
                    title="Клонировать шаблон"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(t)}
                    title="Удалить / архивировать"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
