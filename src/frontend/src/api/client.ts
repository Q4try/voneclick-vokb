import type {
  AuthResponse,
  DashboardStats,
  FormTemplateDto,
  ProfileChangeRequestDto,
  PublicOrgSettings,
  RegisterResponse,
  SaveFormTemplateRequest,
  StatementDto,
  UserDto,
} from '../types';

const SESSION_TOKEN_KEY = 'voneclick_session_jwt';
const REMEMBER_TOKEN_KEY = 'voneclick_remember_jwt';
const LEGACY_TOKEN_KEY = 'voneclick_jwt';

// Clear legacy persistent token so opening the site starts cleanly at the auth/registration gate
try {
  localStorage.removeItem(LEGACY_TOKEN_KEY);
} catch {
  // ignore storage access errors
}

export function getStoredToken(): string | null {
  return sessionStorage.getItem(SESSION_TOKEN_KEY) || localStorage.getItem(REMEMBER_TOKEN_KEY);
}

export function setStoredToken(token: string | null, remember = false) {
  sessionStorage.removeItem(SESSION_TOKEN_KEY);
  localStorage.removeItem(REMEMBER_TOKEN_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  if (token) {
    if (remember) {
      localStorage.setItem(REMEMBER_TOKEN_KEY, token);
    } else {
      sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    }
  }
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string>;
  constructor(message: string, status: number, errors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });

  if (!res.ok) {
    let msg = `Ошибка сервера (${res.status})`;
    let fieldErrors: Record<string, string> | undefined;
    try {
      const data = await res.json();
      if (data?.message) msg = data.message;
      if (data?.errors) fieldErrors = data.errors;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(msg, res.status, fieldErrors);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

async function requestBlob(url: string, options: RequestInit = {}): Promise<Blob> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    let msg = `Ошибка формирования документа (${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) msg = data.message;
    } catch {
      // ignore
    }
    throw new ApiError(msg, res.status);
  }
  return res.blob();
}

export const api = {
  // Settings
  getPublicSettings: () => request<PublicOrgSettings>('/api/settings/public'),
  updateSettings: (body: Omit<PublicOrgSettings, 'logoUrl'>) =>
    request<PublicOrgSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(body) }),
  uploadLogo: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<PublicOrgSettings>('/api/settings/logo', { method: 'POST', body: fd });
  },
  deleteLogo: () => request<PublicOrgSettings>('/api/settings/logo', { method: 'DELETE' }),

  // Auth
  login: (username: string, password: string) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  register: (payload: {
    username: string;
    password: string;
    fullName: string;
    fullNameGenitive?: string;
    position: string;
    department: string;
    category: string;
    employeeNumber?: string;
    phone: string;
    email: string;
  }) =>
    request<RegisterResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<UserDto>('/api/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Templates
  getTemplates: (includeUnpublished = false) =>
    request<FormTemplateDto[]>(`/api/templates?includeUnpublished=${includeUnpublished}`),
  getTemplate: (id: number) => request<FormTemplateDto>(`/api/templates/${id}`),
  createTemplate: (payload: SaveFormTemplateRequest) =>
    request<FormTemplateDto>('/api/templates', { method: 'POST', body: JSON.stringify(payload) }),
  updateTemplate: (id: number, payload: SaveFormTemplateRequest) =>
    request<FormTemplateDto>(`/api/templates/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  cloneTemplate: (id: number) =>
    request<FormTemplateDto>(`/api/templates/${id}/clone`, { method: 'POST' }),
  deleteTemplate: (id: number) =>
    request<{ message: string; archived: boolean }>(`/api/templates/${id}`, { method: 'DELETE' }),

  // Statements
  getStats: () => request<DashboardStats>('/api/statements/stats'),
  previewStatementPdf: (templateId: number, values: Record<string, string | null>) =>
    requestBlob('/api/statements/preview-pdf', {
      method: 'POST',
      body: JSON.stringify({ templateId, values }),
    }),
  createStatement: (templateId: number, values: Record<string, string | null>) =>
    request<StatementDto>('/api/statements', {
      method: 'POST',
      body: JSON.stringify({ templateId, values }),
    }),
  getMyStatements: (params?: { search?: string; templateId?: string; status?: string; dateFrom?: string; dateTo?: string }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.templateId) q.set('templateId', params.templateId);
    if (params?.status) q.set('status', params.status);
    if (params?.dateFrom) q.set('dateFrom', params.dateFrom);
    if (params?.dateTo) q.set('dateTo', params.dateTo);
    return request<StatementDto[]>(`/api/statements/my?${q.toString()}`);
  },
  getAllStatements: (params?: { search?: string; templateId?: string; status?: string; dateFrom?: string; dateTo?: string }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.templateId) q.set('templateId', params.templateId);
    if (params?.status) q.set('status', params.status);
    if (params?.dateFrom) q.set('dateFrom', params.dateFrom);
    if (params?.dateTo) q.set('dateTo', params.dateTo);
    return request<StatementDto[]>(`/api/statements?${q.toString()}`);
  },
  updateStatementStatus: (id: number, status: string, adminComment?: string) =>
    request<StatementDto>(`/api/statements/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, adminComment }),
    }),
  fetchStatementPdfBlob: (id: number, download = false) =>
    requestBlob(`/api/statements/${id}/pdf?download=${download}`),
  fetchStatementDocxBlob: (id: number) =>
    requestBlob(`/api/statements/${id}/docx`),

  // Profile change requests
  getMyProfileRequests: () => request<ProfileChangeRequestDto[]>('/api/profile-requests/my'),
  createProfileRequest: (payload: {
    requestedFullName?: string;
    requestedFullNameGenitive?: string;
    requestedPosition?: string;
    requestedDepartment?: string;
    requestedCategory?: string;
    requestedEmployeeNumber?: string;
    requestedPhone?: string;
    requestedEmail?: string;
    reason: string;
  }) =>
    request<ProfileChangeRequestDto>('/api/profile-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAllProfileRequests: (status?: string) =>
    request<ProfileChangeRequestDto[]>(`/api/profile-requests${status ? `?status=${status}` : ''}`),
  reviewProfileRequest: (id: number, approve: boolean, reviewComment?: string) =>
    request<ProfileChangeRequestDto>(`/api/profile-requests/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ approve, reviewComment }),
    }),

  // Admin users
  getAdminUsers: (params?: { search?: string; role?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.role) q.set('role', params.role);
    if (params?.status) q.set('status', params.status);
    return request<UserDto[]>(`/api/admin/users?${q.toString()}`);
  },
  createAdminUser: (payload: Record<string, unknown>) =>
    request<UserDto>('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdminUser: (id: number, payload: Record<string, unknown>) =>
    request<UserDto>(`/api/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  approveAdminUser: (id: number) =>
    request<UserDto>(`/api/admin/users/${id}/approve`, { method: 'POST' }),
  deleteAdminUser: (id: number) =>
    request<{ message: string; blocked: boolean }>(`/api/admin/users/${id}`, { method: 'DELETE' }),
};

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
