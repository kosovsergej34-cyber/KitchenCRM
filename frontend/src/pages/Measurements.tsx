import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Table, Card, Input, Tag, Typography, Space } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Запланирован', IN_PROGRESS: 'Идёт', COMPLETED: 'Завершён', CANCELLED: 'Отменён',
};
const STATUS_COLORS: Record<string, string> = {
  SCHEDULED: 'blue', IN_PROGRESS: 'orange', COMPLETED: 'green', CANCELLED: 'red',
};

export default function Measurements() {
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['measurements'],
    queryFn: async () => {
      const { data } = await api.get('/measurements', { params: { pageSize: 100 } });
      return data;
    },
  });

  const filtered = (data?.data || []).filter((m: any) =>
    !search ||
    m.order?.number?.toLowerCase().includes(search.toLowerCase()) ||
    m.order?.client?.firstName?.toLowerCase().includes(search.toLowerCase()) ||
    m.address?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Замеры</Title>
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
          ]}
        />
      </Card>
    </div>
  );
}
