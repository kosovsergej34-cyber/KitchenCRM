import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Input, Button, Space, Tag, Modal, Form, Select, Typography, App } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { clientsApi } from '../api';
import { useNavigate } from 'react-router-dom';
import type { Client } from '../types';
import { CLIENT_SOURCE_LABELS, CLIENT_STATUS_LABELS } from '../types';

const { Title } = Typography;

const statusColors: Record<string, string> = { NEW: 'blue', ACTIVE: 'green', ARCHIVED: 'default' };

export default function Clients() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data, isLoading } = useQuery({
    queryKey: ['clients', page, search, statusFilter],
    queryFn: () => clientsApi.list({ page, pageSize: 20, search, status: statusFilter }),
  });

  const createMutation = useMutation({
    mutationFn: (data: Partial<Client>) => clientsApi.create(data),
    onSuccess: () => {
      message.success('Клиент создан');
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      setIsModalOpen(false);
      form.resetFields();
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const columns = [
    { title: 'Имя', dataIndex: 'firstName', key: 'firstName', render: (_: any, r: Client) => `${r.firstName} ${r.lastName}` },
    { title: 'Телефон', dataIndex: 'phone', key: 'phone' },
    { title: 'Email', dataIndex: 'email', key: 'email', render: (v: string) => v || '—' },
    {
      title: 'Источник',
      dataIndex: 'source',
      key: 'source',
      render: (v: string) => <Tag>{CLIENT_SOURCE_LABELS[v] || v}</Tag>,
    },
    {
      title: 'Статус',
      dataIndex: 'status',
      key: 'status',
      render: (v: string) => <Tag color={statusColors[v]}>{CLIENT_STATUS_LABELS[v] || v}</Tag>,
    },
    {
      title: 'Заказов',
      key: 'orders',
      dataIndex: ['_count', 'orders'],
      render: (v: number) => v || 0,
    },
  ];

  return (
    <div className="clients-page">
      <Space wrap style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Клиентская база</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsModalOpen(true)}>
          Новый клиент
        </Button>
      </Space>
      <Card className="clients-table-card">
        <Space wrap style={{ marginBottom: 16, width: '100%' }}>
          <Input
            placeholder="Поиск по имени, телефону..."
            prefix={<SearchOutlined />}
            allowClear
            style={{ width: 'min(100%, 300px)' }}
            onPressEnter={(e) => { setPage(1); setSearch((e.target as HTMLInputElement).value); }}
          />
          <Select
            placeholder="Статус"
            allowClear
            style={{ width: 150 }}
            onChange={(v) => { setPage(1); setStatusFilter(v); }}
            options={[
              { value: 'NEW', label: 'Новый' },
              { value: 'ACTIVE', label: 'Активный' },
              { value: 'ARCHIVED', label: 'Архив' },
            ]}
          />
        </Space>
        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={data?.data || []}
          onRow={(r) => ({ onClick: () => navigate(`/clients/${r.id}`), style: { cursor: 'pointer' } })}
          columns={columns}
          scroll={{ x: 760 }}
          pagination={{
            current: page,
            pageSize: 20,
            total: data?.pagination?.total || 0,
            onChange: setPage,
          }}
        />
      </Card>

      <Modal
        title="Новый клиент"
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(v) => createMutation.mutate(v)}
        >
          <Form.Item name="firstName" label="Имя" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="lastName" label="Фамилия" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="phone" label="Телефон" rules={[{ required: true }]}>
            <Input placeholder="+7 (999) 123-45-67" />
          </Form.Item>
          <Form.Item name="email" label="Email">
            <Input />
          </Form.Item>
          <Form.Item name="address" label="Адрес">
            <Input />
          </Form.Item>
          <Form.Item name="source" label="Источник" initialValue="OTHER">
            <Select
              options={Object.entries(CLIENT_SOURCE_LABELS).map(([value, label]) => ({ value, label }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
