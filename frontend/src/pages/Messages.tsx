import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Table, Card, Tag, Typography, Input, Select, Space } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import api from '../api/client';

const { Title } = Typography;

const CHANNEL_LABELS: Record<string, string> = { PHONE: 'Телефон', WHATSAPP: 'WhatsApp', TELEGRAM: 'Telegram', EMAIL: 'Email', AVITO: 'Авито', WEBSITE: 'Сайт', MANUAL: 'Вручную' };
const DIRECTION_LABELS: Record<string, string> = { INCOMING: 'Входящее', OUTGOING: 'Исходящее' };
const STATUS_LABELS: Record<string, string> = { PENDING: 'Ожидание', SENT: 'Отправлено', DELIVERED: 'Доставлено', READ: 'Прочитано', FAILED: 'Ошибка' };
const STATUS_COLORS: Record<string, string> = { PENDING: 'gold', SENT: 'blue', DELIVERED: 'green', READ: 'green', FAILED: 'red' };

export default function Messages() {
  const [channel, setChannel] = useState<string | undefined>();
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['messages', channel],
    queryFn: async () => {
      const params: any = { pageSize: 100 };
      if (channel) params.channel = channel;
      const { data } = await api.get('/messages', { params });
      return data;
    },
  });

  const filtered = (data?.data || []).filter((m: any) =>
    !search || m.body?.toLowerCase().includes(search.toLowerCase()) || m.sender?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <Title level={3} style={{ marginBottom: 16 }}>Сообщения</Title>
      <Card>
        <Space style={{ marginBottom: 16 }}>
          <Input placeholder="Поиск по тексту..." prefix={<SearchOutlined />} allowClear style={{ width: 300 }} onChange={(e) => setSearch(e.target.value)} />
          <Select
            placeholder="Канал"
            allowClear
            style={{ width: 150 }}
            onChange={(v) => setChannel(v)}
            options={Object.entries(CHANNEL_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </Space>
        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={filtered}
          pagination={{ pageSize: 20 }}
          columns={[
            { title: 'Канал', dataIndex: 'channel', key: 'channel', render: (v: string) => <Tag color="blue">{CHANNEL_LABELS[v] || v}</Tag> },
            { title: 'Направление', dataIndex: 'direction', key: 'direction', render: (v: string) => DIRECTION_LABELS[v] || v },
            { title: 'Отправитель', dataIndex: 'sender', key: 'sender' },
            { title: 'Получатель', dataIndex: 'recipient', key: 'recipient' },
            { title: 'Текст', dataIndex: 'body', key: 'body', ellipsis: true },
            { title: 'Клиент', key: 'client', render: (_: any, r: any) => r.client ? `${r.client.firstName} ${r.client.lastName}` : '—' },
            { title: 'Статус', dataIndex: 'deliveryStatus', key: 'deliveryStatus', render: (v: string) => <Tag color={STATUS_COLORS[v]}>{STATUS_LABELS[v] || v}</Tag> },
            { title: 'Дата', dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => new Date(v).toLocaleString('ru-RU') },
          ]}
        />
      </Card>
    </div>
  );
}
