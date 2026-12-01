import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Empty } from 'antd';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = { ACTIVE: 'Активно', WITHDRAWN: 'Отозвано' };
const STATUS_COLORS: Record<string, string> = { ACTIVE: 'green', WITHDRAWN: 'red' };

export default function Consents() {
  const { data, isLoading } = useQuery({
    queryKey: ['consents'],
    queryFn: async () => { const { data } = await api.get('/consents'); return data.data; },
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Согласия на обработку ПД</Title>
      <Card>
        {data && data.length > 0 ? (
          <Table
            rowKey="id"
            loading={isLoading}
            dataSource={data}
            pagination={{ pageSize: 20 }}
            columns={[
              { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.client ? `${r.client.firstName} ${r.client.lastName}` : '—' },
              { title: 'Телефон', key: 'phone', render: (_: any, r: any) => r.client?.phone || '—' },
              { title: 'Редакция политики', dataIndex: 'version', key: 'version' },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
              { title: 'Дата согласия', dataIndex: 'givenAt', key: 'givenAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
              { title: 'Отозвано', dataIndex: 'withdrawnAt', key: 'withdrawnAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
              { title: 'IP', dataIndex: 'ipAddress', key: 'ipAddress', render: (v: string) => v || '—' },
            ]}
          />
        ) : (
          <Empty description="Согласий нет. Создаются при регистрации клиента." />
        )}
      </Card>
    </div>
  );
}
