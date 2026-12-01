import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Empty, Button, Space, App, Modal, Form, Select, Popconfirm } from 'antd';
import { DownloadOutlined, ReloadOutlined, PlusOutlined } from '@ant-design/icons';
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
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data, isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: async () => (await api.get('/documents', { params: { pageSize: 100 } })).data,
  });

  const { data: orders } = useQuery({
    queryKey: ['orders-for-docs'],
    queryFn: async () => (await api.get('/orders', { params: { pageSize: 100 } })).data.data || [],
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['documents'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  };

  const generateMutation = useMutation({
    mutationFn: (v: any) => api.post('/documents/generate', { orderId: v.orderId, type: v.type }),
    onSuccess: () => { message.success('Документ сгенерирован (PDF готов)'); refresh(); setModalOpen(false); form.resetFields(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/documents/${id}/status`, { status }),
    onSuccess: (_d, v) => { message.success(`Документ: ${STATUS_LABELS[v.status]}`); refresh(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const regenMutation = useMutation({
    mutationFn: (id: string) => api.post(`/documents/${id}/regenerate`),
    onSuccess: () => { message.success('PDF перегенерирован'); refresh(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const orderOptions = (orders || []).map((o: any) => ({
    value: o.id,
    label: `${o.number} — ${o.client?.firstName || ''} ${o.client?.lastName || ''}`,
  }));

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Документы</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>Документ</Button>
      </Space>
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
                title: 'Действия', key: 'actions',
                render: (_: unknown, r: any) => (
                  <Space wrap>
                    {r.fileUrl && (
                      <Button size="small" icon={<DownloadOutlined />}
                        onClick={() => downloadPdf(r.id, r.number).catch(() => message.error('Не удалось скачать PDF'))}>
                        PDF
                      </Button>
                    )}
                    {r.status === 'DRAFT' && (
                      <Button size="small" onClick={() => statusMutation.mutate({ id: r.id, status: 'SENT' })}>
                        Отправить
                      </Button>
                    )}
                    {['DRAFT', 'SENT'].includes(r.status) && (
                      <Popconfirm
                        title={r.type === 'CONTRACT' ? 'Подписать договор? Заказ перейдёт на этап «Договор».' : 'Отметить подписанным?'}
                        onConfirm={() => statusMutation.mutate({ id: r.id, status: 'SIGNED' })}
                      >
                        <Button size="small" type="primary">Подписать</Button>
                      </Popconfirm>
                    )}
                    {r.status !== 'SIGNED' && (
                      <Button size="small" icon={<ReloadOutlined />} title="Перегенерировать PDF"
                        loading={regenMutation.isPending}
                        onClick={() => regenMutation.mutate(r.id)} />
                    )}
                  </Space>
                ),
              },
            ]}
          />
        ) : (
          <Empty description="Документов нет — сгенерируйте первый" />
        )}
      </Card>

      <Modal
        title="Сгенерировать документ"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={generateMutation.isPending}
        okText="Сгенерировать"
      >
        <Form form={form} layout="vertical" onFinish={(v) => generateMutation.mutate(v)} initialValues={{ type: 'CONTRACT' }}>
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true, message: 'Выберите заказ' }]}>
            <Select options={orderOptions} placeholder="Выберите заказ" showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="type" label="Тип документа" rules={[{ required: true }]}>
            <Select options={Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
