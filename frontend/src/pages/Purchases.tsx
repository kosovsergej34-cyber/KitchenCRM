import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Tabs, Empty, Button, Modal, Form, Input, InputNumber, Select, Space, App } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import api from '../api/client';

const { Title } = Typography;

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Черновик', APPROVED: 'Согласовано', ORDERED: 'Заказано',
  PARTIALLY_RECEIVED: 'Частично', RECEIVED: 'Получено', CLOSED: 'Закрыто', CANCELLED: 'Отменено',
};
const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'default', APPROVED: 'blue', ORDERED: 'gold',
  PARTIALLY_RECEIVED: 'orange', RECEIVED: 'green', CLOSED: 'gray', CANCELLED: 'red',
};
const DELIVERY_LABELS: Record<string, string> = { PENDING: 'Ожидание', RECEIVED: 'Получено', CHECKED: 'Проверено', REJECTED: 'Отклонено' };
const DELIVERY_COLORS: Record<string, string> = { PENDING: 'gold', RECEIVED: 'blue', CHECKED: 'green', REJECTED: 'red' };

const fmtMoney = (v: number | string) => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

export default function Purchases() {
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [supplierForm] = Form.useForm();

  const { data, isLoading } = useQuery({
    queryKey: ['purchases'],
    queryFn: async () => { const { data } = await api.get('/purchases', { params: { pageSize: 100 } }); return data; },
  });

  const { data: suppliers } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => { const { data } = await api.get('/purchases/suppliers/list'); return data.data; },
  });

  const createMutation = useMutation({
    mutationFn: (v: any) => api.post('/purchases', v),
    onSuccess: () => { message.success('Заявка создана'); queryClient.invalidateQueries({ queryKey: ['purchases'] }); setModalOpen(false); form.resetFields(); },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  const supplierMutation = useMutation({
    mutationFn: (v: any) => api.post('/purchases/suppliers', v),
    onSuccess: () => { message.success('Поставщик создан'); queryClient.invalidateQueries({ queryKey: ['suppliers'] }); setSupplierModalOpen(false); supplierForm.resetFields(); },
    onError: (err: any) => message.error(err.response?.data?.message || 'Ошибка'),
  });

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Закупки</Title>
      <Tabs items={[
        {
          key: 'requests',
          label: 'Заявки',
          children: (
            <Card>
              <Space style={{ marginBottom: 16 }}>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>Новая заявка</Button>
              </Space>
              <Table
                rowKey="id"
                loading={isLoading}
                dataSource={data?.data || []}
                pagination={{ pageSize: 20 }}
                columns={[
                  { title: 'Номер', dataIndex: 'number', key: 'number', render: (v: string) => <strong>{v}</strong> },
                  { title: 'Заказ', key: 'order', render: (_: any, r: any) => r.order?.number || '—' },
                  { title: 'Поставщик', key: 'supplier', render: (_: any, r: any) => r.supplier?.name || '—' },
                  { title: 'Позиций', key: 'items', dataIndex: ['_count', 'items'] },
                  { title: 'Поступлений', key: 'deliveries', dataIndex: ['_count', 'deliveries'] },
                  { title: 'Сумма', dataIndex: 'totalAmount', key: 'totalAmount', align: 'right' as const, render: (v: string) => fmtMoney(v) },
                  { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
                  { title: 'Создан', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
                ]}
              />
            </Card>
          ),
        },
        {
          key: 'suppliers',
          label: 'Поставщики',
          children: (
            <Card>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setSupplierModalOpen(true)} style={{ marginBottom: 16 }}>Новый поставщик</Button>
              <Table
                rowKey="id"
                dataSource={suppliers || []}
                pagination={{ pageSize: 20 }}
                columns={[
                  { title: 'Название', dataIndex: 'name', key: 'name', render: (v: string) => <strong>{v}</strong> },
                  { title: 'Контакт', dataIndex: 'contactPerson', key: 'contactPerson', render: (v: string) => v || '—' },
                  { title: 'Телефон', dataIndex: 'phone', key: 'phone', render: (v: string) => v || '—' },
                  { title: 'Email', dataIndex: 'email', key: 'email', render: (v: string) => v || '—' },
                  { title: 'ИНН', dataIndex: 'inn', key: 'inn', render: (v: string) => v || '—' },
                  { title: 'Заявок', key: 'count', dataIndex: ['_count', 'purchaseRequests'] },
                  { title: 'Статус', dataIndex: 'isActive', key: 'isActive', render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? 'Активен' : 'Скрыт'}</Tag> },
                ]}
              />
            </Card>
          ),
        },
      ]} />

      <Modal title="Новая заявка на закупку" open={modalOpen} onCancel={() => setModalOpen(false)} onOk={() => form.submit()} confirmLoading={createMutation.isPending} width={700}>
        <Form form={form} layout="vertical" onFinish={(v) => createMutation.mutate(v)}>
          <Form.Item name="supplierId" label="Поставщик">
            <Select allowClear placeholder="Выберите поставщика" options={(suppliers || []).map((s: any) => ({ value: s.id, label: s.name }))} />
          </Form.Item>
          <Form.List name="items" initialValue={[{}]}>
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <Space key={field.key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                    <Form.Item name={[field.name, 'name']} rules={[{ required: true, message: 'Наименование' }]}>
                      <Input placeholder="Наименование материала" style={{ width: 200 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'quantity']} rules={[{ required: true }]}>
                      <InputNumber placeholder="Кол-во" min={0.01} style={{ width: 100 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'unit']} rules={[{ required: true }]}>
                      <Input placeholder="Ед." style={{ width: 80 }} />
                    </Form.Item>
                    <Form.Item name={[field.name, 'unitPrice']} rules={[{ required: true }]}>
                      <InputNumber placeholder="Цена" min={0} style={{ width: 120 }} />
                    </Form.Item>
                    <Button onClick={() => remove(field.name)} danger>Удалить</Button>
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>Добавить позицию</Button>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>

      <Modal title="Новый поставщик" open={supplierModalOpen} onCancel={() => setSupplierModalOpen(false)} onOk={() => supplierForm.submit()} confirmLoading={supplierMutation.isPending}>
        <Form form={supplierForm} layout="vertical" onFinish={(v) => supplierMutation.mutate(v)}>
          <Form.Item name="name" label="Название" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="contactPerson" label="Контактное лицо"><Input /></Form.Item>
          <Form.Item name="phone" label="Телефон"><Input /></Form.Item>
          <Form.Item name="email" label="Email"><Input /></Form.Item>
          <Form.Item name="inn" label="ИНН"><Input /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
