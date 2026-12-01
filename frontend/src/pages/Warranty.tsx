import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Empty, Space, Button, Modal, Form, Select, DatePicker, InputNumber, Input, App } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import api from '../api/client';
import dayjs from 'dayjs';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = { ACTIVE: 'Активна', EXPIRED: 'Истекла', VOIDED: 'Аннулирована' };
const STATUS_COLORS: Record<string, string> = { ACTIVE: 'green', EXPIRED: 'red', VOIDED: 'default' };
const CLAIM_LABELS: Record<string, string> = { SUBMITTED: 'Подано', REVIEWED: 'Рассмотрено', IN_REPAIR: 'В ремонте', RESOLVED: 'Решено', REJECTED: 'Отклонено' };
const CLAIM_COLORS: Record<string, string> = { SUBMITTED: 'blue', REVIEWED: 'gold', IN_REPAIR: 'orange', RESOLVED: 'green', REJECTED: 'red' };
const CLAIM_FLOW = ['SUBMITTED', 'REVIEWED', 'IN_REPAIR', 'RESOLVED', 'REJECTED'];

export default function Warranty() {
  const [modalOpen, setModalOpen] = useState(false);
  const [claimFor, setClaimFor] = useState<string | null>(null);
  const [form] = Form.useForm();
  const [claimForm] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data, isLoading } = useQuery({
    queryKey: ['warranties'],
    queryFn: async () => (await api.get('/warranties', { params: { pageSize: 100 } })).data,
  });

  const { data: orders } = useQuery({
    queryKey: ['orders-for-warranty'],
    queryFn: async () => (await api.get('/orders', { params: { pageSize: 100 } })).data.data || [],
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['warranties'] });

  const createMutation = useMutation({
    mutationFn: (v: any) => api.post('/warranties', {
      orderId: v.orderId,
      startDate: v.startDate.toISOString(),
      durationMonths: v.durationMonths,
    }),
    onSuccess: () => { message.success('Гарантия оформлена'); refresh(); setModalOpen(false); form.resetFields(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const claimMutation = useMutation({
    mutationFn: ({ warrantyId, description }: { warrantyId: string; description: string }) =>
      api.post(`/warranties/${warrantyId}/claims`, { description }),
    onSuccess: () => { message.success('Обращение зарегистрировано'); refresh(); setClaimFor(null); claimForm.resetFields(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const claimStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/warranties/claims/${id}`, { status }),
    onSuccess: () => { message.success('Статус обращения обновлён'); refresh(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const orderOptions = (orders || []).map((o: any) => ({
    value: o.id,
    label: `${o.number} — ${o.client?.firstName || ''} ${o.client?.lastName || ''}`,
  }));

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Гарантия</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>Гарантия</Button>
      </Space>
      <Card>
        {data?.data && data.data.length > 0 ? (
          <Table
            rowKey="id"
            loading={isLoading}
            dataSource={data.data}
            pagination={{ pageSize: 20 }}
            expandable={{
              expandedRowRender: (record: any) => (
                <div style={{ padding: 8 }}>
                  {record.claims && record.claims.length > 0 ? (
                    <Table
                      rowKey="id"
                      dataSource={record.claims}
                      pagination={false}
                      size="small"
                      columns={[
                        { title: 'Описание', dataIndex: 'description', key: 'description' },
                        { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={CLAIM_COLORS[v]}>{CLAIM_LABELS[v] || v}</Tag> },
                        { title: 'Создано', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
                        {
                          title: 'Сменить статус', key: 'actions', width: 170,
                          render: (_: any, c: any) => !['RESOLVED', 'REJECTED'].includes(c.status) ? (
                            <Select
                              size="small" style={{ width: 150 }} placeholder="Статус" value={undefined}
                              onChange={(status: string) => claimStatusMutation.mutate({ id: c.id, status })}
                              options={CLAIM_FLOW.filter((s) => s !== c.status).map((s) => ({ value: s, label: CLAIM_LABELS[s] }))}
                            />
                          ) : null,
                        },
                      ]}
                    />
                  ) : (
                    <Empty description="Гарантийных обращений нет" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  )}
                </div>
              ),
            }}
            columns={[
              { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
              { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.order?.client ? `${r.order.client.firstName} ${r.order.client.lastName}` : '—' },
              { title: 'Начало', dataIndex: 'startDate', key: 'startDate', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
              { title: 'Окончание', dataIndex: 'endDate', key: 'endDate', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
              { title: 'Срок (мес.)', dataIndex: 'durationMonths', key: 'durationMonths' },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
              {
                title: 'Действия', key: 'actions',
                render: (_: any, r: any) => r.status === 'ACTIVE' ? (
                  <Button size="small" onClick={() => setClaimFor(r.id)}>Обращение</Button>
                ) : null,
              },
            ]}
          />
        ) : (
          <Empty description="Гарантий нет — оформите первую" />
        )}
      </Card>

      <Modal title="Оформить гарантию" open={modalOpen} onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()} confirmLoading={createMutation.isPending} okText="Оформить">
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}
          initialValues={{ durationMonths: 24, startDate: dayjs() }}>
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true, message: 'Выберите заказ' }]}>
            <Select options={orderOptions} placeholder="Выберите заказ" showSearch optionFilterProp="label" />
          </Form.Item>
          <Form.Item name="startDate" label="Дата начала" rules={[{ required: true }]}>
            <DatePicker format="DD.MM.YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="durationMonths" label="Срок, месяцев" rules={[{ required: true }]}>
            <InputNumber min={1} max={120} style={{ width: 120 }} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="Гарантийное обращение" open={!!claimFor} onCancel={() => setClaimFor(null)}
        onOk={() => claimForm.submit()} confirmLoading={claimMutation.isPending} okText="Зарегистрировать">
        <Form form={claimForm} layout="vertical"
          onFinish={(v) => claimFor && claimMutation.mutate({ warrantyId: claimFor, description: v.description })}>
          <Form.Item name="description" label="Описание проблемы" rules={[{ required: true, message: 'Опишите проблему' }]}>
            <Input.TextArea rows={3} placeholder="Например: скрипит петля верхнего фасада" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
