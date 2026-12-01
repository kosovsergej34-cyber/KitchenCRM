import { useQuery } from '@tanstack/react-query';
import { Calendar as AntCalendar, Card, Typography, List, Tag, Badge, Row, Col, Empty } from 'antd';
import dayjs from 'dayjs';
import api from '../api/client';

const { Title } = Typography;

const TYPE_LABELS: Record<string, string> = {
  MEASUREMENT: 'Замер', CLIENT_MEETING: 'Встреча', DESIGN_REVIEW: 'Согласование',
  PRODUCTION_DEADLINE: 'Срок производства', DELIVERY: 'Доставка', INSTALLATION: 'Монтаж',
  PAYMENT_DUE: 'Оплата', REMINDER: 'Напоминание', OTHER: 'Другое',
};
const TYPE_COLORS: Record<string, string> = {
  MEASUREMENT: 'blue', CLIENT_MEETING: 'cyan', DESIGN_REVIEW: 'gold',
  PRODUCTION_DEADLINE: 'orange', DELIVERY: 'lime', INSTALLATION: 'green',
  PAYMENT_DUE: 'red', REMINDER: 'purple', OTHER: 'default',
};

export default function CalendarPage() {
  const { data: events } = useQuery({
    queryKey: ['calendar-events'],
    queryFn: async () => { const { data } = await api.get('/calendar'); return data.data; },
  });

  const { data: today } = useQuery({
    queryKey: ['calendar-today'],
    queryFn: async () => { const { data } = await api.get('/calendar/today'); return data.data; },
  });

  const dateCellRender = (date: dayjs.Dayjs) => {
    const dayEvents = (events || []).filter((e: any) => dayjs(e.startAt).isSame(date, 'day') && !e.isCompleted);
    if (dayEvents.length === 0) return null;
    return (
      <div style={{ fontSize: 11 }}>
        {dayEvents.slice(0, 3).map((e: any) => (
          <div key={e.id} style={{ marginBottom: 2 }}>
            <Tag color={TYPE_COLORS[e.type]} style={{ fontSize: 10 }}>{TYPE_LABELS[e.type] || e.type}</Tag>
            <span style={{ fontSize: 11 }}>{e.title}</span>
          </div>
        ))}
        {dayEvents.length > 3 && <div style={{ fontSize: 10, color: '#999' }}>+{dayEvents.length - 3} ещё</div>}
      </div>
    );
  };

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Календарь</Title>
      <Row gutter={16}>
        <Col xs={24} lg={16}>
          <Card>
            <AntCalendar cellRender={(date, info) => {
              if (info.type === 'date') return dateCellRender(date as dayjs.Dayjs);
              return null;
            }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Сегодня">
            {today && today.length > 0 ? (
              <List
                dataSource={today}
                renderItem={(item: any) => (
                  <List.Item>
                    <div>
                      <Badge status="processing" />
                      <Tag color={TYPE_COLORS[item.type]}>{TYPE_LABELS[item.type] || item.type}</Tag>
                      <strong style={{ marginLeft: 8 }}>{item.title}</strong>
                      <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                        {new Date(item.startAt).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                        {item.location ? ` • ${item.location}` : ''}
                      </div>
                    </div>
                  </List.Item>
                )}
              />
            ) : (
              <Empty description="На сегодня событий нет" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
