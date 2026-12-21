import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import type { ProfileChangeRequestDto, UserDto } from '../types';
import { formatDateTimeRu } from '../utils/validation';

export const AdminUsersPage: React.FC = () => {
  const { showToast, refreshUser } = useApp();
  const [tab, setTab] = useState<'users' | 'requests'>('users');
  const [users, setUsers] = useState<UserDto[]>([]);
  const [requests, setRequests] = useState<ProfileChangeRequestDto[]>([]);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Create/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserDto | null>(null);
  const [uForm, setUForm] = useState({
    username: '',
    password: '',
    role: 'User',
    status: 'Active',
    fullName: '',
    fullNameGenitive: '',
    position: '',
    department: '',
    category: 'Сотрудник',
    employeeNumber: '',
    phone: '+375 (29) ',
    email: '',
  });
  const [saving, setSaving] = useState(false);

  const [reviewComments, setReviewComments] = useState<Record<number, string>>({});

  const loadUsers = useCallback(() => {
    api
      .getAdminUsers({
        search: search || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
      })
      .then(setUsers)
      .catch(() => {});
  }, [search, roleFilter, statusFilter]);

  const loadRequests = useCallback(() => {
    api.getAllProfileRequests().then(setRequests).catch(() => {});
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const pendingReqCount = requests.filter((r) => r.status === 'Pending').length;
  const pendingUsersCount = users.filter((u) => u.status === 'PendingApproval').length;

  const openCreate = () => {
    setEditingUser(null);
    setUForm({
      username: '',
      password: '',
      role: 'User',
      status: 'Active',
      fullName: '',
      fullNameGenitive: '',
      position: '',
      department: '',
      category: 'Сотрудник',
      employeeNumber: '',
      phone: '+375 (29) ',
      email: '',
    });
    setModalOpen(true);
  };

  const openEdit = (u: UserDto) => {
    setEditingUser(u);
    setUForm({
      username: u.username,
      password: '',
      role: u.role,
      status: u.status,
      fullName: u.fullName,
      fullNameGenitive: u.fullNameGenitive ?? '',
      position: u.position,
      department: u.department,
      category: u.category,
      employeeNumber: u.employeeNumber ?? '',
      phone: u.phone,
      email: u.email,
    });
    setModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingUser) {
        await api.updateAdminUser(editingUser.id, {
          role: uForm.role,
          status: uForm.status,
          fullName: uForm.fullName,
          fullNameGenitive: uForm.fullNameGenitive || null,
          position: uForm.position,
          department: uForm.department,
          category: uForm.category,
          employeeNumber: uForm.employeeNumber || null,
          phone: uForm.phone,
          email: uForm.email,
          newPassword: uForm.password || null,
        });
        showToast('Профиль пользователя обновлён', 'success');
      } else {
        await api.createAdminUser(uForm);
        showToast('Пользователь создан', 'success');
      }
      setModalOpen(false);
      loadUsers();
      void refreshUser();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка сохранения', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApproveUser = async (u: UserDto) => {
    try {
      await api.approveAdminUser(u.id);
      showToast(`Учётная запись «${u.fullName}» подтверждена`, 'success');
      loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка подтверждения', 'error');
    }
  };

  const handleDeleteUser = async (u: UserDto) => {
    if (!window.confirm(`Удалить или заблокировать пользователя «${u.fullName}»?`)) return;
    try {
      const res = await api.deleteAdminUser(u.id);
      showToast(res.message, 'info');
      loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка удаления', 'error');
    }
  };

  const handleReviewRequest = async (id: number, approve: boolean) => {
    try {
      await api.reviewProfileRequest(id, approve, reviewComments[id] || undefined);
      showToast(approve ? 'Запрос одобрен, профиль обновлён' : 'Запрос отклонён', approve ? 'success' : 'info');
      loadRequests();
      loadUsers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ошибка обработки запроса', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-950 flex items-center gap-2.5">
            <Users className="w-6 h-6 text-brand" />
            Пользователи, роли и заявки на изменение профиля
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Назначение ролей «Пользователь» и «Администратор», подтверждение регистраций и актуализация данных.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold btn-brand shadow-sm cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Добавить пользователя
        </button>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="px-5 pt-3 border-b border-slate-200 flex gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'users'}
            onClick={() => setTab('users')}
            className={`px-4 py-2.5 text-sm font-bold border-b-2 cursor-pointer flex items-center gap-2 ${
              tab === 'users' ? 'border-brand text-brand' : 'border-transparent text-slate-600'
            }`}
          >
            Учётные записи ({users.length})
            {pendingUsersCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs bg-amber-200 text-amber-950">
                +{pendingUsersCount}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'requests'}
            onClick={() => setTab('requests')}
            className={`px-4 py-2.5 text-sm font-bold border-b-2 cursor-pointer flex items-center gap-2 ${
              tab === 'requests' ? 'border-brand text-brand' : 'border-transparent text-slate-600'
            }`}
          >
            Запросы на изменение профиля ({requests.length})
            {pendingReqCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs bg-amber-200 text-amber-950">
                {pendingReqCount}
              </span>
            )}
          </button>
        </div>

        {tab === 'users' ? (
          <div>
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск по ФИО, логину, отделению..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                />
              </div>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">Все роли</option>
                <option value="User">Пользователь</option>
                <option value="Admin">Администратор</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="">Все статусы</option>
                <option value="Active">Активен</option>
                <option value="PendingApproval">Ожидает подтверждения</option>
                <option value="Blocked">Заблокирован</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase">
                    <th className="py-3 px-4">Сотрудник / студент</th>
                    <th className="py-3 px-4">Подразделение и должность</th>
                    <th className="py-3 px-4">Контакты</th>
                    <th className="py-3 px-4">Роль и статус</th>
                    <th className="py-3 px-4 text-right">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/80">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-950">{u.fullName}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          @{u.username} · {u.category}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{u.position}</div>
                        <div className="text-xs text-slate-600">{u.department}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700">
                        <div>{u.phone}</div>
                        <div className="text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                              u.role === 'Admin'
                                ? 'bg-indigo-100 text-indigo-950 border-indigo-300'
                                : 'bg-slate-100 text-slate-800 border-slate-200'
                            }`}
                          >
                            {u.role === 'Admin' && <ShieldCheck className="w-3.5 h-3.5" />}
                            {u.role === 'Admin' ? 'Администратор' : 'Пользователь'}
                          </span>
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              u.status === 'Active'
                                ? 'bg-emerald-100 text-emerald-900'
                                : u.status === 'PendingApproval'
                                ? 'bg-amber-200 text-amber-950'
                                : 'bg-red-100 text-red-900'
                            }`}
                          >
                            {u.status === 'Active'
                              ? 'Активен'
                              : u.status === 'PendingApproval'
                              ? 'Ожидает подтверждения'
                              : 'Заблокирован'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {u.status === 'PendingApproval' && (
                            <button
                              type="button"
                              onClick={() => handleApproveUser(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              Одобрить
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-brand-soft text-brand hover:bg-sky-100 cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            Изменить
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            className="p-1.5 rounded-lg text-red-700 hover:bg-red-50 cursor-pointer"
                            aria-label="Удалить или заблокировать"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-3.5">
            {requests.length === 0 ? (
              <p className="text-center text-sm text-slate-600 py-8">Запросов на изменение профиля нет.</p>
            ) : (
              requests.map((r) => (
                <div key={r.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-950">{r.userFullName}</span>{' '}
                      <span className="text-xs text-slate-500 font-mono">(@{r.username})</span>
                      <span className="text-xs text-slate-500 ml-2">{formatDateTimeRu(r.createdAt)}</span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        r.status === 'Pending'
                          ? 'bg-amber-100 text-amber-950 border-amber-300'
                          : r.status === 'Approved'
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : 'bg-red-100 text-red-900 border-red-300'
                      }`}
                    >
                      {r.status === 'Pending' ? 'Ожидает решения' : r.status === 'Approved' ? 'Одобрено' : 'Отклонено'}
                    </span>
                  </div>

                  <div className="text-sm text-slate-900">
                    <b>Основание:</b> {r.reason}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
                    {r.requestedFullName && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                        <div className="text-slate-500">ФИО:</div>
                        <div className="line-through text-slate-400">{r.userFullName}</div>
                        <div className="font-bold text-emerald-800">{r.requestedFullName}</div>
                      </div>
                    )}
                    {r.requestedPosition && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                        <div className="text-slate-500">Должность:</div>
                        <div className="line-through text-slate-400">{r.currentPosition}</div>
                        <div className="font-bold text-emerald-800">{r.requestedPosition}</div>
                      </div>
                    )}
                    {r.requestedDepartment && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                        <div className="text-slate-500">Подразделение:</div>
                        <div className="line-through text-slate-400">{r.currentDepartment}</div>
                        <div className="font-bold text-emerald-800">{r.requestedDepartment}</div>
                      </div>
                    )}
                    {r.requestedPhone && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                        <div className="text-slate-500">Телефон:</div>
                        <div className="line-through text-slate-400">{r.currentPhone}</div>
                        <div className="font-bold text-emerald-800">{r.requestedPhone}</div>
                      </div>
                    )}
                    {r.requestedEmail && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                        <div className="text-slate-500">Email:</div>
                        <div className="line-through text-slate-400">{r.currentEmail}</div>
                        <div className="font-bold text-emerald-800">{r.requestedEmail}</div>
                      </div>
                    )}
                  </div>

                  {r.status === 'Pending' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                      <input
                        type="text"
                        placeholder="Комментарий администратора (опционально)..."
                        value={reviewComments[r.id] ?? ''}
                        onChange={(e) => setReviewComments({ ...reviewComments, [r.id]: e.target.value })}
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleReviewRequest(r.id, true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Одобрить и обновить
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewRequest(r.id, false)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        Отклонить
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Create / Edit User Modal */}
      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-950">
                {editingUser ? `Редактирование: ${editingUser.fullName}` : 'Новая учётная запись'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-200 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="p-6 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Логин *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingUser)}
                    value={uForm.username}
                    onChange={(e) => setUForm({ ...uForm, username: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {editingUser ? 'Новый пароль (если нужно сбросить)' : 'Пароль *'}
                  </label>
                  <input
                    type="password"
                    required={!editingUser}
                    minLength={6}
                    value={uForm.password}
                    onChange={(e) => setUForm({ ...uForm, password: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Роль</label>
                  <select
                    value={uForm.role}
                    onChange={(e) => setUForm({ ...uForm, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="User">Пользователь (заявитель)</option>
                    <option value="Admin">Администратор</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Статус учётной записи</label>
                  <select
                    value={uForm.status}
                    onChange={(e) => setUForm({ ...uForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="Active">Активен</option>
                    <option value="PendingApproval">Ожидает подтверждения</option>
                    <option value="Blocked">Заблокирован</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">ФИО полностью *</label>
                  <input
                    type="text"
                    required
                    value={uForm.fullName}
                    onChange={(e) => setUForm({ ...uForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">ФИО в родительном падеже</label>
                  <input
                    type="text"
                    value={uForm.fullNameGenitive}
                    onChange={(e) => setUForm({ ...uForm, fullNameGenitive: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Должность *</label>
                  <input
                    type="text"
                    required
                    value={uForm.position}
                    onChange={(e) => setUForm({ ...uForm, position: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Подразделение *</label>
                  <input
                    type="text"
                    required
                    value={uForm.department}
                    onChange={(e) => setUForm({ ...uForm, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Категория</label>
                  <select
                    value={uForm.category}
                    onChange={(e) => setUForm({ ...uForm, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="Сотрудник">Сотрудник</option>
                    <option value="Студент">Студент</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Табельный / студ. №</label>
                  <input
                    type="text"
                    value={uForm.employeeNumber}
                    onChange={(e) => setUForm({ ...uForm, employeeNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Телефон *</label>
                  <input
                    type="text"
                    required
                    value={uForm.phone}
                    onChange={(e) => setUForm({ ...uForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={uForm.email}
                    onChange={(e) => setUForm({ ...uForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-bold border border-slate-300 text-slate-700 cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-sm font-bold btn-brand cursor-pointer"
                >
                  {saving ? 'Сохранение...' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
