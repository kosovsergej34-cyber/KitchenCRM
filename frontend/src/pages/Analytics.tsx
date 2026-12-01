import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, Typography, Row, Col, Statistic, Table, Tag, DatePicker, Space } from 'antd';
import api from '../api/client';
import dayjs from 'dayjs';

const { Title } = Typography;
const { RangePicker } = DatePicker;

const fmtMoney = (v: number | string) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

const STATUS_LABELS: Record<string, string> = {
  CREATED: 'Создан', MEASURED: 'Замер', DESIGNED: 'Проект', CALCULATED: 'Расчёт',
  CONTRACTED: 'Договор', PRODUCTION: 'Производство', DELIVERY: 'Доставка',
  INSTALLATION: 'Монтаж', COMPLETED: 'Завершён', WARRANTY: 'Гарантия', CLOSED: 'Закрыт', CANCELLED: 'Отменён',
};

export default function Analytics() {
  const [dates, setDates] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const from = dates?.[0]?.toISOString();
  const to = dates?.[1]?.toISOString();

  const { data, isLoading } = useQuery({
    queryKey: ['analytics-full', from, to],
    queryFn: async () => {
      const { data } = await api.get('/analytics/dashboard', { params: { from, to } });
      return data.data;
    },
  });

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Аналитика</Title>
        <RangePicker
          value={dates}
          onChange={(v) => setDates(v as any)}
          placeholder={['С даты', 'По дату']}
        />
      </Space>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Продажи" loading={isLoading}>
            <Row gutter={16}>
              <Col span={12}><Statistic title="Заказов" value={data?.sales?.ordersCount || 0} /></Col>
              <Col span={12}><Statistic title="Сумма" value={fmtMoney(data?.sales?.totalAmount || 0)} /></Col>
              <Col span={12} style={{ marginTop: 16 }}><Statistic title="Средний чек" value={fmtMoney(data?.sales?.averageCheck || 0)} /></Col>
            </Row>
            <div style={{ marginTop: 16 }}>
              {data?.sales?.byStatus?.map((s: any) => (
                <div key={s.status} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f5f5f5' }}>
                  <Tag>{STATUS_LABELS[s.status] || s.status}</Tag>
                  <span>{s.count} шт.</span>
                </div>
              ))}
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Финансы" loading={isLoading}>
            <Row gutter={16}>
              <Col span={12}><Statistic title="Поступления" value={fmtMoney(data?.finance?.totalPayments || 0)} valueStyle={{ color: '#52c41a' }} /></Col>
              <Col span={12}><Statistic title="Дебиторка" value={fmtMoney(data?.finance?.debtorsAmount || 0)} valueStyle={{ color: '#cf1322' }} /></Col>
            </Row>
            <div style={{ marginTop: 16 }}>
              {data?.finance?.byType?.map((p: any) => (
                <div key={p.type} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f5f5f5' }}>
                  <Tag color="blue">{p.type}</Tag>
                  <span>{fmtMoney(p.amount)}</span>
                </div>
              ))}
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Производство" loading={isLoading}>
            <Statistic title="Средний срок (дней)" value={data?.production?.avgDurationDays || 0} />
            <div style={{ marginTop: 16 }}>
              {data?.production?.byStatus?.map((s: any) => (
                <div key={s.status} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f5f5f5' }}>
                  <Tag color="orange">{STATUS_LABELS[s.status] || s.status}</Tag>
                  <span>{s.count}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 16 }}>
              <Title level={5}>Загрузка партнёров</Title>
              {data?.production?.partnerLoad?.map((p: any) => (
                <div key={p.name} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
                  <span>{p.name}</span>
                  <span>{p.jobs} зад.</span>
                </div>
              ))}
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Клиенты" loading={isLoading}>
            <Row gutter={16}>
              <Col span={12}><Statistic title="Новых" value={data?.clients?.newClients || 0} /></Col>
              <Col span={12}><Statistic title="Повторных" value={data?.clients?.repeatClients || 0} /></Col>
            </Row>
            <div style={{ marginTop: 16 }}>
              {data?.clients?.bySource?.map((s: any) => (
                <div key={s.source} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f5f5f5' }}>
                  <Tag color="cyan">{s.source}</Tag>
                  <span>{s.count}</span>
                </div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
