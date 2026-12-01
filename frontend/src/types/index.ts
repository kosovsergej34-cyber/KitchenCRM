// Типы для API Kitchen CRM

export type UserRole = 'ADMIN' | 'MANAGER' | 'DESIGNER' | 'MEASURER' | 'INSTALLER' | 'ACCOUNTANT';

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
  | 'CREATED' | 'MEASURED' | 'DESIGNED' | 'CALCULATED' | 'CONTRACTED'
  | 'PRODUCTION' | 'DELIVERY' | 'INSTALLATION' | 'COMPLETED' | 'WARRANTY' | 'CLOSED';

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
  totalAmount: string;
  paidAmount: string;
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
  CREATED: 'Создан',
  MEASURED: 'Замер выполнен',
  DESIGNED: 'Проект готов',
  CALCULATED: 'Расчёт готов',
  CONTRACTED: 'Договор подписан',
  PRODUCTION: 'В производстве',
  DELIVERY: 'Доставка',
  INSTALLATION: 'Монтаж',
  COMPLETED: 'Завершён',
  WARRANTY: 'Гарантия',
  CLOSED: 'Закрыт',
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  CREATED: 'default',
  MEASURED: 'blue',
  DESIGNED: 'cyan',
  CALCULATED: 'geekblue',
  CONTRACTED: 'gold',
  PRODUCTION: 'orange',
  DELIVERY: 'lime',
  INSTALLATION: 'green',
  COMPLETED: 'volcano',
  WARRANTY: 'purple',
  CLOSED: 'magenta',
};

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
