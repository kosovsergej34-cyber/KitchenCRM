import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Empty, Button, Space, App } from 'antd';
import { DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import api from '../api/client';

const { Title } = Typography;

const TYPE_LABELS: Record<string, string> = {
  CONTRACT: 'Договор', SPECIFICATION: 'Спецификация', ACT: 'Акт', INVOICE: 'Счёт', WARRANTY_CERTIFICATE: 'Гарантийный талон',
};
const STATUS_LABELS: Record<string, string> = { DRAFT: 'Черновик', SENT: 'Отправлен', SIGNED: 'Подписан', ARCHIVED: 'Архив' };
const STATUS_COLORS: Record<string, string> = { DRAFT: 'default', SENT: 'blue', SIGNED: 'green', ARCHIVED: 'gray' };

/** Скачивание PDF с авторизацией (href не передаст Bearer-токен) */
async function downloadPdf(id: string, number: string) {
  const res = await api.get(`/documents/${id}/download`, { responseType: 'blob' });
  const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${number}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Documents() {
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data, isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => {
      const { data } = await api.get('/documents', { params: { pageSize: 100 } });
      return data;
    },
  });

  const regenMutation = useMutation({
    mutationFn: (id: string) => api.post(`/documents/${id}/regenerate`),
    onSuccess: () => {
      message.success('PDF перегенерирован');
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка перегенерации'),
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
              { title: 'Подписан', dataIndex: 'signedAt', key: 'signedAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
              { title: 'Создан', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
              {
                title: 'PDF', key: 'pdf',
                render: (_: unknown, r: any) => (
                  <Space>
                    {r.fileUrl ? (
                      <Button
                        size="small"
                        icon={<DownloadOutlined />}
                        onClick={() => downloadPdf(r.id, r.number).catch(() => message.error('Не удалось скачать PDF'))}
                      >
                        Скачать
                      </Button>
                    ) : (
                      <Tag>нет файла</Tag>
                    )}
                    {r.status !== 'SIGNED' && (
                      <Button
                        size="small"
                        icon={<ReloadOutlined />}
                        loading={regenMutation.isPending}
                        onClick={() => regenMutation.mutate(r.id)}
                        title="Перегенерировать PDF из актуальных данных заказа"
                      />
                    )}
                  </Space>
                ),
              },
            ]}
          />
        ) : (
          <Empty description="Документов нет" />
        )}
      </Card>
    </div>
  );
}
