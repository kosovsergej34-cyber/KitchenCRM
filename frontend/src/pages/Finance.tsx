import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs, Statistic, Row, Col, Button, Modal, Form, Input, InputNumber, Select, DatePicker, Space, App } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import api from '../api/client';
import { financeApi } from '../api';
import dayjs from 'dayjs';

const { Title } = Typography;

const TYPE_LABELS: Record<string, string> = { PREPAYMENT: 'Предоплата', MILESTONE: 'Этап', FINAL: 'Финал', REFUND: 'Возврат' };
const METHOD_LABELS: Record<string, string> = { CASH: 'Наличные', CARD: 'Карта', TRANSFER: 'Перевод' };
const STATUS_LABELS: Record<string, string> = { PENDING: 'Ожидание', COMPLETED: 'Завершён', FAILED: 'Ошибка' };
const STATUS_COLORS: Record<string, string> = { PENDING: 'gold', COMPLETED: 'green', FAILED: 'red' };
const INV_STATUS_LABELS: Record<string, string> = { ISSUED: 'Выставлен', PAID: 'Оплачен', CANCELLED: 'Отменён' };
const INV_STATUS_COLORS: Record<string, string> = { ISSUED: 'blue', PAID: 'green', CANCELLED: 'red' };

const fmtMoney = (v: number | string) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

