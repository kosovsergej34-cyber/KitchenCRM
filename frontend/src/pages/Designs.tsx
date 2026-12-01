import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Input, Tag, Typography, Space, Button, Modal, Form, Select, App, Popconfirm } from 'antd';
import { SearchOutlined, PlusOutlined } from '@ant-design/icons';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = { DRAFT: 'Черновик', REVIEW: 'На согласовании', APPROVED: 'Утверждён', REJECTED: 'Отклонён' };
const STATUS_COLORS: Record<string, string> = { DRAFT: 'default', REVIEW: 'gold', APPROVED: 'green', REJECTED: 'red' };

export default function Designs() {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data, isLoading } = useQuery({
    queryKey: ['designs'],
    queryFn: async () => {
      const { data } = await api.get('/designs', { params: { pageSize: 100 } });
      return data;
    },
  });

  const { data: orders } = useQuery({
    queryKey: ['orders-for-design'],
    queryFn: async () => (await api.get('/orders', { params: { pageSize: 100 } })).data.data || [],
  });

  const { data: users } = useQuery({
    queryKey: ['users-staff'],
    queryFn: async () => (await api.get('/auth/users')).data.data || [],
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['designs'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  };

  const createMutation = useMutation({
    mutationFn: (v: any) => api.post('/designs', { orderId: v.orderId, designerId: v.designerId }),
    onSuccess: () => { message.success('Проект создан (v1, черновик)'); refresh(); setModalOpen(false); form.resetFields(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/designs/${id}/status`, { status }),
    onSuccess: (_d, v) => { message.success(`Статус проекта: ${STATUS_LABELS[v.status]}`); refresh(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const filtered = (data?.data || []).filter((d: any) =>
    !search || d.order?.number?.toLowerCase().includes(search.toLowerCase())
  );

  const designerOptions = [...(users || [])]
    .sort((a: any, b: any) => (a.role === 'DESIGNER' ? -1 : 0) - (b.role === 'DESIGNER' ? -1 : 0))
    .map((u: any) => ({ value: u.id, label: `${u.lastName} ${u.firstName}${u.role === 'DESIGNER' ? ' (дизайнер)' : ` (${u.role})`}` }));

  const orderOptions = (orders || []).map((o: any) => ({
    value: o.id,
    label: `${o.number} — ${o.client?.firstName || ''} ${o.client?.lastName || ''}`,
  }));

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Проектирование</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>Проект</Button>
      </Space>
      <Card>
        <Input
          placeholder="Поиск по номеру заказа..."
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
            { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
            { title: 'Версия', dataIndex: 'version', key: 'version', render: (v: number) => `v${v}` },
            {
              title: 'Дизайнер', key: 'designer',
              render: (_: any, r: any) => r.designer ? `${r.designer.firstName} ${r.designer.lastName}` : '—',
            },
            {
              title: 'Статус', dataIndex: 'status', key: 'status',
              render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag>,
            },
            {
              title: 'Создан', dataIndex: 'createdAt', key: 'createdAt',
              render: (v: string) => new Date(v).toLocaleDateString('ru-RU'),
            },
            {
              title: 'Действия', key: 'actions',
              render: (_: any, r: any) => (
                <Space>
                  {r.status === 'DRAFT' && (
                    <Button size="small" onClick={() => statusMutation.mutate({ id: r.id, status: 'REVIEW' })}>
                      На согласование
                    </Button>
                  )}
                  {r.status === 'REVIEW' && (
                    <>
                      <Popconfirm title="Утвердить проект? Заказ перейдёт на следующий этап." onConfirm={() => statusMutation.mutate({ id: r.id, status: 'APPROVED' })}>
                        <Button size="small" type="primary">Утвердить</Button>
                      </Popconfirm>
                      <Button size="small" danger onClick={() => statusMutation.mutate({ id: r.id, status: 'REJECTED' })}>
                        Отклонить
                      </Button>
                    </>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title="Новый проект"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Создать"
      >
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true, message: 'Выберите заказ' }]}>
            <Select options={orderOptions} placeholder="Выберите заказ" showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="designerId" label="Дизайнер" rules={[{ required: true, message: 'Выберите дизайнера' }]}>
            <Select options={designerOptions} placeholder="Выберите сотрудника" showSearch optionFilterProp="label" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
