export type UserRole = 'User' | 'Admin';
export type UserStatus = 'Active' | 'PendingApproval' | 'Blocked';
export type RegistrationMode = 'Open' | 'RequireApproval' | 'Disabled';
export type StatementStatus = 'Submitted' | 'InReview' | 'Approved' | 'Rejected';
export type ProfileRequestStatus = 'Pending' | 'Approved' | 'Rejected';
export type DocumentLayoutStyle = 'stb_angular' | 'stb_letterhead' | 'centered';

export interface UserDto {
  id: number;
  username: string;
  role: UserRole;
  status: UserStatus;
  fullName: string;
  fullNameGenitive?: string | null;
  position: string;
  department: string;
  category: string;
  employeeNumber?: string | null;
  phone: string;
  email: string;
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export interface RegisterResponse {
  requiresApproval: boolean;
  message: string;
  token?: string | null;
  user?: UserDto | null;
}

export interface PublicOrgSettings {
  shortName: string;
  fullName: string;
  fullNameBe: string;
  ministryRu: string;
  ministryBe: string;
  city: string;
  cityBe: string;
  address: string;
  addressBe: string;
  phone: string;
  email: string;
  website: string;
  unp: string;
  headTitle: string;
  headName: string;
  headSignatureName: string;
  primaryColor: string;
  accentColor: string;
  logoUrl?: string | null;
  registrationMode: RegistrationMode;
  documentFooterNote: string;
}

export type FieldType =
  | 'text'
  | 'textarea'
  | 'date'
  | 'select'
  | 'dependent_select'
  | 'radio'
  | 'checkbox'
  | 'auto';

export type RegexPreset = 'none' | 'phone' | 'email' | 'passport' | 'digits' | 'custom';

export interface TemplateFieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  autoSource?: string | null;
  step: number;
  width: 'full' | 'half';
  required: boolean;
  placeholder?: string | null;
  helpText?: string | null;
  defaultValue?: string | null;
  regexPattern?: string | null;
  regexPreset?: RegexPreset | string | null;
  validationMessage?: string | null;
  minLength?: number | null;
  maxLength?: number | null;
  dateNotBeforeField?: string | null;
  options?: string[] | null;
  parentFieldKey?: string | null;
  dependentOptions?: Record<string, string[]> | null;
  checkboxMode?: 'single' | 'multiple' | null;
  checkboxCheckedText?: string | null;
  checkboxUncheckedText?: string | null;
}

export interface FormTemplateDto {
  id: number;
  code: string;
  numberPrefix: string;
  nextSequenceNumber: number;
  title: string;
  category: string;
  description: string;
  icon: string;
  okudCode?: string | null;
  retentionPeriod?: string | null;
  layoutStyle: DocumentLayoutStyle;
  isPublished: boolean;
  sortOrder: number;
  useLetterhead: boolean;
  stepTitles: string[];
  fields: TemplateFieldDefinition[];
  leftHeaderTemplate: string;
  headerTemplate: string;
  titleTemplate: string;
  subtitleTemplate?: string | null;
  bodyTemplate: string;
  footerTemplate: string;
  statementsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaveFormTemplateRequest {
  code: string;
  numberPrefix: string;
  title: string;
  category: string;
  description: string;
  icon: string;
  okudCode?: string | null;
  retentionPeriod?: string | null;
  layoutStyle: DocumentLayoutStyle;
  isPublished: boolean;
  sortOrder: number;
  useLetterhead: boolean;
  stepTitles: string[];
  fields: TemplateFieldDefinition[];
  leftHeaderTemplate: string;
  headerTemplate: string;
  titleTemplate: string;
  subtitleTemplate?: string | null;
  bodyTemplate: string;
  footerTemplate: string;
}

export interface StatementDto {
  id: number;
  sequenceNumber: number;
  registrationNumber: string;
  templateId: number;
  templateTitle: string;
  templateCode: string;
  userId: number;
  authorFullName: string;
  authorPosition: string;
  authorDepartment: string;
  fieldValues: Record<string, string | null>;
  status: StatementStatus;
  adminComment?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileChangeRequestDto {
  id: number;
  userId: number;
  userFullName: string;
  username: string;
  currentPosition: string;
  currentDepartment: string;
  currentPhone: string;
  currentEmail: string;
  requestedFullName?: string | null;
  requestedFullNameGenitive?: string | null;
  requestedPosition?: string | null;
  requestedDepartment?: string | null;
  requestedCategory?: string | null;
  requestedEmployeeNumber?: string | null;
  requestedPhone?: string | null;
  requestedEmail?: string | null;
  reason: string;
  status: ProfileRequestStatus;
  reviewedByName?: string | null;
  reviewComment?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
}

export interface DashboardStats {
  totalStatements: number;
  myStatements: number;
  activeTemplates: number;
  pendingUsers: number;
  pendingProfileRequests: number;
  submittedStatements: number;
}
