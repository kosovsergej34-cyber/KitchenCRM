import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs, Space, Button, Modal, Form, Select, DatePicker, Input, App } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import api from '../api/client';
import dayjs from 'dayjs';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = {
  QUEUED: 'В очереди', ACCEPTED: 'Принят', IN_PROGRESS: 'Изготовление',
  QUALITY_CHECK: 'Контроль', READY: 'Готов', SHIPPED: 'Отгружен',
};
const STATUS_COLORS: Record<string, string> = {
  QUEUED: 'default', ACCEPTED: 'blue', IN_PROGRESS: 'orange',
  QUALITY_CHECK: 'gold', READY: 'green', SHIPPED: 'purple',
};
const STATUS_ORDER = ['QUEUED', 'ACCEPTED', 'IN_PROGRESS', 'QUALITY_CHECK', 'READY', 'SHIPPED'];

export default function Production() {
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data: jobs, isLoading } = useQuery({
    queryKey: ['production-jobs'],
    queryFn: async () => (await api.get('/production/jobs', { params: { pageSize: 100 } })).data,
  });

  const { data: partners } = useQuery({
    queryKey: ['production-partners'],
    queryFn: async () => (await api.get('/production/partners')).data.data,
  });

  const { data: orders } = useQuery({
    queryKey: ['orders-for-production'],
    queryFn: async () => (await api.get('/orders', { params: { pageSize: 100 } })).data.data || [],
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['production-jobs'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  };

  const createMutation = useMutation({
    mutationFn: (v: any) => api.post('/production/jobs', {
      orderId: v.orderId,
      partnerId: v.partnerId || undefined,
      deadline: v.deadline.toISOString(),
      notes: v.notes || undefined,
    }),
    onSuccess: () => { message.success('Производственное задание создано'); refresh(); setModalOpen(false); form.resetFields(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/production/jobs/${id}/status`, { status }),
    onSuccess: (_d, v) => {
      message.success(v.status === 'SHIPPED' ? 'Отгружено — заказ переведён в «Доставка»' : `Статус: ${STATUS_LABELS[v.status]}`);
      refresh();
    },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const orderOptions = (orders || []).map((o: any) => ({
    value: o.id,
    label: `${o.number} — ${o.client?.firstName || ''} ${o.client?.lastName || ''}`,
  }));

  const partnerOptions = (partners || []).map((p: any) => ({ value: p.id, label: p.name }));

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Производство</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>Задание</Button>
      </Space>
      <Tabs items={[
        {
          key: 'jobs',
          label: 'Задания',
          children: (
            <Card>
              <Table
                rowKey="id"
                loading={isLoading}
                dataSource={jobs?.data || []}
                pagination={{ pageSize: 20 }}
                columns={[
                  { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
                  { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.order?.client ? `${r.order.client.firstName} ${r.order.client.lastName}` : '—' },
                  { title: 'Партнёр', key: 'partner', render: (_: any, r: any) => r.partner?.name || '—' },
                  { title: 'Дедлайн', dataIndex: 'deadline', key: 'deadline', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
                  { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
                  {
                    title: 'Сменить статус', key: 'actions', width: 190,
                    render: (_: any, r: any) => r.status !== 'SHIPPED' ? (
                      <Select
                        size="small"
                        style={{ width: 170 }}
                        placeholder="Новый статус"
                        value={undefined}
                        onChange={(status: string) => statusMutation.mutate({ id: r.id, status })}
                        options={STATUS_ORDER
                          .filter((s) => STATUS_ORDER.indexOf(s) > STATUS_ORDER.indexOf(r.status))
                          .map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
                      />
                    ) : null,
                  },
                ]}
              />
            </Card>
          ),
        },
        {
          key: 'partners',
          label: 'Партнёры',
          children: (
            <Card>
              <Table
                rowKey="id"
                dataSource={partners || []}
                pagination={false}
                columns={[
                  { title: 'Название', dataIndex: 'name', key: 'name' },
                  { title: 'Контакт', dataIndex: 'contactPerson', key: 'contactPerson' },
                  { title: 'Телефон', dataIndex: 'phone', key: 'phone' },
                  { title: 'Активен', dataIndex: 'isActive', key: 'isActive', render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? 'Да' : 'Нет'}</Tag> },
                ]}
              />
            </Card>
          ),
        },
      ]} />

      <Modal
        title="Производственное задание"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Создать"
      >
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true, message: 'Выберите заказ' }]}
            extra="Требуются подписанный договор и предоплата не менее 50%">
            <Select options={orderOptions} placeholder="Выберите заказ" showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="partnerId" label="Партнёр-производитель">
            <Select options={partnerOptions} placeholder="Выберите партнёра" allowClear />
          </Form.Item>
          <Form.Item name="deadline" label="Дедлайн" rules={[{ required: true, message: 'Укажите срок' }]}
            initialValue={dayjs().add(30, 'day')}>
            <DatePicker format="DD.MM.YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="notes" label="Заметки">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
