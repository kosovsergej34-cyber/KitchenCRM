import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Empty } from 'antd';
import api from '../api/client';

const { Title } = Typography;

const TYPE_LABELS: Record<string, string> = {
  CONTRACT: 'Договор', SPECIFICATION: 'Спецификация', ACT: 'Акт', INVOICE: 'Счёт', WARRANTY_CERTIFICATE: 'Гарантийный талон',
};
const STATUS_LABELS: Record<string, string> = { DRAFT: 'Черновик', SENT: 'Отправлен', SIGNED: 'Подписан', ARCHIVED: 'Архив' };
const STATUS_COLORS: Record<string, string> = { DRAFT: 'default', SENT: 'blue', SIGNED: 'green', ARCHIVED: 'gray' };

export default function Documents() {
  const { data, isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => {
      const { data } = await api.get('/documents', { params: { pageSize: 100 } });
      return data;
    },
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Документы</Title>
      <Card>
        {data?.data && data.data.length > 0 ? (
          <Table
            rowKey="id"
            loading={isLoading}
            dataSource={data.data}
            pagination={{ pageSize: 20 }}
            columns={[
              { title: 'Номер', dataIndex: 'number', key: 'number', render: (v: string) => <strong>{v}</strong> },
              { title: 'Тип', dataIndex: 'type', key: 'type', render: (v: string) => <Tag color="blue">{TYPE_LABELS[v] || v}</Tag> },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
              { title: 'Файл', dataIndex: 'fileUrl', key: 'fileUrl', render: (v: string) => v ? <a href={v} target="_blank" rel="noreferrer">Скачать</a> : '—' },
              { title: 'Подписан', dataIndex: 'signedAt', key: 'signedAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
              { title: 'Создан', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
            ]}
          />
        ) : (
          <Empty description="Документов нет" />
        )}
      </Card>
    </div>
  );
}
