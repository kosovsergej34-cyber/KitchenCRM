import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Row,
  Skeleton,
  Space,
  Tag,
  Typography,
} from 'antd';
import {
  ArrowRightOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  PlusOutlined,
  ShoppingOutlined,
  TeamOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import { useNavigate } from 'react-router-dom';
import { ordersApi } from '../api';

dayjs.locale('ru');
import api from '../api/client';
import { useAuthStore } from '../hooks/useAuth';
import type { Order, OrderStatus } from '../types';
import { ORDER_STATUS_COLORS, ORDER_STATUS_LABELS } from '../types';

const { Title, Text } = Typography;

type CalendarEvent = {
  id: string;
  type: string;
  title: string;
  startAt: string;
  endAt?: string | null;
  isAllDay?: boolean;
  isCompleted: boolean;
  location?: string | null;
  order?: { id: string; number: string } | null;
  client?: { id: string; firstName: string; lastName: string } | null;
};

const EVENT_LABELS: Record<string, string> = {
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

const EVENT_COLORS: Record<string, string> = {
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

const ACTIVE_STATUSES: OrderStatus[] = [
  'NEW_REQUEST',
  'FIRST_CONTACT',
  'QUALIFICATION',
  'PRELIMINARY_CALC',
  'MEASUREMENT_SCHEDULED',
  'MEASUREMENT_DONE',
  'DESIGNING',
  'DESIGN_REVIEW',
  'CALC_APPROVED',
  'CONTRACT',
  'PREPAYMENT',
  'PRODUCTION_PREP',
  'PRODUCTION_ACCEPTED',
  'MANUFACTURING',
  'READY',
  'DELIVERY',
  'INSTALLATION',
  'ACCEPTANCE',
];

const money = (value: number | string | null | undefined) =>
  new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

function greeting() {
  const hour = dayjs().hour();
  if (hour < 6) return 'Доброй ночи';
  if (hour < 12) return 'Доброе утро';
  if (hour < 18) return 'Добрый день';
  return 'Добрый вечер';
}

function eventDateLabel(event: CalendarEvent) {
  const date = dayjs(event.startAt);
  const today = dayjs();
  if (event.isAllDay) {
    if (date.isSame(today, 'day')) return 'Сегодня, весь день';
    if (date.isSame(today.add(1, 'day'), 'day')) return 'Завтра, весь день';
    return date.format('D MMMM');
  }
  if (date.isSame(today, 'day')) return 'Сегодня, ' + date.format('HH:mm');
  if (date.isSame(today.add(1, 'day'), 'day')) return 'Завтра, ' + date.format('HH:mm');
  return date.format('D MMM, HH:mm');
}

function isEventOverdue(event: CalendarEvent, now: dayjs.Dayjs) {
  const start = dayjs(event.startAt);
  // Событие «весь день» считается просроченным только со следующего дня.
  return event.isAllDay ? start.isBefore(now, 'day') : start.isBefore(now);
}

function StatCard({
  label,
  value,
  hint,
  icon,
  tone,
  loading,
  onClick,
}: {
  label: string;
  value: string;
  hint: string;
  icon: import('react').ReactNode;
  tone: 'green' | 'amber' | 'blue' | 'red';
  loading?: boolean;
  onClick?: () => void;
}) {
  return (
    <Card className={'overview-stat overview-stat-' + tone} bordered={false} onClick={onClick}>
      <div className="overview-stat-top">
        <span className="overview-stat-label">{label}</span>
        <span className="overview-stat-icon">{icon}</span>
      </div>
      {loading ? (
        <Skeleton active title={false} paragraph={{ rows: 1, width: '65%' }} />
      ) : (
        <div className="overview-stat-value">{value}</div>
      )}
      <div className="overview-stat-hint">{hint}</div>
    </Card>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const ordersQuery = useQuery({
    queryKey: ['dashboard-orders'],
    queryFn: () => ordersApi.list({ page: 1, pageSize: 100 }),
    refetchInterval: 60_000,
  });

  const financeQuery = useQuery({
    queryKey: ['dashboard-finance-summary'],
    queryFn: async () => {
      const response = await api.get('/finance/summary');
      return response.data.data;
    },
    refetchInterval: 60_000,
  });

  const eventsQuery = useQuery({
    queryKey: ['dashboard-calendar-events'],
    queryFn: async () => {
      const to = dayjs().add(14, 'day').endOf('day').toISOString();
      // Не ограничиваем нижнюю дату: старое незакрытое дело не должно пропасть с главной.
      const response = await api.get('/calendar', { params: { to } });
      return (response.data.data || []) as CalendarEvent[];
    },
    refetchInterval: 60_000,
  });

  const orders = ordersQuery.data?.data || [];
  const events = eventsQuery.data || [];
  const now = dayjs();

  const activeOrders = orders.filter((order) => ACTIVE_STATUSES.includes(order.status));

  const overdueEvents = events
    .filter((event) => !event.isCompleted && isEventOverdue(event, now))
    .sort((a, b) => dayjs(a.startAt).valueOf() - dayjs(b.startAt).valueOf());

  const upcomingEvents = events
    .filter((event) => !event.isCompleted && !isEventOverdue(event, now))
    .sort((a, b) => dayjs(a.startAt).valueOf() - dayjs(b.startAt).valueOf());

  const attentionEvents = [...overdueEvents, ...upcomingEvents].slice(0, 6);
  const recentOrders = activeOrders.slice(0, 6);
  const isBusy = ordersQuery.isLoading || eventsQuery.isLoading || financeQuery.isLoading;

  const welcomeLine = user?.firstName ? greeting() + ', ' + user.firstName + '!' : greeting() + '!';
  const dateLabel = dayjs().format('dddd, D MMMM YYYY');

  const openEvent = (event: CalendarEvent) => {
    if (event.order?.id) navigate('/orders/' + event.order.id);
    else navigate('/calendar');
  };

  return (
    <div className="dashboard-page">
      <div className="dashboard-welcome">
        <div>
          <Text className="dashboard-date">{dateLabel}</Text>
          <Title level={2}>{welcomeLine}</Title>
          <Text className="dashboard-subtitle">
            Вот что происходит в мастерской. Самое важное — на одном экране.
          </Text>
        </div>
        <Space className="dashboard-main-actions" wrap>
          <Button icon={<PlusOutlined />} onClick={() => navigate('/clients')}>
            Новый клиент
          </Button>
          <Button type="primary" icon={<ShoppingOutlined />} onClick={() => navigate('/orders')}>
            Перейти к заказам
          </Button>
        </Space>
      </div>

      {(ordersQuery.isError || financeQuery.isError || eventsQuery.isError) && (
        <Alert
          className="dashboard-error"
          type="warning"
          showIcon
          message="Не все данные удалось загрузить"
          description="Проверь соединение с сервером. Уже загруженные разделы остаются доступны."
        />
      )}

      <Row gutter={[16, 16]} className="overview-stats">
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            label="Заказы в работе"
            value={String(activeOrders.length)}
            hint="Открытые заказы и проекты"
            icon={<ShoppingOutlined />}
            tone="green"
            loading={ordersQuery.isLoading}
            onClick={() => navigate('/orders')}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            label="Получено от клиентов"
            value={money(financeQuery.data?.totalReceipts)}
            hint="Подтверждённые поступления"
            icon={<DollarOutlined />}
            tone="blue"
            loading={financeQuery.isLoading}
            onClick={() => navigate('/finance')}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            label="Осталось получить"
            value={money(financeQuery.data?.debtorsAmount)}
            hint="Текущая задолженность клиентов"
            icon={<WarningOutlined />}
            tone="amber"
            loading={financeQuery.isLoading}
            onClick={() => navigate('/finance')}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            label="Просроченные дела"
            value={String(overdueEvents.length)}
            hint="Все незакрытые просроченные события"
            icon={<ClockCircleOutlined />}
            tone="red"
            loading={eventsQuery.isLoading}
            onClick={() => navigate('/calendar')}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="dashboard-main-grid">
        <Col xs={24} xl={14}>
          <Card
            className="dashboard-panel"
            bordered={false}
            title={
              <div className="panel-title">
                <span className="panel-title-icon panel-title-icon-green"><CalendarOutlined /></span>
                <span>
                  <strong>План и напоминания</strong>
                  <small>Просроченное и ближайшие события</small>
                </span>
              </div>
            }
            extra={<Button type="link" onClick={() => navigate('/calendar')}>Весь календарь <ArrowRightOutlined /></Button>}
          >
            {eventsQuery.isLoading ? (
              <Skeleton active paragraph={{ rows: 4 }} />
            ) : attentionEvents.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Пока нет просроченных дел и ближайших событий"
              />
            ) : (
              <div className="attention-list">
                {attentionEvents.map((event) => {
                  const isOverdue = isEventOverdue(event, now);
                  return (
                    <button
                      type="button"
                      className={'attention-row' + (isOverdue ? ' attention-row-overdue' : '')}
                      key={event.id}
                      onClick={() => openEvent(event)}
                    >
                      <span className="attention-date">
                        <strong>{dayjs(event.startAt).format('DD')}</strong>
                        <small>{dayjs(event.startAt).format('MMM')}</small>
                      </span>
                      <span className="attention-content">
                        <strong>{event.title}</strong>
                        <small>
                          {eventDateLabel(event)}
                          {event.client ? ' · ' + event.client.firstName + ' ' + event.client.lastName : ''}
                          {event.order?.number ? ' · ' + event.order.number : ''}
                        </small>
                      </span>
                      <span className="attention-tags">
                        {isOverdue ? <Tag color="red">Просрочено</Tag> : <Tag color={EVENT_COLORS[event.type] || 'default'}>{EVENT_LABELS[event.type] || event.type}</Tag>}
                        <ArrowRightOutlined />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} xl={10}>
          <Card
            className="dashboard-panel quick-panel"
            bordered={false}
            title={
              <div className="panel-title">
                <span className="panel-title-icon panel-title-icon-amber"><PlusOutlined /></span>
                <span>
                  <strong>Быстрые действия</strong>
                  <small>Часто используемые разделы</small>
                </span>
              </div>
            }
          >
            <div className="quick-actions">
              <button type="button" onClick={() => navigate('/clients')}>
                <span className="quick-action-icon quick-action-green"><TeamOutlined /></span>
                <span><strong>Добавить клиента</strong><small>Контакты и источник обращения</small></span>
                <ArrowRightOutlined />
              </button>
              <button type="button" onClick={() => navigate('/orders')}>
                <span className="quick-action-icon quick-action-blue"><ShoppingOutlined /></span>
                <span><strong>Создать заказ</strong><small>Начать новый проект мебели</small></span>
                <ArrowRightOutlined />
              </button>
              <button type="button" onClick={() => navigate('/finance')}>
                <span className="quick-action-icon quick-action-amber"><DollarOutlined /></span>
                <span><strong>Открыть финансы</strong><small>Платежи и задолженности клиентов</small></span>
                <ArrowRightOutlined />
              </button>
              <button type="button" onClick={() => navigate('/calendar')}>
                <span className="quick-action-icon quick-action-violet"><CalendarOutlined /></span>
                <span><strong>Открыть календарь</strong><small>Замеры, встречи и контроль сроков</small></span>
                <ArrowRightOutlined />
              </button>
            </div>
          </Card>
        </Col>
      </Row>

      <Card
        className="dashboard-panel recent-orders-panel"
        bordered={false}
        title={
          <div className="panel-title">
            <span className="panel-title-icon panel-title-icon-blue"><ShoppingOutlined /></span>
            <span>
              <strong>Текущие заказы</strong>
              <small>Последние активные проекты</small>
            </span>
          </div>
        }
        extra={<Button type="link" onClick={() => navigate('/orders')}>Все заказы <ArrowRightOutlined /></Button>}
      >
        {ordersQuery.isLoading ? (
          <Skeleton active paragraph={{ rows: 3 }} />
        ) : recentOrders.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Активных заказов пока нет" />
        ) : (
          <div className="orders-list">
            {recentOrders.map((order: Order) => {
              const balance = Math.max(0, Number(order.totalAmount || 0) - Number(order.paidAmount || 0));
              return (
                <button
                  type="button"
                  className="order-list-row"
                  key={order.id}
                  onClick={() => navigate('/orders/' + order.id)}
                >
                  <span className="order-number">
                    <strong>{order.number}</strong>
                    <small>{order.client ? order.client.firstName + ' ' + order.client.lastName : 'Клиент не указан'}</small>
                  </span>
                  <span className="order-stage">
                    <Tag color={ORDER_STATUS_COLORS[order.status]}>{ORDER_STATUS_LABELS[order.status]}</Tag>
                  </span>
                  <span className="order-total">
                    <strong>{money(order.totalAmount)}</strong>
                    <small>Стоимость заказа</small>
                  </span>
                  <span className="order-balance">
                    <strong>{money(balance)}</strong>
                    <small>Остаток к оплате</small>
                  </span>
                  <ArrowRightOutlined className="order-row-arrow" />
                </button>
              );
            })}
          </div>
        )}
      </Card>

      <div className="dashboard-bottom-note">
        <CheckCircleOutlined />
        <span>Изменения в заказах, оплатах и событиях сохраняются в общей базе CRM.</span>
        {isBusy && <span className="dashboard-sync">Обновление данных…</span>}
      </div>
    </div>
  );
}
