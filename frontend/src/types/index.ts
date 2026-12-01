// Типы для API Kitchen CRM

export type UserRole = 'OWNER' | 'MANAGER' | 'DESIGNER' | 'MEASURER' | 'INSTALLER' | 'ACCOUNTANT' | 'PRODUCTION';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: { userId: string; email: string; role: UserRole };
}

export interface Client {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  source: string;
  status: string;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { orders: number };
  orders?: Order[];
  interactions?: Interaction[];
}

export interface Interaction {
  id: string;
  type: string;
  direction: string;
  subject: string;
  description?: string | null;
  createdAt: string;
}

export type OrderStatus =
  | 'NEW_REQUEST' | 'FIRST_CONTACT' | 'QUALIFICATION' | 'PRELIMINARY_CALC'
  | 'MEASUREMENT_SCHEDULED' | 'MEASUREMENT_DONE' | 'DESIGNING' | 'DESIGN_REVIEW'
  | 'CALC_APPROVED' | 'CONTRACT' | 'PREPAYMENT' | 'PRODUCTION_PREP'
  | 'PRODUCTION_ACCEPTED' | 'MANUFACTURING' | 'READY' | 'DELIVERY'
  | 'INSTALLATION' | 'ACCEPTANCE' | 'CLOSING' | 'WARRANTY'
  | 'CANCELLED';

export interface OrderItem {
  id: string;
  name: string;
  specification: Record<string, unknown>;
  quantity: number;
  unitPrice: string;
}

export interface Order {
  id: string;
  number: string;
  clientId: string;
  status: OrderStatus;
  managerId?: string | null;
  title?: string;
  totalAmount: string;
  paidAmount: string;
  costAmount?: string;
  plannedDate?: string;
  createdAt: string;
  updatedAt: string;
  client?: { id: string; firstName: string; lastName: string; phone: string; email?: string | null; address?: string | null };
  manager?: { id: string; firstName: string; lastName: string };
  items?: OrderItem[];
}

export interface PaginatedResponse<T> {
  data: T[];
  error: boolean;
  message: null;
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  data: T;
  error: boolean;
  message: string | null;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  NEW_REQUEST: 'Новая заявка',
  FIRST_CONTACT: 'Первичный контакт',
  QUALIFICATION: 'Квалификация',
  PRELIMINARY_CALC: 'Предварительный расчёт',
  MEASUREMENT_SCHEDULED: 'Замер запланирован',
  MEASUREMENT_DONE: 'Замер выполнен',
  DESIGNING: 'Проектирование',
  DESIGN_REVIEW: 'Проект на согласовании',
  CALC_APPROVED: 'Расчёт утверждён',
  CONTRACT: 'Договор',
  PREPAYMENT: 'Предоплата',
  PRODUCTION_PREP: 'Подготовка производства',
  PRODUCTION_ACCEPTED: 'У производства',
  MANUFACTURING: 'Изготовление',
  READY: 'Готовность',
  DELIVERY: 'Доставка',
  INSTALLATION: 'Монтаж',
  ACCEPTANCE: 'Приёмка',
  CLOSING: 'Закрытие',
  WARRANTY: 'Гарантия',
  CANCELLED: 'Отменён',
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  NEW_REQUEST: 'default',
  FIRST_CONTACT: 'blue',
  QUALIFICATION: 'blue',
  PRELIMINARY_CALC: 'cyan',
  MEASUREMENT_SCHEDULED: 'cyan',
  MEASUREMENT_DONE: 'cyan',
  DESIGNING: 'geekblue',
  DESIGN_REVIEW: 'gold',
  CALC_APPROVED: 'geekblue',
  CONTRACT: 'gold',
  PREPAYMENT: 'gold',
  PRODUCTION_PREP: 'orange',
  PRODUCTION_ACCEPTED: 'orange',
  MANUFACTURING: 'orange',
  READY: 'green',
  DELIVERY: 'lime',
  INSTALLATION: 'green',
  ACCEPTANCE: 'volcano',
  CLOSING: 'volcano',
  WARRANTY: 'purple',
  CANCELLED: 'red',
};

// Полный список статусов по порядку (для timeline)
export const ORDER_STATUS_FLOW: OrderStatus[] = [
  'NEW_REQUEST', 'FIRST_CONTACT', 'QUALIFICATION', 'PRELIMINARY_CALC',
  'MEASUREMENT_SCHEDULED', 'MEASUREMENT_DONE', 'DESIGNING', 'DESIGN_REVIEW',
  'CALC_APPROVED', 'CONTRACT', 'PREPAYMENT', 'PRODUCTION_PREP',
  'PRODUCTION_ACCEPTED', 'MANUFACTURING', 'READY', 'DELIVERY',
  'INSTALLATION', 'ACCEPTANCE', 'CLOSING', 'WARRANTY',
];

export const CLIENT_SOURCE_LABELS: Record<string, string> = {
  WEBSITE: 'Сайт',
  ADVERTISING: 'Реклама',
  REFERRAL: 'По рекомендации',
  WALK_IN: 'Офис',
  CALL: 'Звонок',
  OTHER: 'Другое',
};

export const CLIENT_STATUS_LABELS: Record<string, string> = {
  NEW: 'Новый',
  ACTIVE: 'Активный',
  ARCHIVED: 'Архив',
};
