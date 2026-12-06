import { Layout as AntLayout, Menu, Avatar, Dropdown, Space, Typography, Button } from 'antd';
import type { MenuProps } from 'antd';
import {
  AppstoreOutlined,
  UserOutlined,
  LogoutOutlined,
  DashboardOutlined,
  TeamOutlined,
  ShoppingOutlined,
  CalendarOutlined,
  DollarOutlined,
  MoreOutlined,
  ToolOutlined,
  BgColorsOutlined,
  CalculatorOutlined,
  FileTextOutlined,
  BuildOutlined,
  CarOutlined,
  SafetyCertificateOutlined,
  BarChartOutlined,
  GlobalOutlined,
  MessageOutlined,
  ThunderboltOutlined,
  SwapOutlined,
  WalletOutlined,
  ApartmentOutlined,
  SafetyOutlined,
  ShoppingCartOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../hooks/useAuth';

const { Header, Sider, Content } = AntLayout;
const { Text } = Typography;

const primaryItems: MenuProps['items'] = [
  { key: '/', icon: <DashboardOutlined />, label: 'Главная' },
  { key: '/clients', icon: <TeamOutlined />, label: 'Клиенты' },
  { key: '/orders', icon: <ShoppingOutlined />, label: 'Заказы' },
  { key: '/calendar', icon: <CalendarOutlined />, label: 'Календарь' },
  { key: '/finance', icon: <DollarOutlined />, label: 'Финансы' },
];

const toolItems: MenuProps['items'] = [
  {
    type: 'group',
    label: 'Работа над заказом',
    children: [
      { key: '/measurements', icon: <ToolOutlined />, label: 'Замеры' },
      { key: '/designs', icon: <BgColorsOutlined />, label: 'Проектирование' },
      { key: '/calculator', icon: <CalculatorOutlined />, label: 'Расчёт стоимости' },
      { key: '/documents', icon: <FileTextOutlined />, label: 'Документы' },
    ],
  },
  {
    type: 'group',
    label: 'Исполнение',
    children: [
      { key: '/production', icon: <BuildOutlined />, label: 'Производство' },
      { key: '/purchases', icon: <ShoppingCartOutlined />, label: 'Закупки' },
      { key: '/delivery', icon: <CarOutlined />, label: 'Доставка и монтаж' },
      { key: '/warranty', icon: <SafetyCertificateOutlined />, label: 'Гарантия' },
    ],
  },
  {
    type: 'group',
    label: 'Дополнительно',
    children: [
      { key: '/analytics', icon: <BarChartOutlined />, label: 'Аналитика' },
      { key: '/messages', icon: <MessageOutlined />, label: 'Сообщения' },
      { key: '/automations', icon: <ThunderboltOutlined />, label: 'Автоматизации' },
      { key: '/changes', icon: <SwapOutlined />, label: 'Изменения заказа' },
      { key: '/taxes', icon: <WalletOutlined />, label: 'Налоги' },
      { key: '/bazis', icon: <ApartmentOutlined />, label: 'БАЗИС' },
      { key: '/consents', icon: <SafetyOutlined />, label: 'Согласия на ПД' },
      { key: '/portal', icon: <GlobalOutlined />, label: 'Кабинет клиента' },
    ],
  },
];

const pageTitles: Record<string, string> = {
  '/': 'Главная',
  '/clients': 'Клиенты',
  '/orders': 'Заказы',
  '/calendar': 'Календарь',
  '/finance': 'Финансы',
  '/measurements': 'Замеры',
  '/designs': 'Проектирование',
  '/calculator': 'Расчёт стоимости',
  '/documents': 'Документы',
  '/production': 'Производство',
  '/purchases': 'Закупки',
  '/delivery': 'Доставка и монтаж',
  '/warranty': 'Гарантия',
  '/analytics': 'Аналитика',
  '/messages': 'Сообщения',
  '/automations': 'Автоматизации',
  '/changes': 'Изменения заказа',
  '/taxes': 'Налоги',
  '/bazis': 'БАЗИС',
  '/consents': 'Согласия на ПД',
  '/portal': 'Кабинет клиента',
};

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();

  const activePath = location.pathname === '/' ? '/' : '/' + location.pathname.split('/')[1];
  const isPrimary = ['/', '/clients', '/orders', '/calendar', '/finance'].includes(activePath);
  const title = pageTitles[activePath] || 'Инструменты';

  const accountItems: MenuProps['items'] = [
    {
      key: 'account',
      disabled: true,
      label: (
        <div className="account-menu-heading">
          <strong>{[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Владелец'}</strong>
          <span>{user?.email || 'Личный кабинет'}</span>
        </div>
      ),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Выйти из системы',
    },
  ];

  return (
    <AntLayout className="app-layout">
      <Sider breakpoint="lg" collapsedWidth="0" width={252} theme="light" className="app-sidebar">
        <div className="app-brand">
          <div className="app-brand-mark"><AppstoreOutlined /></div>
          <div className="app-brand-copy">
            <strong>Мастерская</strong>
            <span>управление заказами</span>
          </div>
        </div>

        <div className="sidebar-section-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <Menu
          className="app-menu"
          mode="inline"
          theme="light"
          selectedKeys={isPrimary ? [activePath] : []}
          items={primaryItems}
          onClick={({ key }) => navigate(String(key))}
        />

        <div className="sidebar-tools">
          <Dropdown
            trigger={['click']}
            placement="bottomLeft"
            menu={{ items: toolItems, onClick: ({ key }) => navigate(String(key)) }}
          >
            <Button className="tools-button" type="text" block>
              <Space>
                <SettingOutlined />
                Инструменты и документы
              </Space>
              <MoreOutlined />
            </Button>
          </Dropdown>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-footer-dot" />
          <div>
            <strong>Личная CRM</strong>
            <span>Рабочее пространство владельца</span>
          </div>
        </div>
      </Sider>

      <AntLayout className="app-main-layout">
        <Header className="app-header">
          <div className="header-page-title">
            <span className="header-eyebrow">МОЯ МАСТЕРСКАЯ</span>
            <strong>{title}</strong>
          </div>
          <div className="header-actions">
            <Dropdown
              trigger={['click']}
              placement="bottomRight"
              menu={{
                items: accountItems,
                onClick: ({ key }) => {
                  if (key === 'logout') {
                    logout();
                    navigate('/login');
                  }
                },
              }}
            >
              <button type="button" className="account-trigger">
                <Avatar className="account-avatar" icon={<UserOutlined />} />
                <span className="account-name">
                  <strong>{[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Владелец'}</strong>
                  <small>Мой аккаунт</small>
                </span>
                <MoreOutlined className="account-more" />
              </button>
            </Dropdown>
          </div>
        </Header>

        <Content className="app-content">
          <div className="app-page">
            <Outlet />
          </div>
        </Content>
      </AntLayout>
    </AntLayout>
  );
}
