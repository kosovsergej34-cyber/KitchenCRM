import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs } from 'antd';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = {
  QUEUED: 'В очереди', ACCEPTED: 'Принят', IN_PROGRESS: 'Изготовление',
  QUALITY_CHECK: 'Контроль', READY: 'Готов', SHIPPED: 'Отгружен',
};
const STATUS_COLORS: Record<string, string> = {
  QUEUED: 'default', ACCEPTED: 'blue', IN_PROGRESS: 'orange',
  QUALITY_CHECK: 'gold', READY: 'green', SHIPPED: 'purple',
};

export default function Production() {
  const { data: jobs, isLoading } = useQuery({
    queryKey: ['production-jobs'],
    queryFn: async () => {
      const { data } = await api.get('/production/jobs', { params: { pageSize: 100 } });
      return data;
    },
  });

  const { data: partners } = useQuery({
    queryKey: ['production-partners'],
    queryFn: async () => {
      const { data } = await api.get('/production/partners');
      return data.data;
    },
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Производство</Title>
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
                  { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
                  { title: 'Срок', dataIndex: 'deadline', key: 'deadline', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
                  { title: 'Начат', dataIndex: 'startedAt', key: 'startedAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
                  { title: 'Завершён', dataIndex: 'completedAt', key: 'completedAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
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
                  { title: 'Название', dataIndex: 'name', key: 'name', render: (v: string) => <strong>{v}</strong> },
                  { title: 'Контакт', dataIndex: 'contactPerson', key: 'contactPerson' },
                  { title: 'Телефон', dataIndex: 'phone', key: 'phone' },
                  { title: 'Email', dataIndex: 'email', key: 'email', render: (v: string) => v || '—' },
                  { title: 'Статус', dataIndex: 'isActive', key: 'isActive', render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? 'Активен' : 'Скрыт'}</Tag> },
                ]}
              />
            </Card>
          ),
        },
      ]} />
    </div>
  );
}
