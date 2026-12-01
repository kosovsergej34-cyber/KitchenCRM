import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Table, Card, Input, Tag, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = { DRAFT: 'Черновик', REVIEW: 'На согласовании', APPROVED: 'Утверждён', REJECTED: 'Отклонён' };
const STATUS_COLORS: Record<string, string> = { DRAFT: 'default', REVIEW: 'gold', APPROVED: 'green', REJECTED: 'red' };

export default function Designs() {
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['designs'],
    queryFn: async () => {
      const { data } = await api.get('/designs', { params: { pageSize: 100 } });
      return data;
    },
  });

  const filtered = (data?.data || []).filter((d: any) =>
    !search || d.order?.number?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Проектирование</Title>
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
              title: 'Файл', dataIndex: 'fileUrl', key: 'fileUrl',
              render: (v: string) => v ? <a href={v} target="_blank" rel="noreferrer">Открыть</a> : '—',
            },
            {
              title: 'Создан', dataIndex: 'createdAt', key: 'createdAt',
              render: (v: string) => new Date(v).toLocaleDateString('ru-RU'),
            },
          ]}
        />
      </Card>
    </div>
  );
}
