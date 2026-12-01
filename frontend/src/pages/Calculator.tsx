import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs, Statistic } from 'antd';
import api from '../api/client';

const { Title } = Typography;

const CATEGORY_LABELS: Record<string, string> = { MATERIAL: 'Материалы', HARDWARE: 'Фурнитура', WORK: 'Работы', SERVICE: 'Услуги' };
const CATEGORY_COLORS: Record<string, string> = { MATERIAL: 'blue', HARDWARE: 'purple', WORK: 'orange', SERVICE: 'cyan' };

const fmtMoney = (v: number | string) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

export default function Calculator() {
  const { data: priceItems, isLoading } = useQuery({
    queryKey: ['price-items'],
    queryFn: async () => {
      const { data } = await api.get('/calculations/price-items');
      return data.data;
    },
  });

  const { data: calcs } = useQuery({
    queryKey: ['calculations'],
    queryFn: async () => {
      const { data } = await api.get('/calculations', { params: { pageSize: 50 } });
      return data;
    },
  });

  const tabs = [
    {
      key: 'price',
      label: 'Прейскурант',
      children: (
        <Card>
          <Table
            rowKey="id"
            loading={isLoading}
            dataSource={priceItems || []}
            pagination={{ pageSize: 20 }}
            columns={[
              {
                title: 'Категория', dataIndex: 'category', key: 'category',
                render: (v: string) => <Tag color={CATEGORY_COLORS[v]}>{CATEGORY_LABELS[v] || v}</Tag>,
              },
              { title: 'Наименование', dataIndex: 'name', key: 'name' },
              { title: 'Ед. изм.', dataIndex: 'unit', key: 'unit' },
              {
                title: 'Цена', dataIndex: 'unitPrice', key: 'unitPrice', align: 'right' as const,
                render: (v: string) => fmtMoney(v),
              },
              {
                title: 'Статус', dataIndex: 'isActive', key: 'isActive',
                render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? 'Активна' : 'Скрыта'}</Tag>,
              },
            ]}
          />
        </Card>
      ),
    },
    {
      key: 'calcs',
      label: 'Расчёты',
      children: (
        <Card>
          <Table
            rowKey="id"
            dataSource={calcs?.data || []}
            pagination={{ pageSize: 20 }}
            columns={[
              { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
              { title: 'Версия', dataIndex: 'version', key: 'version', render: (v: number) => `v${v}` },
              {
                title: 'Статус', dataIndex: 'status', key: 'status',
                render: (v: string) => <Tag color={v === 'FINAL' ? 'green' : 'default'}>{v === 'FINAL' ? 'Финал' : 'Черновик'}</Tag>,
              },
              {
                title: 'Сумма', dataIndex: 'totalCost', key: 'totalCost', align: 'right' as const,
                render: (v: string) => <strong>{fmtMoney(v)}</strong>,
              },
              {
                title: 'Дата', dataIndex: 'createdAt', key: 'createdAt',
                render: (v: string) => new Date(v).toLocaleDateString('ru-RU'),
              },
            ]}
          />
        </Card>
      ),
    },
  ];

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Калькулятор</Title>
      <Tabs items={tabs} />
    </div>
  );
}
