import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, Descriptions, Tag, Button, Spin, Typography, Tabs, Table, Timeline, Space, Empty } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { clientsApi, ordersApi } from '../api';
import { CLIENT_SOURCE_LABELS, CLIENT_STATUS_LABELS, ORDER_STATUS_LABELS, ORDER_STATUS_COLORS, type OrderStatus } from '../types';

const { Title } = Typography;

const fmtMoney = (v: string | number) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

const statusColors: Record<string, string> = { NEW: 'blue', ACTIVE: 'green', ARCHIVED: 'default' };

export default function ClientDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: client, isLoading } = useQuery({
    queryKey: ['client', id],
    queryFn: () => clientsApi.getById(id!),
    enabled: !!id,
  });

  if (isLoading) return <div style={{ textAlign: 'center', padding: 48 }}><Spin size="large" /></div>;
  if (!client) return <div>Клиент не найден</div>;

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/clients')}>К списку</Button>
        <Title level={3} style={{ margin: 0 }}>
          {client.firstName} {client.lastName}
        </Title>
        <Tag color={statusColors[client.status]}>{CLIENT_STATUS_LABELS[client.status]}</Tag>
      </Space>

      <Tabs
        items={[
          {
            key: 'info',
            label: 'Информация',
            children: (
              <Card>
                <Descriptions column={2} bordered>
                  <Descriptions.Item label="Телефон">{client.phone}</Descriptions.Item>
                  <Descriptions.Item label="Email">{client.email || '—'}</Descriptions.Item>
                  <Descriptions.Item label="Адрес">{client.address || '—'}</Descriptions.Item>
                  <Descriptions.Item label="Источник">
                    <Tag>{CLIENT_SOURCE_LABELS[client.source] || client.source}</Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="Статус">
                    <Tag color={statusColors[client.status]}>{CLIENT_STATUS_LABELS[client.status]}</Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="Создан">
                    {new Date(client.createdAt).toLocaleDateString('ru-RU')}
                  </Descriptions.Item>
                  <Descriptions.Item label="Заметки" span={2}>{client.notes || '—'}</Descriptions.Item>
                </Descriptions>
              </Card>
            ),
          },
          {
            key: 'orders',
            label: `Заказы (${client.orders?.length || 0})`,
            children: (
              <Card>
                {client.orders && client.orders.length > 0 ? (
                  <Table
                    rowKey="id"
                    dataSource={client.orders}
                    pagination={false}
                    onRow={(r) => ({ onClick: () => navigate(`/orders/${r.id}`), style: { cursor: 'pointer' } })}
                    columns={[
                      { title: 'Номер', dataIndex: 'number', key: 'number', render: (v: string) => <strong>{v}</strong> },
                      {
                        title: 'Статус', dataIndex: 'status', key: 'status',
                        render: (v: string) => <Tag color={ORDER_STATUS_COLORS[v as OrderStatus]}>{ORDER_STATUS_LABELS[v as OrderStatus]}</Tag>,
                      },
                      { title: 'Сумма', dataIndex: 'totalAmount', key: 'totalAmount', align: 'right' as const, render: (v: string) => fmtMoney(v) },
                      { title: 'Создан', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
                    ]}
                  />
                ) : (
                  <Empty description="Заказов нет" />
                )}
              </Card>
            ),
          },
          {
            key: 'interactions',
            label: `Обращения (${client.interactions?.length || 0})`,
            children: (
              <Card>
                {client.interactions && client.interactions.length > 0 ? (
                  <Timeline
                    items={client.interactions.map((i: any) => ({
                      color: i.direction === 'INCOMING' ? 'blue' : 'green',
                      children: (
                        <div>
                          <strong>{i.subject}</strong>
                          <div style={{ fontSize: 12, color: '#999' }}>
                            {i.type} • {i.direction === 'INCOMING' ? 'входящее' : 'исходящее'} • {new Date(i.createdAt).toLocaleString('ru-RU')}
                          </div>
                          {i.description && <div style={{ marginTop: 4 }}>{i.description}</div>}
                        </div>
                      ),
                    }))}
                  />
                ) : (
                  <Empty description="Обращений нет" />
                )}
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}
