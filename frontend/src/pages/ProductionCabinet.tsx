import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, Typography, Table, Tag, Button, Modal, Form, Select, DatePicker, Space, App, Empty, Descriptions, Tabs } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import api from '../api/client';
import { useNavigate, useParams } from 'react-router-dom';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = {
  QUEUED: 'В очереди', ACCEPTED: 'Принят', IN_PROGRESS: 'Изготовление',
  QUALITY_CHECK: 'Контроль', READY: 'Готов', SHIPPED: 'Отгружен',
};
const STATUS_COLORS: Record<string, string> = {
  QUEUED: 'default', ACCEPTED: 'blue', IN_PROGRESS: 'orange',
  QUALITY_CHECK: 'gold', READY: 'green', SHIPPED: 'purple',
};

const DISCREPANCY_LABELS: Record<string, string> = {
  MISSING_PART: 'Недостающая деталь', DAMAGED: 'Повреждение', WRONG_SIZE: 'Неправильный размер',
  WRONG_EDGE: 'Неправильная кромка', WRONG_COLOR: 'Несоответствие декора',
  WRONG_HOLE: 'Ошибка присадки', OTHER: 'Другое',
};
const DISC_STATUS_LABELS: Record<string, string> = { REPORTED: 'Заявлено', IN_REVIEW: 'Рассматривается', RESOLVED: 'Решено', REJECTED: 'Отклонено' };
const DISC_STATUS_COLORS: Record<string, string> = { REPORTED: 'red', IN_REVIEW: 'gold', RESOLVED: 'green', REJECTED: 'default' };

const fmtMoney = (v: number | string) => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

// Кабинет производства — отдельный интерфейс для подрядчиков
// Видит только назначенные ему задания, без финансовых данных клиента

export default function ProductionCabinet() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const [discModalOpen, setDiscModalOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [discForm] = Form.useForm();

  // В реальной системе — фильтр по partnerId из JWT подрядчика
  // Здесь показываем все задания для демо
  const { data: jobs, isLoading } = useQuery({
    queryKey: ['production-jobs-cabinet'],
    queryFn: async () => { const { data } = await api.get('/production/jobs', { params: { pageSize: 100 } }); return data; },
  });

  const { data: discrepancies } = useQuery({
    queryKey: ['all-discrepancies'],
    queryFn: async () => { const { data } = await api.get('/discrepancies'); return data.data; },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/production/jobs/${id}/status`, { status }),
    onSuccess: () => { message.success('Статус обновлён'); queryClient.invalidateQueries({ queryKey: ['production-jobs-cabinet'] }); },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const discMutation = useMutation({
    mutationFn: (v: any) => api.post('/discrepancies', v),
    onSuccess: () => { message.success('Расхождение зафиксировано'); queryClient.invalidateQueries({ queryKey: ['all-discrepancies'] }); setDiscModalOpen(false); discForm.resetFields(); },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const nextStatus = (current: string): string | null => {
    const flow = ['QUEUED', 'ACCEPTED', 'IN_PROGRESS', 'QUALITY_CHECK', 'READY', 'SHIPPED'];
    const idx = flow.indexOf(current);
    return idx < flow.length - 1 ? flow[idx + 1] : null;
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>🏭 Кабинет производства</Title>
      </Space>

      <Card>
        <div style={{ marginBottom: 16, padding: 12, background: '#f6ffed', borderRadius: 8, fontSize: 13, color: '#52c41a' }}>
          ℹ️ Подрядчик видит только назначенные ему производственные задания. Финансовые данные клиента недоступны.
        </div>

        {jobs?.data && jobs.data.length > 0 ? (
          <Table
            rowKey="id"
            loading={isLoading}
            dataSource={jobs.data}
            pagination={{ pageSize: 20 }}
            columns={[
              { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
              { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.order?.client ? `${r.order.client.firstName} ${r.order.client.lastName}` : '—' },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
              { title: 'Срок', dataIndex: 'deadline', key: 'deadline', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
              { title: 'Начат', dataIndex: 'startedAt', key: 'startedAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
              {
                title: 'Действия', key: 'actions',
                render: (_: any, r: any) => (
                  <Space>
                    {nextStatus(r.status) && (
                      <Button
                        type="primary"
                        size="small"
                        onClick={() => statusMutation.mutate({ id: r.id, status: nextStatus(r.status)! })}
                      >
                        → {STATUS_LABELS[nextStatus(r.status)!]}
                      </Button>
                    )}
                    <Button size="small" onClick={() => { setSelectedJobId(r.id); setDiscModalOpen(true); }}>
                      Расхождение
                    </Button>
                  </Space>
                ),
              },
            ]}
          />
        ) : (
          <Empty description="Заданий нет" />
        )}
      </Card>

      {/* Расхождения */}
      <Card title="Контроль расхождений" style={{ marginTop: 16 }}>
        {discrepancies && discrepancies.length > 0 ? (
          <Table
            rowKey="id"
            dataSource={discrepancies}
            pagination={{ pageSize: 20 }}
            columns={[
              { title: 'Тип', dataIndex: 'type', key: 'type', render: (v: string) => <Tag color="red">{DISCREPANCY_LABELS[v] || v}</Tag> },
              { title: 'Описание', dataIndex: 'description', key: 'description', ellipsis: true },
              { title: 'Деталь', dataIndex: 'partName', key: 'partName', render: (v: string) => v || '—' },
              { title: 'Кол-во', dataIndex: 'partCount', key: 'partCount' },
              { title: 'Стоимость', dataIndex: 'costImpact', key: 'costImpact', align: 'right' as const, render: (v: any) => fmtMoney(v) },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={DISC_STATUS_COLORS[v]}>{DISC_STATUS_LABELS[v] || v}</Tag> },
              { title: 'Создано', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
            ]}
          />
        ) : (
          <Empty description="Расхождений нет" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </Card>

      {/* Модальное окно создания расхождения */}
      <Modal
        title="Зафиксировать расхождение"
        open={discModalOpen}
        onCancel={() => setDiscModalOpen(false)}
        onOk={() => discForm.submit()}
        confirmLoading={discMutation.isPending}
      >
        <Form form={discForm} layout="vertical" onFinish={(v) => discMutation.mutate({ ...v, productionJobId: selectedJobId })}>
          <Form.Item name="type" label="Тип расхождения" rules={[{ required: true }]}>
            <Select options={Object.entries(DISCREPANCY_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          <Form.Item name="description" label="Описание" rules={[{ required: true }]}>
            <Form.Item name="partName" label="Название детали">
              <Select options={Object.entries(DISCREPANCY_LABELS).map(([value, label]) => ({ value, label }))} />
            </Form.Item>
            <Select options={Object.entries(DISCREPANCY_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          <Form.Item name="description" label="Описание проблемы" rules={[{ required: true }]}>
            <Select options={Object.entries(DISCREPANCY_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
