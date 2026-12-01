import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs, Statistic, Row, Col, Empty } from 'antd';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = { NOT_FORMED: 'Не сформирован', FORMED: 'Сформирован', SENT_TO_CLIENT: 'Отправлен', REJECTED: 'Отклонён' };
const STATUS_COLORS: Record<string, string> = { NOT_FORMED: 'red', FORMED: 'gold', SENT_TO_CLIENT: 'green', REJECTED: 'default' };

const fmtMoney = (v: number | string) => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

export default function Taxes() {
  const { data, isLoading } = useQuery({
    queryKey: ['tax-receipts'],
    queryFn: async () => { const { data } = await api.get('/taxes'); return data.data; },
  });

  const { data: summary } = useQuery({
    queryKey: ['tax-summary'],
    queryFn: async () => { const { data } = await api.get('/taxes/summary'); return data.data; },
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Налоговый учёт (НПД)</Title>

      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}><Card><Statistic title="Всего поступлений" value={summary?.total || 0} /></Card></Col>
        <Col span={6}><Card><Statistic title="Сумма" value={fmtMoney(summary?.totalAmount || 0)} /></Card></Col>
        <Col span={6}><Card><Statistic title="Чеков сформировано" value={summary?.formed || 0} valueStyle={{ color: '#52c41a' }} /></Card></Col>
        <Col span={6}><Card><Statistic title="Не сформировано" value={summary?.notFormed || 0} valueStyle={{ color: '#cf1322' }} /></Card></Col>
      </Row>

      <Card>
        {data && data.length > 0 ? (
          <Table
            rowKey="id"
            loading={isLoading}
            dataSource={data}
            pagination={{ pageSize: 20 }}
            columns={[
              { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
              { title: 'Сумма', dataIndex: 'amount', key: 'amount', align: 'right' as const, render: (v: string) => fmtMoney(v) },
              { title: 'Услуга', dataIndex: 'serviceName', key: 'serviceName', ellipsis: true },
              { title: 'Дата', dataIndex: 'receivedAt', key: 'receivedAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
              { title: 'Статус чека', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
              { title: '№ чека', dataIndex: 'receiptNumber', key: 'receiptNumber', render: (v: string) => v || '—' },
              { title: 'Отправлен', dataIndex: 'sentToClientAt', key: 'sentToClientAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
            ]}
          />
        ) : (
          <Empty description="Налоговых записей нет. Создаются при поступлении оплаты." />
        )}
      </Card>
    </div>
  );
}
