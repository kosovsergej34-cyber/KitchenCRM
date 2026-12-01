import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs } from 'antd';
import api from '../api/client';

const { Title } = Typography;

const DELIVERY_LABELS: Record<string, string> = { PLANNED: 'Запланирована', IN_TRANSIT: 'В пути', DELIVERED: 'Доставлена', FAILED: 'Не удалась' };
const DELIVERY_COLORS: Record<string, string> = { PLANNED: 'blue', IN_TRANSIT: 'orange', DELIVERED: 'green', FAILED: 'red' };
const INST_LABELS: Record<string, string> = { PLANNED: 'Запланирован', IN_PROGRESS: 'Идёт', COMPLETED: 'Завершён', ISSUES: 'Проблемы' };
const INST_COLORS: Record<string, string> = { PLANNED: 'blue', IN_PROGRESS: 'orange', COMPLETED: 'green', ISSUES: 'red' };

export default function Delivery() {
  const { data: deliveries } = useQuery({
    queryKey: ['deliveries'],
    queryFn: async () => {
      const { data } = await api.get('/deliveries', { params: { pageSize: 100 } });
      return data;
    },
  });

  const { data: installations } = useQuery({
    queryKey: ['installations'],
    queryFn: async () => {
      const { data } = await api.get('/installations', { params: { pageSize: 100 } });
      return data;
    },
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Доставка и монтаж</Title>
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
                ]}
              />
            </Card>
          ),
        },
      ]} />
    </div>
  );
}
