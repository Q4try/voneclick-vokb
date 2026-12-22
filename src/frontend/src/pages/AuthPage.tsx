import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserPlus,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { OrgLogo } from '../components/OrgLogo';
import { REGEX_PRESETS } from '../utils/validation';

type AuthTab = 'login' | 'register';

export const AuthPage: React.FC = () => {
  const { org, setSession, showToast } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [approvalSuccessMsg, setApprovalSuccessMsg] = useState<string | null>(null);

  // Registration form fields
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regFullName, setRegFullName] = useState('');
  const [regFullNameGenitive, setRegFullNameGenitive] = useState('');
  const [regPosition, setRegPosition] = useState('');
  const [regDepartment, setRegDepartment] = useState('');
  const [regCategory, setRegCategory] = useState<'Сотрудник' | 'Студент'>('Сотрудник');
  const [regEmployeeNumber, setRegEmployeeNumber] = useState('');
  const [regPhone, setRegPhone] = useState('+375 (29) ');
  const [regEmail, setRegEmail] = useState('');

  const canRegister = org.registrationMode !== 'Disabled';

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setErrorMsg(null);
    setApprovalSuccessMsg(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await api.login(username.trim(), password);
      setSession(res.token, res.user, rememberMe);
      showToast(`Добро пожаловать, ${res.user.fullName}!`, 'success');
      navigate('/', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка входа в систему');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setApprovalSuccessMsg(null);

    if (!/^[a-zA-Z0-9._-]{3,}$/.test(regUsername.trim())) {
      setErrorMsg('Логин должен содержать от 3 символов: латинские буквы, цифры, точка, дефис или подчёркивание.');
      return;
    }
    if (!new RegExp(REGEX_PRESETS.phone.pattern).test(regPhone.trim())) {
      setErrorMsg(REGEX_PRESETS.phone.message);
      return;
    }

    setLoading(true);
    try {
      const res = await api.register({
        username: regUsername.trim(),
        password: regPassword,
        fullName: regFullName.trim(),
        fullNameGenitive: regFullNameGenitive.trim() || undefined,
        position: regPosition.trim(),
        department: regDepartment.trim(),
        category: regCategory,
        employeeNumber: regEmployeeNumber.trim() || undefined,
        phone: regPhone.trim(),
        email: regEmail.trim(),
      });

      if (res.requiresApproval) {
        setApprovalSuccessMsg(res.message);
        showToast('Заявка на регистрацию отправлена администратору', 'info');
      } else if (res.token && res.user) {
        setSession(res.token, res.user, false);
        showToast('Регистрация завершена! Добро пожаловать в систему.', 'success');
        navigate('/', { replace: true });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ошибка регистрации');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex items-center justify-center p-3 sm:p-4 lg:p-8">
      <div className="w-full max-w-6xl bg-white rounded-2xl sm:rounded-3xl shadow-xl border border-slate-200/90 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Corporate Panel */}
        <div
          className="lg:col-span-5 p-5 sm:p-8 lg:p-10 text-white flex flex-col justify-between relative overflow-hidden"
          style={{
            background: `linear-gradient(155deg, var(--brand-primary) 0%, var(--brand-primary-dark) 100%)`,
          }}
        >
          <div className="relative z-10 space-y-4 sm:space-y-6">
            <div className="flex items-center gap-3">
              <div className="bg-white/15 p-1.5 rounded-2xl backdrop-blur-xs shrink-0">
                <OrgLogo size="md" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold uppercase tracking-wider text-sky-200">
                  {org.shortName}
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">«В один клик»</h1>
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2">
              <p className="text-base sm:text-lg font-semibold text-white leading-snug">
                Система формирования и печати заявлений по единой форме (СТБ 6.38-2016)
              </p>
              <p className="text-xs sm:text-sm text-sky-100/90 leading-relaxed">
                {org.fullName}
              </p>
            </div>

            <ul className="hidden sm:block space-y-3.5 pt-2 text-sm text-sky-50">
              <li className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                <span>Сокращение времени оформления типовых заявлений с 15 минут до 2 минут</span>
              </li>
              <li className="flex items-start gap-3">
                <FileCheck2 className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                <span>Шаблоны УСОРД с кодами ОКУД, двуязычный бланк, экспорт в архивный PDF/A и DOCX</span>
              </li>
              <li className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
                <span>Разграничение прав доступа, автозаполнение профиля и хранение истории обращений</span>
              </li>
            </ul>
          </div>

          {/* Official organization support footer */}
          <div className="hidden sm:block relative z-10 mt-6 lg:mt-8 p-4 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs space-y-2 text-xs text-sky-100">
            <div className="font-bold uppercase tracking-wider text-sky-200">
              Отдел АСУП · Техническая поддержка
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
              <span>{org.address}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                {org.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                {org.email}
              </span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-5 sm:p-7 lg:p-10 flex flex-col justify-center">
          <div className="max-w-xl mx-auto w-full">
            {/* Unified Login & Registration Tabs */}
            <div
              role="tablist"
              aria-label="Авторизация"
              className={`grid gap-1.5 p-1.5 bg-slate-100 border border-slate-200/80 rounded-2xl mb-6 ${
                canRegister ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                onClick={() => switchTab('login')}
                className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                  tab === 'login'
                    ? 'bg-brand text-white shadow-sm'
                    : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
                }`}
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>Вход в систему</span>
              </button>

              {canRegister && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'register'}
                  onClick={() => switchTab('register')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    tab === 'register'
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-white/80 hover:text-slate-950'
                  }`}
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Регистрация</span>
                </button>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-900 text-sm flex items-start gap-2.5"
              >
                <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {approvalSuccessMsg && (
              <div
                role="status"
                className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-sm flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <span>{approvalSuccessMsg}</span>
              </div>
            )}

            {tab === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-950">Вход в личный кабинет</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Введите ваш логин и пароль. Доступные разделы определяются правами вашей учётной записи.
                  </p>
                </div>

                <div>
                  <label htmlFor="login-username" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Логин
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Введите логин"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-950 text-sm bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Пароль
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Введите пароль"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-950 text-sm bg-white"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 accent-sky-700 cursor-pointer"
                  />
                  <span>Запомнить вход на этом компьютере</span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl btn-brand font-bold text-sm shadow-sm disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  {loading ? 'Выполняется вход...' : 'Войти в систему'}
                </button>

                {canRegister ? (
                  <div className="pt-2 text-center text-sm text-slate-600">
                    Ещё нет учётной записи?{' '}
                    <button
                      type="button"
                      onClick={() => switchTab('register')}
                      className="font-bold text-brand hover:underline cursor-pointer"
                    >
                      Зарегистрироваться
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 text-center pt-2">
                    Самостоятельная регистрация отключена политикой безопасности. Для получения доступа обратитесь в отдел АСУП.
                  </p>
                )}
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <h2 className="text-xl font-bold text-slate-950">Регистрация пользователя</h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {org.registrationMode === 'RequireApproval'
                      ? 'После отправки заявки учётная запись будет активирована администратором отдела АСУП.'
                      : 'Указанные данные профиля будут автоматически подставляться в ваши заявления.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-user" className="block text-xs font-bold text-slate-800 mb-1">
                      Логин (латиница) *
                    </label>
                    <input
                      id="reg-user"
                      type="text"
                      required
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="a.sidorov"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-pass" className="block text-xs font-bold text-slate-800 mb-1">
                      Пароль (мин. 6 симв.) *
                    </label>
                    <input
                      id="reg-pass"
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="reg-fio" className="block text-xs font-bold text-slate-800 mb-1">
                      ФИО полностью *
                    </label>
                    <input
                      id="reg-fio"
                      type="text"
                      required
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="Сидоров Виктор Николаевич"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="reg-fio-gen" className="block text-xs font-bold text-slate-800 mb-1">
                      ФИО в родительном падеже (для шапки «от кого»)
                    </label>
                    <input
                      id="reg-fio-gen"
                      type="text"
                      value={regFullNameGenitive}
                      onChange={(e) => setRegFullNameGenitive(e.target.value)}
                      placeholder="Сидорова Виктора Николаевича"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-cat" className="block text-xs font-bold text-slate-800 mb-1">
                      Категория *
                    </label>
                    <select
                      id="reg-cat"
                      value={regCategory}
                      onChange={(e) => setRegCategory(e.target.value as 'Сотрудник' | 'Студент')}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="Сотрудник">Сотрудник</option>
                      <option value="Студент">Студент / интерн</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="reg-tab" className="block text-xs font-bold text-slate-800 mb-1">
                      Табельный / студ. номер
                    </label>
                    <input
                      id="reg-tab"
                      type="text"
                      value={regEmployeeNumber}
                      onChange={(e) => setRegEmployeeNumber(e.target.value)}
                      placeholder="1085"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-pos" className="block text-xs font-bold text-slate-800 mb-1">
                      Должность / курс *
                    </label>
                    <input
                      id="reg-pos"
                      type="text"
                      required
                      value={regPosition}
                      onChange={(e) => setRegPosition(e.target.value)}
                      placeholder="Врач-терапевт"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-dept" className="block text-xs font-bold text-slate-800 mb-1">
                      Подразделение / отделение *
                    </label>
                    <input
                      id="reg-dept"
                      type="text"
                      required
                      value={regDepartment}
                      onChange={(e) => setRegDepartment(e.target.value)}
                      placeholder="Кардиологическое отделение"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-bold text-slate-800 mb-1">
                      Телефон *
                    </label>
                    <input
                      id="reg-phone"
                      type="text"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+375 (29) 123-45-67"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-bold text-slate-800 mb-1">
                      Электронная почта *
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="user@vokb.by"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl btn-brand font-bold text-sm shadow-sm disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  <UserPlus className="w-4 h-4" />
                  {loading ? 'Регистрация...' : 'Создать учётную запись'}
                </button>

                <div className="text-center text-xs text-slate-600 pt-1">
                  Уже есть учётная запись?{' '}
                  <button
                    type="button"
                    onClick={() => switchTab('login')}
                    className="font-bold text-brand hover:underline cursor-pointer"
                  >
                    Войти в систему
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
