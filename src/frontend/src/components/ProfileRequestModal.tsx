import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

export const ProfileRequestModal: React.FC<Props> = ({ open, onClose, onCreated }) => {
  const { user, showToast } = useApp();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [fullNameGenitive, setFullNameGenitive] = useState(user?.fullNameGenitive ?? '');
  const [position, setPosition] = useState(user?.position ?? '');
  const [department, setDepartment] = useState(user?.department ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open || !user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      showToast('Укажите причину запроса на изменение данных.', 'error');
      return;
    }

    const payload: Record<string, string | undefined> = { reason: reason.trim() };
    if (fullName.trim() !== user.fullName) payload.requestedFullName = fullName.trim();
    if (fullNameGenitive.trim() !== (user.fullNameGenitive ?? '')) payload.requestedFullNameGenitive = fullNameGenitive.trim();
    if (position.trim() !== user.position) payload.requestedPosition = position.trim();
    if (department.trim() !== user.department) payload.requestedDepartment = department.trim();
    if (phone.trim() !== user.phone) payload.requestedPhone = phone.trim();
    if (email.trim() !== user.email) payload.requestedEmail = email.trim();

    if (Object.keys(payload).length <= 1) {
      showToast('Измените хотя бы одно поле профиля перед отправкой запроса.', 'error');
      return;
    }

    setSaving(true);
    try {
      await api.createProfileRequest(payload as { reason: string });
      showToast('Запрос на изменение данных профиля отправлен администратору.', 'success');
      setReason('');
      onCreated?.();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка отправки запроса', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-req-title"
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h2 id="profile-req-title" className="text-lg font-bold text-slate-950">
              Запрос на изменение данных профиля
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Данные подставляются в заявления автоматически. После одобрения администратором ИТ они обновятся.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="p-2 rounded-xl text-slate-600 hover:bg-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pr-fullname" className="block text-sm font-semibold text-slate-800 mb-1">
                ФИО (именительный падеж)
              </label>
              <input
                id="pr-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="pr-genitive" className="block text-sm font-semibold text-slate-800 mb-1">
                ФИО для «шапки» (родительный падеж)
              </label>
              <input
                id="pr-genitive"
                type="text"
                value={fullNameGenitive}
                onChange={(e) => setFullNameGenitive(e.target.value)}
                placeholder="Иванова Ивана Ивановича"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="pr-pos" className="block text-sm font-semibold text-slate-800 mb-1">
                Должность / курс
              </label>
              <input
                id="pr-pos"
                type="text"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="pr-dept" className="block text-sm font-semibold text-slate-800 mb-1">
                Подразделение / отделение
              </label>
              <input
                id="pr-dept"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="pr-phone" className="block text-sm font-semibold text-slate-800 mb-1">
                Контактный телефон
              </label>
              <input
                id="pr-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="pr-email" className="block text-sm font-semibold text-slate-800 mb-1">
                Электронная почта
              </label>
              <input
                id="pr-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pr-reason" className="block text-sm font-semibold text-slate-800 mb-1">
              Основание / комментарий <span className="text-red-700">*</span>
            </label>
            <textarea
              id="pr-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Например: перевод в кардиологическое отделение с 01.12.2026 / смена номера телефона"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm text-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold btn-brand disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {saving ? 'Отправка...' : 'Отправить запрос'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