export default function Finance() {
  const [search, setSearch] = useState('');
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [payForm] = Form.useForm();
  const [invForm] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data: summary } = useQuery({
    queryKey: ['finance-summary'],
    queryFn: async () => { const { data } = await api.get('/finance/summary'); return data.data; },
  });

  const { data: payments, isLoading } = useQuery({
    queryKey: ['payments'],
    queryFn: async () => { const { data } = await api.get('/finance/payments', { params: { pageSize: 100 } }); return data; },
  });

  const { data: invoices } = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => { const { data } = await api.get('/finance/invoices', { params: { pageSize: 100 } }); return data; },
  });

  const { data: ordersData } = useQuery({
    queryKey: ['orders-for-finance'],
    queryFn: async () => { const { data } = await api.get('/orders', { params: { pageSize: 100 } }); return data; },
  });

  const payMutation = useMutation({
    mutationFn: (v: any) => financeApi.createPayment({
      orderId: v.orderId,
      amount: v.amount,
      type: v.type,
      method: v.method,
    }),
    onSuccess: () => {
      message.success('Платёж создан');
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['finance-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-finance-summary'] });
      setPayModalOpen(false);
      payForm.resetFields();
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const confirmMutation = useMutation({
    mutationFn: (id: string) => financeApi.updatePayment(id, { status: 'COMPLETED', paidAt: new Date().toISOString() }),
    onSuccess: () => {
      message.success('Платёж подтверждён — оплата по заказу пересчитана');
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['finance-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-finance-summary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-orders'] });
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const invMutation = useMutation({
    mutationFn: (v: any) => financeApi.createInvoice({
      orderId: v.orderId,
      amount: v.amount,
      dueDate: v.dueDate.toISOString(),
    }),
    onSuccess: () => {
      message.success('Счёт выставлен');
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setInvModalOpen(false);
      invForm.resetFields();
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const filteredPayments = (payments?.data || []).filter((p: any) =>
    !search || p.order?.number?.toLowerCase().includes(search.toLowerCase())
  );

  const orderOptions = (ordersData?.data || []).map((o: any) => ({
    value: o.id,
    label: `${o.number} — ${o.client?.firstName || ''} ${o.client?.lastName || ''}`,
  }));

  return (
    <div className="finance-page">
      <Space wrap style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Финансы</Title>
        <Space wrap>
          <Button icon={<PlusOutlined />} onClick={() => setPayModalOpen(true)}>Платёж</Button>
          <Button icon={<PlusOutlined />} onClick={() => setInvModalOpen(true)}>Счёт</Button>
        </Space>
      </Space>

      <Row gutter={[12, 12]} className="finance-summary-grid" style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} xl={6}><Card className="finance-summary-card"><Statistic title="Поступления" value={fmtMoney(summary?.totalReceipts || 0)} valueStyle={{ color: '#527b59' }} /></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card className="finance-summary-card"><Statistic title="Возвраты" value={fmtMoney(summary?.totalRefunds || 0)} valueStyle={{ color: '#ad8651' }} /></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card className="finance-summary-card"><Statistic title="Платежей" value={summary?.paymentsCount || 0} /></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card className="finance-summary-card"><Statistic title="Дебиторка" value={fmtMoney(summary?.debtorsAmount || 0)} valueStyle={{ color: '#b45d56' }} /></Card></Col>
      </Row>

      <Tabs items={[
        {
          key: 'payments',
          label: 'Платежи',
          children: (
            <Card>
              <Input placeholder="Поиск по заказу..." prefix={<SearchOutlined />} allowClear style={{ width: 'min(100%, 300px)', marginBottom: 16 }} onChange={(e) => setSearch(e.target.value)} />
              <Table
                rowKey="id"
                loading={isLoading}
                scroll={{ x: 920 }}
                dataSource={filteredPayments}
                pagination={{ pageSize: 20 }}
                columns={[
                  { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
                  { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.order?.client ? `${r.order.client.firstName} ${r.order.client.lastName}` : '—' },
                  { title: 'Сумма', dataIndex: 'amount', key: 'amount', align: 'right' as const, render: (v: string) => fmtMoney(v) },
                  { title: 'Тип', dataIndex: 'type', key: 'type', render: (v: string) => <Tag>{TYPE_LABELS[v] || v}</Tag> },
                  { title: 'Способ', dataIndex: 'method', key: 'method', render: (v: string) => METHOD_LABELS[v] || v },
                  { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
                  { title: 'Дата', dataIndex: 'paidAt', key: 'paidAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
                  {
                    title: 'Действия', key: 'actions',
                    render: (_: any, r: any) => r.status === 'PENDING' ? (
                      <Button size="small" type="primary" loading={confirmMutation.isPending} onClick={() => confirmMutation.mutate(r.id)}>
                        Подтвердить
                      </Button>
                    ) : null,
                  },
                ]}
              />
            </Card>
          ),
        },
        {
          key: 'invoices',
          label: 'Счета',
          children: (
            <Card>
              <Table
                rowKey="id"
                scroll={{ x: 640 }}
                dataSource={invoices?.data || []}
                pagination={{ pageSize: 20 }}
                columns={[
                  { title: 'Номер', dataIndex: 'number', key: 'number', render: (v: string) => <strong>{v}</strong> },
                  { title: 'Сумма', dataIndex: 'amount', key: 'amount', align: 'right' as const, render: (v: string) => fmtMoney(v) },
                  { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={INV_STATUS_COLORS[v]}>{INV_STATUS_LABELS[v] || v}</Tag> },
                  { title: 'Срок оплаты', dataIndex: 'dueDate', key: 'dueDate', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
                ]}
              />
            </Card>
          ),
        },
      ]} />

      <Modal title="Новый платёж" open={payModalOpen} onCancel={() => setPayModalOpen(false)} onOk={() => payForm.submit()} confirmLoading={payMutation.isPending}>
        <Form form={payForm} layout="vertical" onFinish={(v) => payMutation.mutate(v)}>
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true }]}>
            <Select options={orderOptions} placeholder="Выберите заказ" />
          </Form.Item>
          <Form.Item name="amount" label="Сумма (₽)" rules={[{ required: true }]}>
            <InputNumber min={0.01} style={{ width: '100%' }} placeholder="100000" />
          </Form.Item>
          <Form.Item name="type" label="Тип платежа" rules={[{ required: true }]} initialValue="PREPAYMENT">
            <Select options={Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          <Form.Item name="method" label="Способ оплаты" rules={[{ required: true }]} initialValue="CARD">
            <Select options={Object.entries(METHOD_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="Новый счёт" open={invModalOpen} onCancel={() => setInvModalOpen(false)} onOk={() => invForm.submit()} confirmLoading={invMutation.isPending}>
        <Form form={invForm} layout="vertical" onFinish={(v) => invMutation.mutate(v)}>
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true }]}>
            <Select options={orderOptions} placeholder="Выберите заказ" />
          </Form.Item>
          <Form.Item name="amount" label="Сумма (₽)" rules={[{ required: true }]}>
            <InputNumber min={0.01} style={{ width: '100%' }} placeholder="50000" />
          </Form.Item>
          <Form.Item name="dueDate" label="Срок оплаты" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} format="DD.MM.YYYY" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
