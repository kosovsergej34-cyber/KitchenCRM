import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs, Space, Button, Modal, Form, Select, Input, InputNumber, App, Popconfirm } from 'antd';
import { PlusOutlined, MinusCircleOutlined } from '@ant-design/icons';
import api from '../api/client';

const { Title } = Typography;

const CATEGORY_LABELS: Record<string, string> = { MATERIAL: 'Материалы', HARDWARE: 'Фурнитура', WORK: 'Работы', SERVICE: 'Услуги' };
const CATEGORY_COLORS: Record<string, string> = { MATERIAL: 'blue', HARDWARE: 'purple', WORK: 'orange', SERVICE: 'cyan' };

const fmtMoney = (v: number | string) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

export default function Calculator() {
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();
  const { message } = App.useApp();

  const { data: priceItems, isLoading } = useQuery({
    queryKey: ['price-items'],
    queryFn: async () => (await api.get('/calculations/price-items')).data.data,
  });

  const { data: calcs } = useQuery({
    queryKey: ['calculations'],
    queryFn: async () => (await api.get('/calculations', { params: { pageSize: 50 } })).data,
  });

  const { data: orders } = useQuery({
    queryKey: ['orders-for-calc'],
    queryFn: async () => (await api.get('/orders', { params: { pageSize: 100 } })).data.data || [],
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['calculations'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  };

  // Создание: расчёт + сразу позиции (breakdown) + наценка
  const createMutation = useMutation({
    mutationFn: async (v: any) => {
      const calc = (await api.post('/calculations', { orderId: v.orderId })).data.data;
      const breakdown = (v.lines || []).map((l: any) => ({
        category: 'WORK',
        name: l.name,
        unit: 'шт',
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
      }));
      if (breakdown.length) {
        await api.patch(`/calculations/${calc.id}/breakdown`, { breakdown, margin: Number(v.margin ?? 0) });
      }
      return calc;
    },
    onSuccess: () => { message.success('Расчёт создан (черновик)'); refresh(); setModalOpen(false); form.resetFields(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const finalizeMutation = useMutation({
    mutationFn: (id: string) => api.post(`/calculations/${id}/finalize`),
    onSuccess: () => { message.success('Расчёт утверждён — сумма заказа обновлена'); refresh(); },
    onError: (e: any) => message.error(e.response?.data?.message || 'Ошибка'),
  });

  const orderOptions = (orders || []).map((o: any) => ({
    value: o.id,
    label: `${o.number} — ${o.client?.firstName || ''} ${o.client?.lastName || ''}`,
  }));

  const tabs = [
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
                render: (v: string) => <Tag color={v === 'FINAL' ? 'green' : v === 'ARCHIVED' ? 'default' : 'gold'}>{v === 'FINAL' ? 'Финал' : v === 'ARCHIVED' ? 'Архив' : 'Черновик'}</Tag>,
              },
              {
                title: 'Сумма', dataIndex: 'totalCost', key: 'totalCost', align: 'right' as const,
                render: (v: string) => <strong>{fmtMoney(v)}</strong>,
              },
              {
                title: 'Дата', dataIndex: 'createdAt', key: 'createdAt',
                render: (v: string) => new Date(v).toLocaleDateString('ru-RU'),
              },
              {
                title: 'Действия', key: 'actions',
                render: (_: any, r: any) => r.status === 'DRAFT' ? (
                  <Popconfirm
                    title="Утвердить расчёт? Сумма попадёт в заказ, правки будут запрещены."
                    onConfirm={() => finalizeMutation.mutate(r.id)}
                  >
                    <Button size="small" type="primary" loading={finalizeMutation.isPending}>Утвердить</Button>
                  </Popconfirm>
                ) : null,
              },
            ]}
          />
        </Card>
      ),
    },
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
  ];

  return (
    <div>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <Title level={3} style={{ margin: 0 }}>Калькулятор</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>Расчёт</Button>
      </Space>
      <Tabs items={tabs} />

      <Modal
        title="Новый расчёт"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Создать"
        width={640}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(v) => createMutation.mutate(v)}
          initialValues={{ margin: 20, lines: [{ name: '', quantity: 1, unitPrice: undefined }] }}
        >
          <Form.Item name="orderId" label="Заказ" rules={[{ required: true, message: 'Выберите заказ' }]}>
            <Select options={orderOptions} placeholder="Выберите заказ" showSearch optionFilterProp="label" />
          </Form.Item>

          <Typography.Text strong>Позиции расчёта</Typography.Text>
          <Form.List name="lines">
            {(fields, { add, remove }) => (
              <div style={{ marginTop: 8 }}>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" style={{ display: 'flex', marginBottom: 4 }}>
                    <Form.Item name={[field.name, 'name']} rules={[{ required: true, message: 'Название' }]} style={{ marginBottom: 4 }}>
                      <Input placeholder="Наименование" style={{ width: 260 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'quantity']} rules={[{ required: true, message: 'Кол-во' }]} style={{ marginBottom: 4 }}>
                      <InputNumber min={1} placeholder="Кол-во" style={{ width: 90 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'unitPrice']} rules={[{ required: true, message: 'Цена' }]} style={{ marginBottom: 4 }}>
                      <InputNumber min={0} placeholder="Цена, ₽" style={{ width: 130 }} />
                    </Form.Item>
                    {fields.length > 1 && <MinusCircleOutlined onClick={() => remove(field.name)} />}
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ quantity: 1 })} block icon={<PlusOutlined />}>
                  Добавить позицию
                </Button>
              </div>
            )}
          </Form.List>

          <Form.Item name="margin" label="Наценка, %" style={{ marginTop: 12 }}>
            <InputNumber min={0} max={500} style={{ width: 120 }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
