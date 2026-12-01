import { useQuery } from '@tanstack/react-query';
import { Row, Col, Card, Statistic, Spin, Typography, Tag } from 'antd';
import { DollarOutlined, ShoppingCartOutlined, TeamOutlined, WarningOutlined } from '@ant-design/icons';
import { analyticsApi } from '../api';

const { Title } = Typography;

export default function Dashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => analyticsApi.dashboard(),
  });

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: 48 }}>
        <Spin size="large" />
      </div>
    );
  }

  const fmtMoney = (v: number | string) =>
    new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

  return (
    <div>
      <Title level={3}>Дашборд</Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="dashboard-card">
            <Statistic
              title="Сумма заказов"
              value={fmtMoney(data?.sales?.totalAmount || 0)}
              prefix={<DollarOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="dashboard-card">
            <Statistic
              title="Кол-во заказов"
              value={data?.sales?.ordersCount || 0}
              prefix={<ShoppingCartOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="dashboard-card">
            <Statistic
              title="Новые клиенты"
              value={data?.clients?.newClients || 0}
              prefix={<TeamOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="dashboard-card">
            <Statistic
              title="Дебиторка"
              value={fmtMoney(data?.finance?.debtorsAmount || 0)}
              prefix={<WarningOutlined />}
              valueStyle={{ color: '#cf1322' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="Заказы по статусам">
            {data?.sales?.byStatus?.map((s: any) => (
              <div key={s.status} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
                <Tag color="blue">{s.status}</Tag>
                <span>{s.count} шт.</span>
              </div>
            ))}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Финансы">
            <Statistic title="Поступления" value={fmtMoney(data?.finance?.totalPayments || 0)} />
            <div style={{ marginTop: 16 }}>
              <Statistic title="Платежей всего" value={data?.finance?.paymentsCount || 0} />
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="Производство">
            <Statistic title="Средний срок (дней)" value={data?.production?.avgDurationDays || 0} />
            <div style={{ marginTop: 16 }}>
              {data?.production?.byStatus?.map((s: any) => (
                <div key={s.status} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                  <Tag>{s.status}</Tag>
                  <span>{s.count}</span>
                </div>
              ))}
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Клиенты по источникам">
            {data?.clients?.bySource?.map((s: any) => (
              <div key={s.source} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                <Tag color="cyan">{s.source}</Tag>
                <span>{s.count}</span>
              </div>
            ))}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
