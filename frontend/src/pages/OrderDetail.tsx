import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, Descriptions, Tag, Button, Spin, Typography, Tabs, Table, Timeline, Space } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { ordersApi } from '../api';
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS, type OrderStatus } from '../types';

const { Title } = Typography;

const STATUS_FLOW: OrderStatus[] = [
  'CREATED', 'MEASURED', 'DESIGNED', 'CALCULATED', 'CONTRACTED',
  'PRODUCTION', 'DELIVERY', 'INSTALLATION', 'COMPLETED', 'WARRANTY', 'CLOSED',
];

const fmtMoney = (v: string | number) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: () => ordersApi.getById(id!),
    enabled: !!id,
  });

  if (isLoading) return <div style={{ textAlign: 'center', padding: 48 }}><Spin size="large" /></div>;
  if (!order) return <div>Заказ не найден</div>;

  const currentStatusIdx = STATUS_FLOW.indexOf(order.status);

  const timelineItems = STATUS_FLOW.map((s, idx) => ({
    color: idx < currentStatusIdx ? 'green' : idx === currentStatusIdx ? 'blue' : 'gray',
    children: <span style={{ fontWeight: idx === currentStatusIdx ? 700 : 400 }}>{ORDER_STATUS_LABELS[s]}</span>,
  }));

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/orders')}>К списку</Button>
        <Title level={3} style={{ margin: 0 }}>Заказ {order.number}</Title>
        <Tag color={ORDER_STATUS_COLORS[order.status]}>{ORDER_STATUS_LABELS[order.status]}</Tag>
      </Space>

      <Tabs
        items={[
          {
            key: 'info',
            label: 'Информация',
            children: (
              <Card>
                <Descriptions column={2} bordered>
                  <Descriptions.Item label="Номер">{order.number}</Descriptions.Item>
                  <Descriptions.Item label="Статус">
                    <Tag color={ORDER_STATUS_COLORS[order.status]}>{ORDER_STATUS_LABELS[order.status]}</Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="Клиент">
                    {order.client ? `${order.client.firstName} ${order.client.lastName}` : '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Телефон">{order.client?.phone || '—'}</Descriptions.Item>
                  <Descriptions.Item label="Email">{order.client?.email || '—'}</Descriptions.Item>
                  <Descriptions.Item label="Адрес">{order.client?.address || '—'}</Descriptions.Item>
                  <Descriptions.Item label="Менеджер">
                    {order.manager ? `${order.manager.firstName} ${order.manager.lastName}` : '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Создан">
                    {new Date(order.createdAt).toLocaleDateString('ru-RU')}
                  </Descriptions.Item>
                  <Descriptions.Item label="Сумма">{fmtMoney(order.totalAmount)}</Descriptions.Item>
                  <Descriptions.Item label="Оплачено">
                    <span style={{ color: Number(order.paidAmount) > 0 ? '#52c41a' : '#999' }}>
                      {fmtMoney(order.paidAmount)}
                    </span>
                  </Descriptions.Item>
                  <Descriptions.Item label="Остаток">
                    {fmtMoney(Number(order.totalAmount) - Number(order.paidAmount))}
                  </Descriptions.Item>
                </Descriptions>
              </Card>
            ),
          },
          {
            key: 'timeline',
            label: 'Этапы',
            children: (
              <Card title="Жизненный цикл заказа">
                <Timeline items={timelineItems} />
              </Card>
            ),
          },
          {
            key: 'items',
            label: 'Позиции',
            children: (
              <Card title="Позиции заказа">
                <Table
                  rowKey="id"
                  dataSource={order.items || []}
                  pagination={false}
                  columns={[
                    { title: 'Наименование', dataIndex: 'name', key: 'name' },
                    { title: 'Кол-во', dataIndex: 'quantity', key: 'quantity', width: 100 },
                    { title: 'Цена', dataIndex: 'unitPrice', key: 'unitPrice', align: 'right' as const, render: (v: string) => fmtMoney(v) },
                    { title: 'Сумма', key: 'sum', align: 'right' as const, render: (_: any, r: any) => fmtMoney(Number(r.unitPrice) * r.quantity) },
                  ]}
                />
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}
