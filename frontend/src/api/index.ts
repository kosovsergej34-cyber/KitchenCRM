import api from './client';
import type { Client, Order, PaginatedResponse } from '../types';

export const clientsApi = {
  async list(params?: { page?: number; pageSize?: number; search?: string; status?: string }) {
    const { data } = await api.get('/clients', { params });
    return data as PaginatedResponse<Client>;
  },

  async getById(id: string) {
    const { data } = await api.get(`/clients/${id}`);
    return data.data as Client;
  },

  async create(data: Partial<Client>) {
    const res = await api.post('/clients', data);
    return res.data.data as Client;
  },

  async update(id: string, data: Partial<Client>) {
    const res = await api.patch(`/clients/${id}`, data);
    return res.data.data as Client;
  },

  async archive(id: string) {
    const res = await api.delete(`/clients/${id}`);
    return res.data.data as Client;
  },
};

export const ordersApi = {
  async list(params?: { page?: number; pageSize?: number; status?: string; search?: string }) {
    const { data } = await api.get('/orders', { params });
    return data as PaginatedResponse<Order>;
  },

  async getById(id: string) {
    const { data } = await api.get(`/orders/${id}`);
    return data.data as Order;
  },

  async create(clientId: string, managerId?: string) {
    const res = await api.post('/orders', { clientId, managerId });
    return res.data.data as Order;
  },

  async updateStatus(id: string, status: string) {
    const res = await api.patch(`/orders/${id}/status`, { status });
    return res.data.data as Order;
  },

  async addItem(orderId: string, data: { name: string; specification: Record<string, unknown>; quantity: number; unitPrice: number }) {
    const res = await api.post(`/orders/${orderId}/items`, data);
    return res.data.data;
  },
};

export const analyticsApi = {
  async dashboard(from?: string, to?: string) {
    const { data } = await api.get('/analytics/dashboard', { params: { from, to } });
    return data.data;
  },
};

export const financeApi = {
  async createPayment(data: { orderId: string; amount: number; type: string; method: string }) {
    const res = await api.post('/finance/payments', data);
    return res.data.data;
  },
  async createInvoice(data: { orderId: string; amount: number; dueDate: string }) {
    const res = await api.post('/finance/invoices', data);
    return res.data.data;
  },
  async updatePayment(id: string, data: { status?: string; paidAt?: string }) {
    const res = await api.patch(`/finance/payments/${id}`, data);
    return res.data.data;
  },
};

export const measurementApi = {
  async create(data: { orderId: string; measurerId: string; scheduledAt: string; address: string; notes?: string }) {
    const res = await api.post('/measurements', data);
    return res.data.data;
  },
};

export const productionApi = {
  async createJob(data: { orderId: string; partnerId?: string; deadline: string; notes?: string }) {
    const res = await api.post('/production/jobs', data);
    return res.data.data;
  },
  async createPartner(data: { name: string; contactPerson: string; phone: string; email?: string }) {
    const res = await api.post('/production/partners', data);
    return res.data.data;
  },
};
