import React, { useEffect, useState } from 'react';
import { Save, Settings, Trash2, Upload } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { OrgLogo } from '../components/OrgLogo';
import type { RegistrationMode } from '../types';

export const AdminSettingsPage: React.FC = () => {
  const { org, refreshOrg, showToast } = useApp();
  const [form, setForm] = useState({
    shortName: org.shortName,
    fullName: org.fullName,
    fullNameBe: org.fullNameBe,
    ministryRu: org.ministryRu,
    ministryBe: org.ministryBe,
    city: org.city,
    cityBe: org.cityBe,
    address: org.address,
    addressBe: org.addressBe,
    phone: org.phone,
    email: org.email,
    website: org.website,
    unp: org.unp,
    headTitle: org.headTitle,
    headName: org.headName,
    headSignatureName: org.headSignatureName,
    primaryColor: org.primaryColor,
    accentColor: org.accentColor,
    registrationMode: org.registrationMode as RegistrationMode,
    documentFooterNote: org.documentFooterNote,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({
      shortName: org.shortName,
      fullName: org.fullName,
      fullNameBe: org.fullNameBe,
      ministryRu: org.ministryRu,
      ministryBe: org.ministryBe,
      city: org.city,
      cityBe: org.cityBe,
      address: org.address,
      addressBe: org.addressBe,
      phone: org.phone,
      email: org.email,
      website: org.website,
      unp: org.unp,
      headTitle: org.headTitle,
      headName: org.headName,
      headSignatureName: org.headSignatureName,
      primaryColor: org.primaryColor,
      accentColor: org.accentColor,
      registrationMode: org.registrationMode,
      documentFooterNote: org.documentFooterNote,
    });
  }, [org]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateSettings(form);
      await refreshOrg();
      showToast('Корпоративные настройки учреждения сохранены!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка сохранения настроек', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await api.uploadLogo(file);
      await refreshOrg();
      showToast('Логотип учреждения обновлён!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка загрузки логотипа', 'error');
    }
  };

  const handleDeleteLogo = async () => {
    try {
      await api.deleteLogo();
      await refreshOrg();
      showToast('Возвращена стандартная эмблема учреждения', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка удаления логотипа', 'error');
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-950 flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-brand" />
          Корпоративные настройки и реквизиты учреждения (СТБ 6.38-2016)
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Реквизиты автоматически подставляются в угловые бланки заявлений и двуязычный бланк исходящих писем.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Branding & Logo */}
        <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-5">
          <h2 className="text-base font-bold text-slate-950 border-b border-slate-200 pb-2">
            Фирменный стиль и герб / логотип
          </h2>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <OrgLogo size="lg" />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold btn-brand cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Загрузить логотип / герб (PNG/JPG)
                  <input type="file" accept=".png,.jpg,.jpeg" onChange={handleLogoUpload} className="sr-only" />
                </label>
                {org.logoUrl && (
                  <button
                    type="button"
                    onClick={handleDeleteLogo}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Сбросить
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Отображается в шапке веб-приложения и по центру двуязычного бланка писем (Указ Президента РБ № 357).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label htmlFor="s-primary" className="block text-xs font-bold text-slate-700 mb-1">
                Основной корпоративный цвет
              </label>
              <div className="flex items-center gap-3">
                <input id="s-primary" type="color" value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="w-12 h-10 rounded-lg border border-slate-300 cursor-pointer" />
                <input type="text" value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono w-32" />
              </div>
            </div>
            <div>
              <label htmlFor="s-accent" className="block text-xs font-bold text-slate-700 mb-1">
                Акцентный цвет
              </label>
              <div className="flex items-center gap-3">
                <input id="s-accent" type="color" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} className="w-12 h-10 rounded-lg border border-slate-300 cursor-pointer" />
                <input type="text" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono w-32" />
              </div>
            </div>
          </div>
        </section>

        {/* Institution Requisites (RU + BE) */}
        <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
          <h2 className="text-base font-bold text-slate-950 border-b border-slate-200 pb-2">
            Реквизиты учреждения и адресат (русский и белорусский языки)
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Краткое наименование *</label>
              <input type="text" required value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">УНП</label>
              <input type="text" value={form.unp} onChange={(e) => setForm({ ...form, unp: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Вышестоящий орган (рус.)</label>
              <input type="text" value={form.ministryRu} onChange={(e) => setForm({ ...form, ministryRu: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Вышестоящий орган (бел.)</label>
              <input type="text" value={form.ministryBe} onChange={(e) => setForm({ ...form, ministryBe: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Полное наименование (рус.) *</label>
              <input type="text" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Полное наименование (бел.)</label>
              <input type="text" value={form.fullNameBe} onChange={(e) => setForm({ ...form, fullNameBe: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Город (место составления, рус.)</label>
              <input type="text" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Город (бел.)</label>
              <input type="text" value={form.cityBe} onChange={(e) => setForm({ ...form, cityBe: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Почтовый адрес (рус.)</label>
              <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Почтовый адрес (бел.)</label>
              <input type="text" value={form.addressBe} onChange={(e) => setForm({ ...form, addressBe: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Адресат — должность и организация (можно в 2 строки, как в бланках УЗ «ВОКБ»)
              </label>
              <textarea rows={2} value={form.headTitle} onChange={(e) => setForm({ ...form, headTitle: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Адресат — Фамилия И.О. (дат. падеж, напр. «Матусевичу Е.А.»)
              </label>
              <input type="text" value={form.headName} onChange={(e) => setForm({ ...form, headName: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Расшифровка подписи руководителя (напр. «Е.А.Матусевич»)
              </label>
              <input type="text" value={form.headSignatureName} onChange={(e) => setForm({ ...form, headSignatureName: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Телефон</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">E-mail</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Нижний архивный колонтитул</label>
              <input type="text" value={form.documentFooterNote} onChange={(e) => setForm({ ...form, documentFooterNote: e.target.value })} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
        </section>

        {/* Registration Policy */}
        <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
          <h2 className="text-base font-bold text-slate-950 border-b border-slate-200 pb-2">
            Политика регистрации пользователей
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { val: 'Open' as RegistrationMode, title: 'Свободная регистрация', desc: 'Сотрудники и студенты регистрируются самостоятельно и сразу получают роль «Пользователь».' },
              { val: 'RequireApproval' as RegistrationMode, title: 'С подтверждением ИТ', desc: 'Новые пользователи регистрируются сами, но вход открывается после одобрения администратором.' },
              { val: 'Disabled' as RegistrationMode, title: 'Только администратором', desc: 'Кнопка регистрации скрыта. Учётные записи создаются только в разделе «Пользователи».' },
            ].map((opt) => (
              <label
                key={opt.val}
                className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                  form.registrationMode === opt.val ? 'border-brand bg-brand-soft/60' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm text-slate-950">
                  <input type="radio" name="regMode" checked={form.registrationMode === opt.val} onChange={() => setForm({ ...form, registrationMode: opt.val })} className="accent-[#0B4F8A]" />
                  {opt.title}
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{opt.desc}</p>
              </label>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold btn-brand shadow-sm cursor-pointer">
            <Save className="w-4 h-4" />
            {saving ? 'Сохранение...' : 'Сохранить настройки'}
          </button>
        </div>
      </form>
    </div>
  );
};
