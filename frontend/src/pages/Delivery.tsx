import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs, Space, Button, Modal, Form, Select, DatePicker, Input, App, Popconfirm } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import api from '../api/client';
import dayjs from 'dayjs';

const { Title } = Typography;

const DELIVERY_LABELS: Record<string, string> = { PLANNED: 'Запланирована', IN_TRANSIT: 'В пути', DELIVERED: 'Доставлена', FAILED: 'Не удалась' };
const DELIVERY_COLORS: Record<string, string> = { PLANNED: 'blue', IN_TRANSIT: 'orange', DELIVERED: 'green', FAILED: 'red' };
const INST_LABELS: Record<string, string> = { PLANNED: 'Запланирован', IN_PROGRESS: 'Идёт', COMPLETED: 'Завершён', ISSUES: 'Проблемы' };
const INST_COLORS: Record<string, string> = { PLANNED: 'blue', IN_PROGRESS: 'orange', COMPLETED: 'green', ISSUES: 'red' };

export default function Delivery() {
  const [delModal, setDelModal] = useState(false);
  const [instModal, setInstModal] = useState(false);
  const [delForm] = Form.useForm();
  const [instForm] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data: deliveries } = useQuery({
    queryKey: ['deliveries'],
    queryFn: async () => (await api.get('/deliveries', { params: { pageSize: 100 } })).data,
  });

  const { data: installations } = useQuery({
    queryKey: ['installations'],
    queryFn: async () => (await api.get('/installations', { params: { pageSize: 100 } })).data,
  });

  const { data: orders } = useQuery({
    queryKey: ['orders-for-delivery'],
    queryFn: async () => (await api.get('/orders', { params: { pageSize: 100 } })).data.data || [],
  });

  const { data: users } = useQuery({
    queryKey: ['users-staff'],
    queryFn: async () => (await api.get('/auth/users')).data.data || [],
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['deliveries'] });
    queryClient.invalidateQueries({ queryKey: ['installations'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  };

  const createDelivery = useMutation({
    mutationFn: (v: any) => api.post('/deliveries', {
      orderId: v.orderId, address: v.address,
      scheduledAt: v.scheduledAt.toISOString(),
      driverName: v.driverName || undefined, vehiclePlate: v.vehiclePlate || undefined,
    }),
    onSuccess: () => { message.success('Доставка запланирована'); refresh(); setDelModal(false); delForm.resetFields(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const deliveryStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/deliveries/${id}/status`, { status }),
    onSuccess: (_d, v) => {
      message.success(v.status === 'DELIVERED' ? 'Доставлено — заказ переведён в «Монтаж»' : `Доставка: ${DELIVERY_LABELS[v.status]}`);
      refresh();
    },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const createInstallation = useMutation({
    mutationFn: (v: any) => api.post('/installations', {
      orderId: v.orderId, teamLeadId: v.teamLeadId, address: v.address,
      scheduledAt: v.scheduledAt.toISOString(),
    }),
    onSuccess: () => { message.success('Монтаж запланирован'); refresh(); setInstModal(false); instForm.resetFields(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const installationStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/installations/${id}/status`, { status }),
    onSuccess: (_d, v) => {
      message.success(v.status === 'COMPLETED' ? 'Монтаж завершён — заказ переведён в «Приёмка»' : `Монтаж: ${INST_LABELS[v.status]}`);
      refresh();
    },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const orderOptions = (orders || []).map((o: any) => ({
    value: o.id,
    label: `${o.number} — ${o.client?.firstName || ''} ${o.client?.lastName || ''}`,
  }));

  const installerOptions = [...(users || [])]
    .sort((a: any, b: any) => (a.role === 'INSTALLER' ? -1 : 0) - (b.role === 'INSTALLER' ? -1 : 0))
    .map((u: any) => ({ value: u.id, label: `${u.lastName} ${u.firstName}${u.role === 'INSTALLER' ? ' (монтажник)' : ` (${u.role})`}` }));

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Доставка и монтаж</Title>
        <Space>
          <Button icon={<PlusOutlined />} onClick={() => setDelModal(true)}>Доставка</Button>
          <Button icon={<PlusOutlined />} onClick={() => setInstModal(true)}>Монтаж</Button>
        </Space>
      </Space>
      <Tabs items={[
        {
          key: 'delivery',
          label: 'Доставка',
          children: (
            <Card>
              <Table
                rowKey="id"
                dataSource={deliveries?.data || []}
                pagination={{ pageSize: 20 }}
                columns={[
                  { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
                  { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.order?.client ? `${r.order.client.firstName} ${r.order.client.lastName}` : '—' },
                  { title: 'Адрес', dataIndex: 'address', key: 'address', ellipsis: true },
                  { title: 'Водитель', dataIndex: 'driverName', key: 'driverName', render: (v: string) => v || '—' },
                  { title: 'Дата', dataIndex: 'scheduledAt', key: 'scheduledAt', render: (v: string) => new Date(v).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) },
                  { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={DELIVERY_COLORS[v]}>{DELIVERY_LABELS[v] || v}</Tag> },
                  {
                    title: 'Действия', key: 'actions',
                    render: (_: any, r: any) => (
                      <Space>
                        {r.status === 'PLANNED' && (
                          <Button size="small" onClick={() => deliveryStatus.mutate({ id: r.id, status: 'IN_TRANSIT' })}>В пути</Button>
                        )}
                        {['PLANNED', 'IN_TRANSIT'].includes(r.status) && (
                          <Popconfirm title="Доставлено? Заказ перейдёт в «Монтаж»." onConfirm={() => deliveryStatus.mutate({ id: r.id, status: 'DELIVERED' })}>
                            <Button size="small" type="primary">Доставлено</Button>
                          </Popconfirm>
                        )}
                      </Space>
                    ),
                  },
                ]}
              />
            </Card>
          ),
        },
        {
          key: 'installation',
          label: 'Монтаж',
          children: (
            <Card>
              <Table
                rowKey="id"
                dataSource={installations?.data || []}
                pagination={{ pageSize: 20 }}
                columns={[
                  { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
                  { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.order?.client ? `${r.order.client.firstName} ${r.order.client.lastName}` : '—' },
                  { title: 'Адрес', dataIndex: 'address', key: 'address', ellipsis: true },
                  { title: 'Бригадир', key: 'teamLead', render: (_: any, r: any) => r.teamLead ? `${r.teamLead.firstName} ${r.teamLead.lastName}` : '—' },
                  { title: 'Дата', dataIndex: 'scheduledAt', key: 'scheduledAt', render: (v: string) => new Date(v).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) },
                  { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={INST_COLORS[v]}>{INST_LABELS[v] || v}</Tag> },
                  {
                    title: 'Действия', key: 'actions',
                    render: (_: any, r: any) => (
                      <Space>
                        {r.status === 'PLANNED' && (
                          <Button size="small" onClick={() => installationStatus.mutate({ id: r.id, status: 'IN_PROGRESS' })}>Начат</Button>
                        )}
                        {['PLANNED', 'IN_PROGRESS'].includes(r.status) && (
                          <Popconfirm title="Монтаж завершён? Заказ перейдёт в «Приёмка»." onConfirm={() => installationStatus.mutate({ id: r.id, status: 'COMPLETED' })}>
                            <Button size="small" type="primary">Завершён</Button>
                          </Popconfirm>
                        )}
                      </Space>
                    ),
                  },
                ]}
              />
            </Card>
          ),
        },
      ]} />

      <Modal title="Запланировать доставку" open={delModal} onCancel={() => setDelModal(false)}
        onOk={() => delForm.submit()} confirmLoading={createDelivery.isPending} okText="Создать">
        <Form form={delForm} layout="vertical" onFinish={(v) => createDelivery.mutate(v)}>
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true, message: 'Выберите заказ' }]}>
            <Select options={orderOptions} placeholder="Выберите заказ" showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="address" label="Адрес" rules={[{ required: true, message: 'Укажите адрес' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="scheduledAt" label="Дата и время" rules={[{ required: true }]} initialValue={dayjs().add(1, 'day').hour(10).minute(0)}>
            <DatePicker showTime format="DD.MM.YYYY HH:mm" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="driverName" label="Водитель"><Input /></Form.Item>
          <Form.Item name="vehiclePlate" label="Номер машины"><Input /></Form.Item>
        </Form>
      </Modal>

      <Modal title="Запланировать монтаж" open={instModal} onCancel={() => setInstModal(false)}
        onOk={() => instForm.submit()} confirmLoading={createInstallation.isPending} okText="Создать">
        <Form form={instForm} layout="vertical" onFinish={(v) => createInstallation.mutate(v)}>
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true, message: 'Выберите заказ' }]}>
            <Select options={orderOptions} placeholder="Выберите заказ" showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="teamLeadId" label="Бригадир" rules={[{ required: true, message: 'Выберите бригадира' }]}>
            <Select options={installerOptions} placeholder="Выберите сотрудника" showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="address" label="Адрес" rules={[{ required: true, message: 'Укажите адрес' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="scheduledAt" label="Дата и время" rules={[{ required: true }]} initialValue={dayjs().add(2, 'day').hour(10).minute(0)}>
            <DatePicker showTime format="DD.MM.YYYY HH:mm" style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
