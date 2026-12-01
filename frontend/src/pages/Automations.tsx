import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs, Button, Modal, Form, Input, Select, Switch, Space, App, Empty } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import api from '../api/client';

const { Title } = Typography;

const EVENT_LABELS: Record<string, string> = {
  NEW_REQUEST: 'Новая заявка', REQUEST_NO_RESPONSE: 'Заявка без ответа',
  MEASUREMENT_SCHEDULED: 'Замер назначен', MEASUREMENT_DONE: 'Замер выполнен',
  DESIGN_APPROVED: 'Проект согласован', CONTRACT_SIGNED: 'Договор подписан',
  PREPAYMENT_RECEIVED: 'Предоплата получена', PRODUCTION_SENT: 'Проект → производство',
  PRODUCTION_DEADLINE: 'Срок производства', DEFECT_FOUND: 'Дефект выявлен',
  INSTALLATION_DONE: 'Монтаж завершён', ORDER_CLOSED: 'Заказ закрыт',
};

const ACTION_LABELS: Record<string, string> = {
  CREATE_CLIENT: 'Создать клиента', CREATE_REMINDER: 'Создать напоминание',
  ADD_TO_CALENDAR: 'Добавить в календарь', CREATE_TASK: 'Создать задачу',
  CREATE_FINAL_ESTIMATE: 'Создать смету', FIX_OBLIGATIONS: 'Зафиксировать обязательства',
  UPDATE_PAYMENT_STATUS: 'Обновить платёжный статус', CREATE_DEADLINE: 'Создать срок',
  SEND_REMINDER: 'Отправить напоминание', CREATE_REPAIR_TASK: 'Задача на устранение',
  CREATE_DELIVERY_DOCS: 'Документы сдачи', START_WARRANTY: 'Запустить гарантию',
};

const STATUS_COLORS: Record<string, string> = { ACTIVE: 'green', DISABLED: 'default', ERROR: 'red' };
const EXEC_COLORS: Record<string, string> = { PENDING: 'gold', RUNNING: 'blue', SUCCESS: 'green', FAILED: 'red', SKIPPED: 'default', AWAITING_CONFIRM: 'orange' };

export default function Automations() {
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const { data: rules } = useQuery({
    queryKey: ['automation-rules'],
    queryFn: async () => { const { data } = await api.get('/automations/rules'); return data.data; },
  });

  const { data: executions } = useQuery({
    queryKey: ['automation-executions'],
    queryFn: async () => { const { data } = await api.get('/automations/executions', { params: { pageSize: 50 } }); return data; },
  });

  const createMutation = useMutation({
    mutationFn: (v: any) => api.post('/automations/rules', v),
    onSuccess: () => { message.success('Правило создано'); queryClient.invalidateQueries({ queryKey: ['automation-rules'] }); setModalOpen(false); form.resetFields(); },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.patch(`/automations/rules/${id}/toggle`, { isActive }),
    onSuccess: () => { message.success('Статус изменён'); queryClient.invalidateQueries({ queryKey: ['automation-rules'] }); },
  });

  const confirmMutation = useMutation({
    mutationFn: ({ id, confirmed }: { id: string; confirmed: boolean }) => api.post(`/automations/executions/${id}/confirm`, { confirmed }),
    onSuccess: () => { message.success('Подтверждено'); queryClient.invalidateQueries({ queryKey: ['automation-executions'] }); },
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Автоматизации</Title>
      <Tabs items={[
        {
          key: 'rules',
          label: 'Правила',
          children: (
            <Card>
              <Space style={{ marginBottom: 16 }}>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>Новое правило</Button>
              </Space>
              <Table
                rowKey="id"
                dataSource={rules || []}
                pagination={{ pageSize: 20 }}
                columns={[
                  { title: 'Название', dataIndex: 'name', key: 'name' },
                  { title: 'Событие', dataIndex: 'event', key: 'event', render: (v: string) => <Tag color="blue">{EVENT_LABELS[v] || v}</Tag> },
                  { title: 'Действие', dataIndex: 'actionType', key: 'actionType', render: (v: string) => ACTION_LABELS[v] || v },
                  { title: 'Подтверждение', dataIndex: 'requireConfirm', key: 'requireConfirm', render: (v: boolean) => v ? <Tag color="orange">Да</Tag> : 'Нет' },
                  { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{v}</Tag> },
                  { title: 'Активно', dataIndex: 'isActive', key: 'isActive', render: (v: boolean, r: any) => <Switch checked={v} onChange={(checked) => toggleMutation.mutate({ id: r.id, isActive: checked })} /> },
                  { title: 'Выполнений', key: 'count', dataIndex: ['_count', 'executions'] },
                ]}
              />
            </Card>
          ),
        },
        {
          key: 'executions',
          label: 'История выполнения',
          children: (
            <Card>
              <Table
                rowKey="id"
                dataSource={executions?.data || []}
                pagination={{ pageSize: 20 }}
                columns={[
                  { title: 'Правило', key: 'rule', render: (_: any, r: any) => r.rule?.name || '—' },
                  { title: 'Событие', key: 'event', render: (_: any, r: any) => r.rule?.event ? <Tag color="blue">{EVENT_LABELS[r.rule.event] || r.rule.event}</Tag> : '—' },
                  { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={EXEC_COLORS[v]}>{v}</Tag> },
                  { title: 'Попытка', dataIndex: 'attempt', key: 'attempt' },
                  { title: 'Ошибка', dataIndex: 'error', key: 'error', ellipsis: true, render: (v: string) => v || '—' },
                  { title: 'Дата', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleString('ru-RU') },
                  {
                    title: 'Действие', key: 'action',
                    render: (_: any, r: any) => r.status === 'AWAITING_CONFIRM' ? (
                      <Space>
                        <Button size="small" type="primary" onClick={() => confirmMutation.mutate({ id: r.id, confirmed: true })}>Подтвердить</Button>
                        <Button size="small" danger onClick={() => confirmMutation.mutate({ id: r.id, confirmed: false })}>Отклонить</Button>
                      </Space>
                    ) : null,
                  },
                ]}
              />
            </Card>
          ),
        },
      ]} />

      <Modal title="Новое правило автоматизации" open={modalOpen} onCancel={() => setModalOpen(false)} onOk={() => form.submit()} confirmLoading={createMutation.isPending} width={600}>
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Form.Item name="name" label="Название" rules={[{ required: true }]}><Input placeholder="Например: Напоминание о заявке" /></Form.Item>
          <Form.Item name="event" label="Событие" rules={[{ required: true }]}>
            <Select options={Object.entries(EVENT_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          <Form.Item name="actionType" label="Действие" rules={[{ required: true }]}>
            <Select options={Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          <Form.Item name="requireConfirm" label="Требует подтверждения" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="maxRetries" label="Макс. попыток" initialValue={3}><Input type="number" /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
