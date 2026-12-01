import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs, Empty, Button } from 'antd';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = { pending: 'Ожидает', imported: 'Импортирован', error: 'Ошибка' };
const STATUS_COLORS: Record<string, string> = { pending: 'gold', imported: 'green', error: 'red' };

export default function Bazis() {
  const { data: projects, isLoading } = useQuery({
    queryKey: ['bazis-projects'],
    queryFn: async () => { const { data } = await api.get('/bazis'); return data.data; },
  });

  const { data: mappings } = useQuery({
    queryKey: ['bazis-mappings'],
    queryFn: async () => { const { data } = await api.get('/bazis/mappings'); return data.data; },
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>БАЗИС-Мебельщик</Title>
      <Tabs items={[
        {
          key: 'projects',
          label: 'Проекты',
          children: (
            <Card>
              {projects && projects.length > 0 ? (
                <Table
                  rowKey="id"
                  loading={isLoading}
                  dataSource={projects}
                  pagination={{ pageSize: 20 }}
                  columns={[
                    { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
                    { title: 'Версия', dataIndex: 'version', key: 'version', render: (v: number) => `v${v}` },
                    { title: 'Деталей', dataIndex: 'partsCount', key: 'partsCount' },
                    { title: 'Материалов', dataIndex: 'materialsCount', key: 'materialsCount' },
                    { title: 'Фурнитуры', dataIndex: 'hardwareCount', key: 'hardwareCount' },
                    { title: 'Статус импорта', dataIndex: 'importStatus', key: 'importStatus', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
                    { title: 'Импортирован', dataIndex: 'importedAt', key: 'importedAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
                  ]}
                />
              ) : (
                <Empty description="Проекты БАЗИС не импортированы. Используйте BAZIS Bridge для экспорта." />
              )}
            </Card>
          ),
        },
        {
          key: 'mappings',
          label: 'Сопоставление материалов',
          children: (
            <Card>
              {mappings && mappings.length > 0 ? (
                <Table
                  rowKey="id"
                  dataSource={mappings}
                  pagination={{ pageSize: 20 }}
                  columns={[
                    { title: 'Код БАЗИС', dataIndex: 'bazisCode', key: 'bazisCode' },
                    { title: 'Название БАЗИС', dataIndex: 'bazisName', key: 'bazisName' },
                    { title: 'Категория', dataIndex: 'category', key: 'category', render: (v: string) => v ? <Tag>{v}</Tag> : '—' },
                    { title: 'Материал в системе', dataIndex: 'systemName', key: 'systemName', render: (v: string) => v || <Tag color="orange">Не сопоставлен</Tag> },
                  ]}
                />
              ) : (
                <Empty description="Сопоставлений материалов нет. Создаются при импорте проектов БАЗИС." />
              )}
            </Card>
          ),
        },
      ]} />
    </div>
  );
}
