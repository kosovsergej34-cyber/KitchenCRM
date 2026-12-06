import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  App,
  Card,
  Descriptions,
  Tag,
  Button,
  Spin,
  Typography,
  Tabs,
  Table,
  Timeline,
  Space,
  Empty,
  Statistic,
  Row,
  Col,
  Progress,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Popconfirm,
} from 'antd';
import { ArrowLeftOutlined, PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import api from '../api/client';
import { ordersApi } from '../api';
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS, ORDER_STATUS_FLOW, type OrderStatus } from '../types';

const { Title, Text } = Typography;

const COST_CATEGORY_LABELS: Record<string, string> = {
  corpus: 'Корпус',
  facades: 'Фасады',
  hardware: 'Фурнитура',
  countertop: 'Столешница',
  extras: 'Дополнения',
  production: 'Производство',
  delivery: 'Доставка',
  installation: 'Монтаж',
  other: 'Прочее',
};

const COST_CATEGORY_OPTIONS = Object.entries(COST_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));

const fmtMoney = (v: string | number) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [costModalOpen, setCostModalOpen] = useState(false);
  const [editingCost, setEditingCost] = useState<any | null>(null);
  const [costForm] = Form.useForm();

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: () => ordersApi.getById(id!),
    enabled: !!id,
  });

  // Загружаем связанные данные
  const { data: stages } = useQuery({
    queryKey: ['stages', id],
    queryFn: async () => { const { data } = await api.get(`/stages/${id}`); return data.data; },
    enabled: !!id,
  });

  const { data: progress } = useQuery({
    queryKey: ['stages-progress', id],
    queryFn: async () => { const { data } = await api.get(`/stages/${id}/progress`); return data.data; },
    enabled: !!id,
  });

  const { data: costs } = useQuery({
    queryKey: ['costs-summary', id],
    queryFn: async () => { const { data } = await api.get(`/costs/${id}/summary`); return data.data; },
    enabled: !!id,
  });

  const { data: costItems } = useQuery({
    queryKey: ['cost-items', id],
    queryFn: async () => { const { data } = await api.get(`/costs/${id}`); return data.data; },
    enabled: !!id,
  });

  const { data: measurements } = useQuery({
    queryKey: ['order-measurements', id],
    queryFn: async () => { const { data } = await api.get('/measurements', { params: { orderId: id, pageSize: 10 } }); return data.data; },
    enabled: !!id,
  });

  const { data: designs } = useQuery({
    queryKey: ['order-designs', id],
    queryFn: async () => { const { data } = await api.get('/designs', { params: { orderId: id, pageSize: 10 } }); return data.data; },
    enabled: !!id,
  });

  const { data: documents } = useQuery({
    queryKey: ['order-documents', id],
    queryFn: async () => { const { data } = await api.get('/documents', { params: { orderId: id, pageSize: 50 } }); return data.data; },
    enabled: !!id,
  });

  const { data: payments } = useQuery({
    queryKey: ['order-payments', id],
    queryFn: async () => { const { data } = await api.get('/finance/payments', { params: { orderId: id, pageSize: 50 } }); return data.data; },
    enabled: !!id,
  });

  const { data: productionJobs } = useQuery({
    queryKey: ['order-production', id],
    queryFn: async () => { const { data } = await api.get('/production/jobs', { params: { orderId: id, pageSize: 50 } }); return data.data || []; },
    enabled: !!id,
  });

  const { data: deliveries } = useQuery({
    queryKey: ['order-deliveries', id],
    queryFn: async () => { const { data } = await api.get('/deliveries', { params: { orderId: id, pageSize: 10 } }); return data.data; },
    enabled: !!id,
  });

  const { data: installations } = useQuery({
    queryKey: ['order-installations', id],
    queryFn: async () => { const { data } = await api.get('/installations', { params: { orderId: id, pageSize: 10 } }); return data.data; },
    enabled: !!id,
  });

  const refreshOrderFinance = () => {
    queryClient.invalidateQueries({ queryKey: ['cost-items', id] });
    queryClient.invalidateQueries({ queryKey: ['costs-summary', id] });
    queryClient.invalidateQueries({ queryKey: ['order', id] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-orders'] });
  };

  const saveCostMutation = useMutation({
    mutationFn: async ({ values, costId }: { values: any; costId?: string }) => {
      const common = {
        plannedCost: Number(values.plannedCost || 0),
        actualCost: Number(values.actualCost || 0),
        notes: values.notes?.trim() || undefined,
      };
      if (costId) {
        await api.patch('/costs/' + costId, common);
        return;
      }
      await api.post('/costs', {
        ...common,
        orderId: id,
        category: values.category,
        name: values.name.trim(),
      });
    },
    onSuccess: () => {
      message.success(editingCost ? 'Расход обновлён' : 'Статья затрат добавлена');
      setCostModalOpen(false);
      setEditingCost(null);
      costForm.resetFields();
      refreshOrderFinance();
    },
    onError: (error: any) => message.error(error.response?.data?.message || 'Не удалось сохранить расход'),
  });

  const deleteCostMutation = useMutation({
    mutationFn: (costId: string) => api.delete('/costs/' + costId),
    onSuccess: () => {
      message.success('Статья затрат удалена');
      refreshOrderFinance();
    },
    onError: (error: any) => message.error(error.response?.data?.message || 'Не удалось удалить расход'),
  });

  const openNewCost = () => {
    setEditingCost(null);
    costForm.resetFields();
    costForm.setFieldsValue({ category: 'other', plannedCost: 0, actualCost: 0 });
    setCostModalOpen(true);
  };

  const openEditCost = (item: any) => {
    setEditingCost(item);
    costForm.setFieldsValue({
      name: item.name,
      category: item.category,
      plannedCost: Number(item.plannedCost || 0),
      actualCost: Number(item.actualCost || 0),
      notes: item.notes || '',
    });
    setCostModalOpen(true);
  };

  if (isLoading) return <div style={{ textAlign: 'center', padding: 48 }}><Spin size="large" /></div>;
  if (!order) return <div>Заказ не найден</div>;

  const currentStatusIdx = ORDER_STATUS_FLOW.indexOf(order.status);
  const timelineItems = ORDER_STATUS_FLOW.map((s, idx) => ({
    color: idx < currentStatusIdx ? 'green' : idx === currentStatusIdx ? 'blue' : 'gray',
    children: <span style={{ fontWeight: idx === currentStatusIdx ? 700 : 400 }}>{ORDER_STATUS_LABELS[s]}</span>,
  }));

  const tabs = [
    {
      key: 'overview',
      label: 'Обзор',
      children: (
        <div>
          <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={12} xl={8}>
              <Card>
                <div style={{ marginBottom: 8 }}>Ход выполнения</div>
                <Progress percent={progress?.percentage || 0} format={() => `${progress?.completed || 0} / ${progress?.total || 20}`} />
                <div style={{ marginTop: 4, fontSize: 12, color: '#999' }}>этапов завершено</div>
              </Card>
            </Col>
            <Col xs={24} sm={12} xl={8}><Card><Statistic title="Стоимость заказа" value={fmtMoney(order.totalAmount)} /></Card></Col>
            <Col xs={24} sm={12} xl={8}><Card><Statistic title="Получено от клиента" value={fmtMoney(order.paidAmount)} valueStyle={{ color: '#52c41a' }} /></Card></Col>
          </Row>
          <Row gutter={[12, 12]}>
            <Col xs={24} sm={12} xl={8}><Card><Statistic title="Себестоимость" value={fmtMoney(costs?.totalActual || 0)} valueStyle={{ color: '#fa8c16' }} /></Card></Col>
            <Col xs={24} sm={12} xl={8}><Card><Statistic title="Прибыль" value={fmtMoney(costs?.profit || 0)} valueStyle={{ color: costs?.profit > 0 ? '#52c41a' : '#cf1322' }} /></Card></Col>
            <Col xs={24} sm={12} xl={8}><Card><Statistic title="Маржинальность" value={`${costs?.margin || 0}%`} /></Card></Col>
          </Row>
        </div>
      ),
    },
    {
      key: 'client',
      label: 'Клиент',
      children: (
        <Card>
          <Descriptions column={2} bordered>
            <Descriptions.Item label="Имя">{order.client ? `${order.client.firstName} ${order.client.lastName}` : '—'}</Descriptions.Item>
            <Descriptions.Item label="Телефон">{order.client?.phone || '—'}</Descriptions.Item>
            <Descriptions.Item label="Email">{order.client?.email || '—'}</Descriptions.Item>
            <Descriptions.Item label="Адрес">{order.client?.address || '—'}</Descriptions.Item>
          </Descriptions>
        </Card>
      ),
    },
    {
      key: 'measurement',
      label: 'Замер',
      children: (
        <Card>
          {measurements && measurements.length > 0 ? (
            <Table rowKey="id" dataSource={measurements} pagination={false} size="small" columns={[
              { title: 'Адрес', dataIndex: 'address', key: 'address' },
              { title: 'Замерщик', key: 'measurer', render: (_: any, r: any) => r.measurer ? `${r.measurer.firstName} ${r.measurer.lastName}` : '—' },
              { title: 'Дата', dataIndex: 'scheduledAt', key: 'scheduledAt', render: (v: string) => new Date(v).toLocaleString('ru-RU') },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag>{v}</Tag> },
              { title: 'Заметки', dataIndex: 'notes', key: 'notes', ellipsis: true },
            ]} />
          ) : <Empty description="Замеры не назначены" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </Card>
      ),
    },
    {
      key: 'design',
      label: 'Проект',
      children: (
        <Card>
          {designs && designs.length > 0 ? (
            <Table rowKey="id" dataSource={designs} pagination={false} size="small" columns={[
              { title: 'Версия', dataIndex: 'version', key: 'version', render: (v: number) => `v${v}` },
              { title: 'Дизайнер', key: 'designer', render: (_: any, r: any) => r.designer ? `${r.designer.firstName} ${r.designer.lastName}` : '—' },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={v === 'APPROVED' ? 'green' : v === 'REVIEW' ? 'gold' : 'default'}>{v}</Tag> },
              { title: 'Файл', dataIndex: 'fileUrl', key: 'fileUrl', render: (v: string) => v ? <a href={v} target="_blank" rel="noreferrer">Открыть</a> : '—' },
              { title: 'Создан', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
            ]} />
          ) : <Empty description="Проекты не созданы" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </Card>
      ),
    },
    {
      key: 'items',
      label: 'Комплектация',
      children: (
        <Card>
          {order.items && order.items.length > 0 ? (
            <Table rowKey="id" dataSource={order.items} pagination={false} size="small" columns={[
              { title: 'Наименование', dataIndex: 'name', key: 'name' },
              { title: 'Кол-во', dataIndex: 'quantity', key: 'quantity', width: 80 },
              { title: 'Цена', dataIndex: 'unitPrice', key: 'unitPrice', align: 'right' as const, render: (v: string) => fmtMoney(v) },
              { title: 'Сумма', key: 'sum', align: 'right' as const, render: (_: any, r: any) => fmtMoney(Number(r.unitPrice) * r.quantity) },
            ]} />
          ) : <Empty description="Позиции не добавлены" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </Card>
      ),
    },
    {
      key: 'costs',
      label: 'Смета и расходы',
      children: (
        <div className="order-costs-tab">
          <Card
            title="Себестоимость заказа"
            extra={<Button type="primary" icon={<PlusOutlined />} onClick={openNewCost}>Добавить расход</Button>}
          >
            {costItems && costItems.length > 0 ? (
              <Table
                rowKey="id"
                dataSource={costItems}
                pagination={false}
                size="small"
                scroll={{ x: 760 }}
                columns={[
                  { title: 'Статья затрат', dataIndex: 'name', key: 'name', width: 180 },
                  { title: 'Категория', dataIndex: 'category', key: 'category', width: 130, render: (v: string) => <Tag>{COST_CATEGORY_LABELS[v] || v}</Tag> },
                  { title: 'План', dataIndex: 'plannedCost', key: 'plannedCost', align: 'right' as const, width: 120, render: (v: string) => fmtMoney(v) },
                  { title: 'Факт', dataIndex: 'actualCost', key: 'actualCost', align: 'right' as const, width: 120, render: (v: string) => fmtMoney(v) },
                  { title: 'Отклонение', key: 'variance', align: 'right' as const, width: 130, render: (_: any, r: any) => {
                    const value = Number(r.actualCost) - Number(r.plannedCost);
                    return <span style={{ color: value > 0 ? '#b45d56' : '#527b59' }}>{fmtMoney(value)}</span>;
                  }},
                  { title: 'Действия', key: 'actions', width: 110, render: (_: any, item: any) => (
                    <Space size={4}>
                      <Button type="text" size="small" icon={<EditOutlined />} aria-label="Изменить расход" onClick={() => openEditCost(item)} />
                      <Popconfirm
                        title="Удалить статью затрат?"
                        description="Сумма себестоимости заказа будет пересчитана."
                        okText="Удалить"
                        cancelText="Отмена"
                        okButtonProps={{ danger: true, loading: deleteCostMutation.isPending }}
                        onConfirm={() => deleteCostMutation.mutate(item.id)}
                      >
                        <Button type="text" danger size="small" icon={<DeleteOutlined />} aria-label="Удалить расход" />
                      </Popconfirm>
                    </Space>
                  )},
                ]}
              />
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Расходы по заказу ещё не добавлены"
              >
                <Button type="primary" ghost icon={<PlusOutlined />} onClick={openNewCost}>Добавить первую статью</Button>
              </Empty>
            )}

            <Row gutter={[12, 12]} className="order-costs-summary" style={{ marginTop: 20 }}>
              <Col xs={24} sm={12} xl={6}><Statistic title="Плановая себестоимость" value={fmtMoney(costs?.totalPlanned || 0)} /></Col>
              <Col xs={24} sm={12} xl={6}><Statistic title="Фактические расходы" value={fmtMoney(costs?.totalActual || 0)} valueStyle={{ color: '#ad8651' }} /></Col>
              <Col xs={24} sm={12} xl={6}><Statistic title="Расчётная прибыль" value={fmtMoney(costs?.profit || 0)} valueStyle={{ color: Number(costs?.profit || 0) >= 0 ? '#527b59' : '#b45d56' }} /></Col>
              <Col xs={24} sm={12} xl={6}><Statistic title="Маржинальность" value={`${costs?.margin || 0}%`} /></Col>
            </Row>
          </Card>
        </div>
      ),
    },
    {
      key: 'documents',
      label: 'Договор',
      children: (
        <Card>
          {documents && documents.length > 0 ? (
            <Table rowKey="id" dataSource={documents} pagination={false} size="small" columns={[
              { title: 'Номер', dataIndex: 'number', key: 'number', render: (v: string) => <strong>{v}</strong> },
              { title: 'Тип', dataIndex: 'type', key: 'type', render: (v: string) => <Tag color="blue">{v}</Tag> },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={v === 'SIGNED' ? 'green' : 'default'}>{v}</Tag> },
              { title: 'Подписан', dataIndex: 'signedAt', key: 'signedAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
            ]} />
          ) : <Empty description="Документы не созданы" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </Card>
      ),
    },
    {
      key: 'production',
      label: 'Производство',
      children: (
        <Card>
          {productionJobs && productionJobs.length > 0 ? (
            <Table rowKey="id" dataSource={productionJobs} pagination={false} size="small" columns={[
              { title: 'Партнёр', key: 'partner', render: (_: any, r: any) => r.partner?.name || '—' },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color="orange">{v}</Tag> },
              { title: 'Срок', dataIndex: 'deadline', key: 'deadline', render: (v: string) => new Date(v).toLocaleDateString('ru-RU') },
              { title: 'Начат', dataIndex: 'startedAt', key: 'startedAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
            ]} />
          ) : <Empty description="Производственные задания не созданы" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </Card>
      ),
    },
    {
      key: 'delivery',
      label: 'Доставка',
      children: (
        <Card>
          {deliveries && deliveries.length > 0 ? (
            <Table rowKey="id" dataSource={deliveries} pagination={false} size="small" columns={[
              { title: 'Адрес', dataIndex: 'address', key: 'address' },
              { title: 'Дата', dataIndex: 'scheduledAt', key: 'scheduledAt', render: (v: string) => new Date(v).toLocaleString('ru-RU') },
              { title: 'Водитель', dataIndex: 'driverName', key: 'driverName', render: (v: string) => v || '—' },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag>{v}</Tag> },
            ]} />
          ) : <Empty description="Доставка не назначена" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </Card>
      ),
    },
    {
      key: 'installation',
      label: 'Монтаж',
      children: (
        <Card>
          {installations && installations.length > 0 ? (
            <Table rowKey="id" dataSource={installations} pagination={false} size="small" columns={[
              { title: 'Бригадир', key: 'teamLead', render: (_: any, r: any) => r.teamLead ? `${r.teamLead.firstName} ${r.teamLead.lastName}` : '—' },
              { title: 'Адрес', dataIndex: 'address', key: 'address' },
              { title: 'Дата', dataIndex: 'scheduledAt', key: 'scheduledAt', render: (v: string) => new Date(v).toLocaleString('ru-RU') },
              { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag>{v}</Tag> },
            ]} />
          ) : <Empty description="Монтаж не назначен" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </Card>
      ),
    },
    {
      key: 'finance',
      label: 'Финансы',
      children: (
        <Card>
          <Row gutter={[12, 12]} className="order-finance-summary" style={{ marginBottom: 16 }}>
            <Col xs={24} sm={12} xl={8}>
              <Statistic title="Стоимость заказа" value={fmtMoney(order.totalAmount)} />
            </Col>
            <Col xs={24} sm={12} xl={8}>
              <Statistic title="Получено от клиента" value={fmtMoney(order.paidAmount)} valueStyle={{ color: '#527b59' }} />
            </Col>
            <Col xs={24} sm={12} xl={8}>
              <Statistic title="Остаток к оплате" value={fmtMoney(Math.max(0, Number(order.totalAmount) - Number(order.paidAmount)))} valueStyle={{ color: '#b45d56' }} />
            </Col>
          </Row>
          {payments && payments.length > 0 ? (
            <Table
              rowKey="id"
              dataSource={payments}
              pagination={false}
              size="small"
              scroll={{ x: 620 }}
              columns={[
                { title: 'Сумма', dataIndex: 'amount', key: 'amount', align: 'right' as const, render: (v: string) => fmtMoney(v) },
                { title: 'Тип', dataIndex: 'type', key: 'type', render: (v: string) => <Tag>{v}</Tag> },
                { title: 'Способ', dataIndex: 'method', key: 'method' },
                { title: 'Статус', dataIndex: 'status', key: 'status', render: (v: string) => <Tag color={v === 'COMPLETED' ? 'green' : 'gold'}>{v}</Tag> },
                { title: 'Дата', dataIndex: 'paidAt', key: 'paidAt', render: (v: string) => v ? new Date(v).toLocaleDateString('ru-RU') : '—' },
              ]}
            />
          ) : <Empty description="Платежей пока нет" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
        </Card>
      ),
    },
    {
      key: 'timeline',
      label: 'История',
      children: (
        <Card title="Жизненный цикл заказа (20 этапов)">
          <Timeline items={timelineItems} />
        </Card>
      ),
    },
  ];

  return (
    <div className="order-detail-page">
      <Space wrap className="order-detail-header" style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/orders')}>К списку</Button>
        <Title level={3} style={{ margin: 0 }}>Заказ {order.number}</Title>
        <Tag color={ORDER_STATUS_COLORS[order.status]}>{ORDER_STATUS_LABELS[order.status]}</Tag>
      </Space>

      <Tabs className="order-detail-tabs" items={tabs} />

      <Modal
        title={editingCost ? 'Изменить расход' : 'Новая статья затрат'}
        open={costModalOpen}
        onCancel={() => {
          setCostModalOpen(false);
          setEditingCost(null);
          costForm.resetFields();
        }}
        onOk={() => costForm.submit()}
        confirmLoading={saveCostMutation.isPending}
        okText="Сохранить"
        cancelText="Отмена"
        destroyOnClose
      >
        <Form
          form={costForm}
          layout="vertical"
          onFinish={(values) => saveCostMutation.mutate({ values, costId: editingCost?.id })}
        >
          <Form.Item
            name="name"
            label="Название расхода"
            rules={[{ required: true, whitespace: true, message: 'Укажите статью затрат' }]}
          >
            <Input placeholder="Например, фурнитура Blum" maxLength={160} disabled={Boolean(editingCost)} />
          </Form.Item>
          <Form.Item name="category" label="Категория" rules={[{ required: true }]}>
            <Select options={COST_CATEGORY_OPTIONS} disabled={Boolean(editingCost)} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="plannedCost" label="План, ₽" rules={[{ required: true, message: 'Укажите плановую сумму' }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="actualCost" label="Факт, ₽" rules={[{ required: true, message: 'Укажите фактическую сумму' }]}>
                <InputNumber min={0} precision={2} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="notes" label="Комментарий">
            <Input.TextArea rows={3} maxLength={1000} placeholder="Поставщик, чек, детали расхода…" />
          </Form.Item>
          {editingCost && (
            <Text type="secondary">
              Название и категория не меняются после создания статьи. Для другой категории добавьте новую статью.
            </Text>
          )}
        </Form>
      </Modal>
    </div>
  );
}
