import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Input, Tag, Typography, Space, Button, Modal, Form, Select, DatePicker, App } from 'antd';
import { SearchOutlined, PlusOutlined, CheckOutlined } from '@ant-design/icons';
import api from '../api/client';
import dayjs from 'dayjs';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Запланирован', IN_PROGRESS: 'Идёт', COMPLETED: 'Завершён', CANCELLED: 'Отменён',
};
const STATUS_COLORS: Record<string, string> = {
  SCHEDULED: 'blue', IN_PROGRESS: 'orange', COMPLETED: 'green', CANCELLED: 'red',
};

export default function Measurements() {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data, isLoading } = useQuery({
    queryKey: ['measurements'],
    queryFn: async () => {
      const { data } = await api.get('/measurements', { params: { pageSize: 100 } });
      return data;
    },
  });

  const { data: orders } = useQuery({
    queryKey: ['orders-for-measure'],
    queryFn: async () => {
      const { data } = await api.get('/orders', { params: { pageSize: 100 } });
      return data.data || [];
    },
  });

  const { data: users } = useQuery({
    queryKey: ['users-staff'],
    queryFn: async () => {
      const { data } = await api.get('/auth/users');
      return data.data || [];
    },
  });

  const createMutation = useMutation({
    mutationFn: (v: any) => api.post('/measurements', {
      orderId: v.orderId,
      measurerId: v.measurerId,
      scheduledAt: v.scheduledAt.toISOString(),
      address: v.address,
      notes: v.notes || undefined,
    }),
    onSuccess: () => {
      message.success('Замер назначен');
      queryClient.invalidateQueries({ queryKey: ['measurements'] });
      setModalOpen(false);
      form.resetFields();
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/measurements/${id}/complete`, {}),
    onSuccess: () => {
      message.success('Замер завершён — статус заказа обновлён');
      queryClient.invalidateQueries({ queryKey: ['measurements'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const filtered = (data?.data || []).filter((m: any) =>
    !search ||
    m.order?.number?.toLowerCase().includes(search.toLowerCase()) ||
    m.order?.client?.firstName?.toLowerCase().includes(search.toLowerCase()) ||
    m.address?.toLowerCase().includes(search.toLowerCase())
  );

  // Замерщики в начало списка, но выбрать можно любого сотрудника
  const measurerOptions = [...(users || [])]
    .sort((a: any, b: any) => (a.role === 'MEASURER' ? -1 : 0) - (b.role === 'MEASURER' ? -1 : 0))
    .map((u: any) => ({
      value: u.id,
      label: `${u.lastName} ${u.firstName}${u.role === 'MEASURER' ? ' (замерщик)' : ` (${u.role})`}`,
    }));

  const orderOptions = (orders || []).map((o: any) => ({
    value: o.id,
    label: `${o.number} — ${o.client?.firstName || ''} ${o.client?.lastName || ''}`,
  }));

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Замеры</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>Замер</Button>
      </Space>
      <Card>
        <Input
          placeholder="Поиск по заказу, клиенту, адресу..."
          prefix={<SearchOutlined />}
          allowClear
          style={{ width: 400, marginBottom: 16 }}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={filtered}
          pagination={{ pageSize: 20 }}
          columns={[
            {
              title: 'Заказ', key: 'order',
              render: (_: any, r: any) => r.order?.number || '—',
            },
            {
              title: 'Клиент', key: 'client',
              render: (_: any, r: any) => r.order?.client ? `${r.order.client.firstName} ${r.order.client.lastName}` : '—',
            },
            { title: 'Адрес', dataIndex: 'address', key: 'address', ellipsis: true },
            {
              title: 'Замерщик', key: 'measurer',
              render: (_: any, r: any) => r.measurer ? `${r.measurer.firstName} ${r.measurer.lastName}` : '—',
            },
            {
              title: 'Дата', dataIndex: 'scheduledAt', key: 'scheduledAt',
              render: (v: string) => new Date(v).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
            },
            {
              title: 'Статус', dataIndex: 'status', key: 'status',
              render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag>,
            },
            {
              title: 'Действия', key: 'actions',
              render: (_: any, r: any) => ['SCHEDULED', 'IN_PROGRESS'].includes(r.status) ? (
                <Button
                  size="small"
                  type="primary"
                  icon={<CheckOutlined />}
                  loading={completeMutation.isPending}
                  onClick={() => completeMutation.mutate(r.id)}
                >
                  Завершить
                </Button>
              ) : null,
            },
          ]}
        />
      </Card>

      <Modal
        title="Назначить замер"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Назначить"
      >
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true, message: 'Выберите заказ' }]}>
            <Select options={orderOptions} placeholder="Выберите заказ" showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="measurerId" label="Замерщик" rules={[{ required: true, message: 'Выберите замерщика' }]}>
            <Select options={measurerOptions} placeholder="Выберите сотрудника" showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="scheduledAt" label="Дата и время" rules={[{ required: true, message: 'Укажите дату' }]} initialValue={dayjs().add(1, 'day').hour(10).minute(0)}>
            <DatePicker showTime format="DD.MM.YYYY HH:mm" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="address" label="Адрес" rules={[{ required: true, message: 'Укажите адрес' }]}>
            <Input placeholder="г. Москва, ул. ..., д. ..., кв. ..." />
          </Form.Item>
          <Form.Item name="notes" label="Заметки">
            <Input.TextArea rows={2} placeholder="Домофон, этаж, пожелания..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
