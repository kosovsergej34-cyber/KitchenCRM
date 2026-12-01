import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Empty } from 'antd';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = { ACTIVE: 'Активна', EXPIRED: 'Истекла', VOIDED: 'Аннулирована' };
const STATUS_COLORS: Record<string, string> = { ACTIVE: 'green', EXPIRED: 'red', VOIDED: 'default' };
const CLAIM_LABELS: Record<string, string> = { SUBMITTED: 'Подано', REVIEWED: 'Рассмотрено', IN_REPAIR: 'В ремонте', RESOLVED: 'Решено', REJECTED: 'Отклонено' };
const CLAIM_COLORS: Record<string, string> = { SUBMITTED: 'blue', REVIEWED: 'gold', IN_REPAIR: 'orange', RESOLVED: 'green', REJECTED: 'red' };

export default function Warranty() {
  const { data, isLoading } = useQuery({
    queryKey: ['warranties'],
    queryFn: async () => {
      const { data } = await api.get('/warranties', { params: { pageSize: 100 } });
      return data;
    },
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Гарантия</Title>
      <Card>
        {data?.data && data.data.length > 0 ? (
          <Table
            rowKey="id"
            loading={isLoading}
            dataSource={data.data}
            pagination={{ pageSize: 20 }}
            expandable={{
              expandedRowRender: (record: any) => (
                <div style={{ padding: 8 }}>
                  {record.claims && record.claims.length > 0 ? (
                    <Table
                      rowKey="id"
                      dataSource={record.claims}
                      pagination={false}
                      size="small"
                      columns={[
                        { title: 'Описание', dataIndex: 'description', key: 'description' },
                        { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={CLAIM_COLORS[v]}>{CLAIM_LABELS[v] || v}</Tag> },
                        { title: 'Создано', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
                        { title: 'Решено', dataIndex: 'resolvedAt', key: 'resolvedAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
                      ]}
                    />
                  ) : (
                    <Empty description="Гарантийных обращений нет" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  )}
                </div>
              ),
            }}
            columns={[
              { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
              { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.order?.client ? `${r.order.client.firstName} ${r.order.client.lastName}` : '—' },
              { title: 'Начало', dataIndex: 'startDate', key: 'startDate', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
              { title: 'Окончание', dataIndex: 'endDate', key: 'endDate', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
              { title: 'Срок (мес.)', dataIndex: 'durationMonths', key: 'durationMonths' },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
            ]}
          />
        ) : (
          <Empty description="Гарантий нет. Гарантия создаётся при сдаче заказа." />
        )}
      </Card>
    </div>
  );
}
