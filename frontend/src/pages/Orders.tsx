import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Input, Button, Space, Tag, Typography, Modal, Form, Select, App } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { ordersApi, clientsApi } from '../api';
import { useNavigate } from 'react-router-dom';
import type { Order, OrderStatus } from '../types';
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from '../types';

const { Title } = Typography;

const fmtMoney = (v: string | number) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

export default function Orders() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data, isLoading } = useQuery({
    queryKey: ['orders', page, search],
    queryFn: () => ordersApi.list({ page, pageSize: 20, search }),
  });

  const { data: clientsData } = useQuery({
    queryKey: ['clients-for-orders'],
    queryFn: () => clientsApi.list({ pageSize: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: (v: { clientId: string }) => ordersApi.create(v.clientId),
    onSuccess: (order) => {
      message.success(`Заказ ${order.number} создан`);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setModalOpen(false);
      form.resetFields();
      navigate(`/orders/${order.id}`);
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const columns = [
    { title: 'Номер', dataIndex: 'number', key: 'number', render: (v: string) => <strong>{v}</strong> },
    {
      title: 'Клиент', key: 'client',
      render: (_: any, r: Order) => r.client ? `${r.client.firstName} ${r.client.lastName}` : '—',
    },
    { title: 'Телефон', key: 'phone', render: (_: any, r: Order) => r.client?.phone || '—' },
    {
      title: 'Статус', dataIndex: 'status', key: 'status',
      render: (v: OrderStatus) => <Tag color={ORDER_STATUS_COLORS[v]}>{ORDER_STATUS_LABELS[v]}</Tag>,
    },
    {
      title: 'Сумма', dataIndex: 'totalAmount', key: 'totalAmount', align: 'right' as const,
      render: (v: string) => fmtMoney(v),
    },
    {
      title: 'Оплачено', dataIndex: 'paidAmount', key: 'paidAmount', align: 'right' as const,
      render: (v: string) => <span style={{ color: Number(v) > 0 ? '#52c41a' : '#999' }}>{fmtMoney(v)}</span>,
    },
    {
      title: 'Менеджер', key: 'manager',
      render: (_: any, r: Order) => r.manager ? `${r.manager.firstName} ${r.manager.lastName}` : '—',
    },
  ];

  const clientOptions = (clientsData?.data || []).map((c) => ({
    value: c.id,
    label: `${c.firstName} ${c.lastName} — ${c.phone}`,
  }));

  return (
    <div className="orders-page">
      <Space wrap style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Все заказы</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
          Новый заказ
        </Button>
      </Space>
      <Card>
        <Input
          placeholder="Поиск по номеру, имени клиента, телефону..."
          prefix={<SearchOutlined />}
          allowClear
          style={{ width: 'min(100%, 420px)', marginBottom: 16 }}
          onPressEnter={(e) => { setPage(1); setSearch((e.target as HTMLInputElement).value); }}
        />
        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={data?.data || []}
          onRow={(r) => ({ onClick: () => navigate(`/orders/${r.id}`), style: { cursor: 'pointer' } })}
          columns={columns}
          scroll={{ x: 900 }}
          pagination={{
            current: page,
            pageSize: 20,
            total: data?.pagination?.total || 0,
            onChange: setPage,
          }}
        />
      </Card>

      <Modal
        title="Новый заказ"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
      >
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Form.Item name="clientId" label="Клиент" rules={[{ required: true, message: 'Выберите клиента' }]}>
            <Select options={clientOptions} placeholder="Выберите клиента" showSearch optionFilterProp="label" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
