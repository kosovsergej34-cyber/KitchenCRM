import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  App,
  Badge,
  Button,
  Calendar as AntCalendar,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Empty,
  Form,
  Input,
  List,
  Modal,
  Row,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import { CheckCircleOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import type { Dayjs } from 'dayjs';

dayjs.locale('ru');
import api from '../api/client';
import { ordersApi } from '../api';

const { Title, Text } = Typography;

const TYPE_LABELS: Record<string, string> = {
  MEASUREMENT: 'Замер',
  CLIENT_MEETING: 'Встреча',
  DESIGN_REVIEW: 'Согласование',
  PRODUCTION_DEADLINE: 'Срок производства',
  DELIVERY: 'Доставка',
  INSTALLATION: 'Монтаж',
  PAYMENT_DUE: 'Оплата',
  REMINDER: 'Напоминание',
  OTHER: 'Другое',
};

const TYPE_COLORS: Record<string, string> = {
  MEASUREMENT: 'blue',
  CLIENT_MEETING: 'cyan',
  DESIGN_REVIEW: 'gold',
  PRODUCTION_DEADLINE: 'orange',
  DELIVERY: 'lime',
  INSTALLATION: 'green',
  PAYMENT_DUE: 'red',
  REMINDER: 'purple',
  OTHER: 'default',
};

const TYPE_DOT_COLORS: Record<string, string> = {
  MEASUREMENT: '#4c86c6',
  CLIENT_MEETING: '#55a6b0',
  DESIGN_REVIEW: '#c69a43',
  PRODUCTION_DEADLINE: '#cf8744',
  DELIVERY: '#8fae53',
  INSTALLATION: '#5e9767',
  PAYMENT_DUE: '#c75d5d',
  REMINDER: '#9275b5',
  OTHER: '#9aa49c',
};

const TYPE_OPTIONS = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));

type CalendarEvent = {
  id: string;
  type: string;
  title: string;
  description?: string | null;
  startAt: string;
  endAt?: string | null;
  isAllDay: boolean;
  isCompleted: boolean;
  location?: string | null;
  order?: { id: string; number: string } | null;
  client?: { id: string; firstName: string; lastName: string } | null;
};

type NewEventValues = {
  type: string;
  title: string;
  description?: string;
  startAt: Dayjs;
  endAt?: Dayjs;
  isAllDay?: boolean;
  orderId?: string;
  location?: string;
};

function eventTime(event: CalendarEvent) {
  if (event.isAllDay) return 'Весь день';
  const start = dayjs(event.startAt).format('HH:mm');
  return event.endAt ? start + '–' + dayjs(event.endAt).format('HH:mm') : start;
}

