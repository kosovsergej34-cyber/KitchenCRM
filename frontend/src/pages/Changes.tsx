import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Empty } from 'antd';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = { DRAFT: 'Черновик', PENDING_CLIENT: 'У клиента', APPROVED: 'Одобрено', REJECTED: 'Отклонён', IMPLEMENTED: 'Реализован' };
const STATUS_COLORS: Record<string, string> = { DRAFT: 'default', PENDING_CLIENT: 'gold', APPROVED: 'green', REJECTED: 'red', IMPLEMENTED: 'blue' };
const INITIATOR_LABELS: Record<string, string> = { CLIENT: 'Клиент', MANAGER: 'Менеджер', PRODUCTION: 'Производство' };

const fmtMoney = (v: number | string) => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

export default function Changes() {
  const { data, isLoading } = useQuery({
    queryKey: ['changes'],
    queryFn: async () => { const { data } = await api.get('/changes'); return data.data; },
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Управление изменениями</Title>
      <Card>
        {data && data.length > 0 ? (
          <Table
            rowKey="id"
            loading={isLoading}
            dataSource={data}
            pagination={{ pageSize: 20 }}
            columns={[
              { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
              { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.order?.client ? `${r.order.client.firstName} ${r.order.client.lastName}` : '—' },
              { title: 'Описание', dataIndex: 'description', key: 'description', ellipsis: true },
              { title: 'Инициатор', dataIndex: 'initiator', key: 'initiator', render: (v: string) => INITIATOR_LABELS[v] || v },
              { title: 'Δ стоимости', dataIndex: 'costDelta', key: 'costDelta', align: 'right' as const, render: (v: any) => <span style={{ color: Number(v) > 0 ? '#cf1322' : '#52c41a' }}>{fmtMoney(v)}</span> },
              { title: 'Δ срока (дн)', dataIndex: 'scheduleDelta', key: 'scheduleDelta', align: 'right' as const },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
              { title: '→ Производство', dataIndex: 'sentToProduction', key: 'sentToProduction', render: (v: boolean) => v ? <Tag color="green">Да</Tag> : 'Нет' },
              { title: 'Создан', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
            ]}
          />
        ) : (
          <Empty description="Запросов на изменение нет. Изменения создаются при модификации утверждённого проекта." />
        )}
      </Card>
    </div>
  );
}
