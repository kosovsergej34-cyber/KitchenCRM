import { useState } from 'react';
import { Card, Form, Input, Button, Typography, App, Steps, Spin } from 'antd';
import { PhoneOutlined, LockOutlined } from '@ant-design/icons';
import portalApi from '../api/portal';
import { useNavigate } from 'react-router-dom';

const { Title, Text } = Typography;

export default function Portal() {
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [clientName, setClientName] = useState('');
  const { message } = App.useApp();
  const navigate = useNavigate();

  const requestCode = async (p: string) => {
    setLoading(true);
    try {
      const { data } = await portalApi.post('/auth/request-code', { phone: p });
      setStep(1);
      const demoCode = data?.data?.demoCode;
      message.info(demoCode ? `Код отправлен. Демо-код: ${demoCode}` : 'Код отправлен по SMS');
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Клиент не найден');
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (values: { code: string }) => {
    setLoading(true);
    try {
      const { data: authData } = await portalApi.post('/auth/verify', { phone, code: values.code });
      localStorage.setItem('portalToken', authData.data.token);
      setClientName(`${authData.data.client.firstName} ${authData.data.client.lastName}`);
      const { data: ordersData } = await portalApi.get('/orders', {
        headers: { Authorization: `Bearer ${authData.data.token}` },
      });
      setOrders(ordersData.data || []);
      setStep(2);
    } catch (err: any) {
      message.error(err.response?.data?.message || 'Неверный код');
    } finally {
      setLoading(false);
    }
  };

  const fmtMoney = (v: string | number) =>
    new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(Number(v));

  const STATUS_LABELS: Record<string, string> = {
    CREATED: 'Создан', MEASURED: 'Замер', DESIGNED: 'Проект', CALCULATED: 'Расчёт',
    CONTRACTED: 'Договор', PRODUCTION: 'Производство', DELIVERY: 'Доставка',
    INSTALLATION: 'Монтаж', COMPLETED: 'Завершён', WARRANTY: 'Гарантия', CLOSED: 'Закрыт', CANCELLED: 'Отменён',
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0f2f5', padding: 16 }}>
      <Card style={{ width: 600, maxWidth: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Title level={2}>🍳 Kitchen CRM</Title>
          <Text type="secondary">Клиентский кабинет</Text>
        </div>

        <Steps
          current={step}
          size="small"
          items={[{ title: 'Телефон' }, { title: 'Код' }, { title: 'Заказы' }]}
          style={{ marginBottom: 24 }}
        />

        {step === 0 && (
          <Form onFinish={({ phone }) => { setPhone(phone); requestCode(phone); }} size="large">
            <Form.Item name="phone" rules={[{ required: true, message: 'Введите телефон' }]}>
              <Input prefix={<PhoneOutlined />} placeholder="Ваш телефон (+7...)" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={loading} block>Получить код</Button>
            </Form.Item>
            <Text type="secondary" style={{ fontSize: 12 }}>Демо: +79991234567</Text>
          </Form>
        )}

        {step === 1 && (
          <Form onFinish={verifyCode} size="large" initialValues={{ code: '123456' }}>
            <Form.Item name="code" rules={[{ required: true, message: 'Введите код' }]}>
              <Input prefix={<LockOutlined />} placeholder="Код из SMS (6 цифр)" maxLength={6} />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={loading} block>Войти</Button>
            </Form.Item>
            <Button type="link" onClick={() => setStep(0)} block>Изменить телефон</Button>
          </Form>
        )}

        {step === 2 && (
          <div>
            <Title level={4}>Здравствуйте, {clientName}!</Title>
            <Text type="secondary">Ваши заказы:</Text>
            <div style={{ marginTop: 16 }}>
              {orders.length === 0 ? (
                <Text>У вас пока нет заказов</Text>
              ) : (
                orders.map((o) => (
                  <Card key={o.id} size="small" style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{o.number}</strong>
                      <Text>{STATUS_LABELS[o.status] || o.status}</Text>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                      <Text type="secondary">Сумма: {fmtMoney(o.totalAmount)}</Text>
                      <Text type="secondary">Оплачено: {fmtMoney(o.paidAmount)}</Text>
                    </div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Создан: {new Date(o.createdAt).toLocaleDateString('ru-RU')}
                    </Text>
                  </Card>
                ))
              )}
            </div>
            <Button type="link" onClick={() => { setStep(0); setOrders([]); }} block>Выйти</Button>
          </div>
        )}

        <Button type="link" onClick={() => navigate('/')} block style={{ marginTop: 8 }}>
          ← Вернуться в CRM
        </Button>
      </Card>
    </div>
  );
}