export default function CalendarPage() {
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm<NewEventValues>();
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const isAllDay = Form.useWatch('isAllDay', form);

  const eventsQuery = useQuery({
    queryKey: ['calendar-events'],
    queryFn: async () => {
      const { data } = await api.get('/calendar');
      return (data.data || []) as CalendarEvent[];
    },
  });

  const ordersQuery = useQuery({
    queryKey: ['calendar-order-options'],
    queryFn: () => ordersApi.list({ page: 1, pageSize: 100 }),
    staleTime: 60_000,
  });

  const createMutation = useMutation({
    mutationFn: (values: NewEventValues) => {
      const startAt = isAllDay ? values.startAt.startOf('day') : values.startAt;
      return api.post('/calendar', {
        type: values.type,
        title: values.title.trim(),
        description: values.description?.trim() || undefined,
        startAt: startAt.toISOString(),
        endAt: !values.isAllDay && values.endAt ? values.endAt.toISOString() : undefined,
        isAllDay: Boolean(values.isAllDay),
        orderId: values.orderId || undefined,
        location: values.location?.trim() || undefined,
      });
    },
    onSuccess: () => {
      message.success('Событие добавлено в календарь');
      setCreateOpen(false);
      form.resetFields();
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-today'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-calendar-events'] });
    },
    onError: (error: any) => message.error(error.response?.data?.message || 'Не удалось создать событие'),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => api.patch('/calendar/' + id + '/toggle'),
    onSuccess: () => {
      message.success('Статус события обновлён');
      queryClient.invalidateQueries({ queryKey: ['calendar-events'] });
      queryClient.invalidateQueries({ queryKey: ['calendar-today'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-calendar-events'] });
    },
    onError: (error: any) => message.error(error.response?.data?.message || 'Не удалось изменить статус события'),
  });

  const events = eventsQuery.data || [];
  const selectedEvents = events
    .filter((event) => dayjs(event.startAt).isSame(selectedDate, 'day'))
    .sort((a, b) => dayjs(a.startAt).valueOf() - dayjs(b.startAt).valueOf());

  const orderOptions = (ordersQuery.data?.data || []).map((order) => ({
    value: order.id,
    label: order.number + ' — ' + (order.client
      ? order.client.firstName + ' ' + order.client.lastName
      : 'клиент не указан'),
  }));

  const openCreate = () => {
    form.resetFields();
    form.setFieldsValue({
      type: 'REMINDER',
      startAt: selectedDate.isSame(dayjs(), 'day') ? dayjs().add(1, 'hour') : selectedDate.hour(10).minute(0),
      isAllDay: false,
    });
    setCreateOpen(true);
  };

  const dateCellRender = (date: Dayjs) => {
    const dayEvents = events
      .filter((event) => dayjs(event.startAt).isSame(date, 'day') && !event.isCompleted)
      .sort((a, b) => dayjs(a.startAt).valueOf() - dayjs(b.startAt).valueOf());
    if (dayEvents.length === 0) return null;

    return (
      <div className="calendar-cell-events">
        {dayEvents.slice(0, 2).map((event) => (
          <div className="calendar-cell-event" key={event.id}>
            <Badge color={TYPE_DOT_COLORS[event.type] || '#9aa49c'} />
            <span>{event.title}</span>
          </div>
        ))}
        {dayEvents.length > 2 && <small>+{dayEvents.length - 2} ещё</small>}
      </div>
    );
  };

  return (
    <div className="calendar-page">
      <div className="calendar-page-header">
        <div>
          <Title level={3}>План работ</Title>
          <Text type="secondary">Замеры, встречи, сроки производства, доставки и напоминания</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Новое событие
        </Button>
      </div>

      <Row gutter={[16, 16]} className="calendar-page-grid">
        <Col xs={24} xl={16}>
          <Card className="calendar-main-card" loading={eventsQuery.isLoading}>
            <AntCalendar
              value={selectedDate}
              onSelect={(date) => setSelectedDate(date)}
              cellRender={(date, info) => info.type === 'date' ? dateCellRender(date) : null}
            />
          </Card>
        </Col>

        <Col xs={24} xl={8}>
          <Card
            className="calendar-day-card"
            title={
              <div className="calendar-day-heading">
                <strong>{selectedDate.format('D MMMM')}</strong>
                <span>{selectedDate.format('dddd')}</span>
              </div>
            }
            extra={<Tag>{selectedEvents.length}</Tag>}
          >
            {eventsQuery.isLoading ? (
              <div className="calendar-list-loading">Загружаем события…</div>
            ) : selectedEvents.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="На этот день событий нет"
              >
                <Button type="primary" ghost icon={<PlusOutlined />} onClick={openCreate}>
                  Добавить событие
                </Button>
              </Empty>
            ) : (
              <List
                className="calendar-events-list"
                dataSource={selectedEvents}
                renderItem={(event) => (
                  <List.Item
                    key={event.id}
                    actions={[
                      event.isCompleted ? (
                        <Tag color="success" key="completed">Готово</Tag>
                      ) : (
                        <Button
                          key="complete"
                          type="text"
                          size="small"
                          icon={<CheckCircleOutlined />}
                          loading={toggleMutation.isPending}
                          onClick={() => toggleMutation.mutate(event.id)}
                        >
                          Готово
                        </Button>
                      ),
                    ]}
                  >
                    <div className={'calendar-event-content' + (event.isCompleted ? ' is-completed' : '')}>
                      <div className="calendar-event-meta">
                        <Tag color={TYPE_COLORS[event.type] || 'default'}>{TYPE_LABELS[event.type] || event.type}</Tag>
                        <span>{eventTime(event)}</span>
                      </div>
                      <strong>{event.title}</strong>
                      {(event.order?.number || event.client) && (
                        <small>
                          {event.order?.number ? 'Заказ ' + event.order.number : ''}
                          {event.client ? (event.order?.number ? ' · ' : '') + event.client.firstName + ' ' + event.client.lastName : ''}
                        </small>
                      )}
                      {event.location && <small>{event.location}</small>}
                    </div>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>

      <Modal
        title="Новое событие"
        open={createOpen}
        onCancel={() => {
          setCreateOpen(false);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Сохранить"
        cancelText="Отмена"
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => createMutation.mutate(values)}
        >
          <Form.Item name="title" label="Название" rules={[{ required: true, whitespace: true, message: 'Укажите название события' }]}>
            <Input placeholder="Например, замер кухни у клиента" maxLength={160} />
          </Form.Item>
          <Form.Item name="type" label="Тип события" rules={[{ required: true }]}>
            <Select options={TYPE_OPTIONS} />
          </Form.Item>
          <Form.Item name="startAt" label="Дата и время" rules={[{ required: true, message: 'Укажите дату и время' }]}>
            <DatePicker
              style={{ width: '100%' }}
              format="DD.MM.YYYY HH:mm"
              showTime={!isAllDay}
              placeholder="Выберите дату и время"
            />
          </Form.Item>
          <Form.Item name="isAllDay" valuePropName="checked">
            <Checkbox>На весь день</Checkbox>
          </Form.Item>
          <Form.Item name="endAt" label="Окончание (необязательно)">
            <DatePicker
              style={{ width: '100%' }}
              format="DD.MM.YYYY HH:mm"
              showTime
              placeholder="Дата и время окончания"
              disabled={Boolean(isAllDay)}
            />
          </Form.Item>
          <Form.Item name="orderId" label="Связать с заказом (необязательно)">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              loading={ordersQuery.isLoading}
              options={orderOptions}
              placeholder="Выберите заказ"
            />
          </Form.Item>
          <Form.Item name="location" label="Адрес или место (необязательно)">
            <Input placeholder="Адрес замера или монтажа" maxLength={250} />
          </Form.Item>
          <Form.Item name="description" label="Комментарий (необязательно)">
            <Input.TextArea rows={2} placeholder="Что важно не забыть" maxLength={1000} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
