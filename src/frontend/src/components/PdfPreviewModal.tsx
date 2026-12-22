import React, { useEffect, useRef, useState } from 'react';
import { Download, FileText, Printer, X, Loader2, ShieldCheck } from 'lucide-react';
import { api, triggerBlobDownload } from '../api/client';
import { useApp } from '../context/AppContext';
import type { StatementDto } from '../types';

interface Props {
  statement: StatementDto | null;
  onClose: () => void;
}

export const PdfPreviewModal: React.FC<Props> = ({ statement, onClose }) => {
  const { showToast } = useApp();
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!statement) return;
    let active = true;
    let currentUrl: string | null = null;
    setLoading(true);
    setPdfUrl(null);

    api
      .fetchStatementPdfBlob(statement.id, false)
      .then((blob) => {
        if (!active) return;
        currentUrl = URL.createObjectURL(blob);
        setPdfUrl(currentUrl);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Не удалось загрузить PDF/A', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [statement, onClose, showToast]);

  if (!statement) return null;

  const handleDownloadPdf = async () => {
    try {
      const blob = await api.fetchStatementPdfBlob(statement.id, true);
      triggerBlobDownload(blob, `${statement.registrationNumber}_PDFA.pdf`);
      showToast('Архивный документ PDF/A скачан', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка скачивания PDF/A', 'error');
    }
  };

  const handleDownloadDocx = async () => {
    setDownloadingDocx(true);
    try {
      const blob = await api.fetchStatementDocxBlob(statement.id);
      triggerBlobDownload(blob, `${statement.registrationNumber}.docx`);
      showToast('Документ DOCX скачан', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка скачивания DOCX', 'error');
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handlePrint = () => {
    if (iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
    } else if (pdfUrl) {
      window.open(pdfUrl, '_blank');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-modal-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[92vh] sm:h-[88vh] flex flex-col overflow-hidden">
        <div className="px-3.5 sm:px-5 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 bg-slate-50">
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="pdf-modal-title" className="text-sm sm:text-base font-bold text-slate-950 truncate">
                  {statement.templateTitle} — № {statement.registrationNumber}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  PDF/A-2b
                </span>
              </div>
              <p className="text-xs text-slate-600 truncate">
                Заявитель: {statement.authorFullName} ({statement.authorDepartment})
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть окно просмотра"
              className="sm:hidden p-1.5 rounded-xl text-slate-600 hover:bg-slate-200 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {pdfUrl && (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-800"
              >
                Открыть PDF
              </a>
            )}
            <button
              type="button"
              onClick={handlePrint}
              disabled={!pdfUrl}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Печать
            </button>
            <button
              type="button"
              onClick={handleDownloadDocx}
              disabled={downloadingDocx}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-sky-700" />
              DOCX
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold btn-brand cursor-pointer"
            >
              <Download className="w-4 h-4" />
              PDF/A
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть окно просмотра"
              className="hidden sm:inline-flex p-2 rounded-xl text-slate-600 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-200/80 relative">
          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-700">
              <Loader2 className="w-8 h-8 animate-spin text-brand" />
              <span className="text-sm font-semibold">Загрузка архивного документа PDF/A...</span>
            </div>
          )}
          {pdfUrl && (
            <iframe
              ref={iframeRef}
              src={pdfUrl}
              title={`Просмотр заявления ${statement.registrationNumber}`}
              className="w-full h-full border-0"
            />
          )}
        </div>
      </div>
    </div>
  );
};
