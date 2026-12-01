import { Layout as AntLayout, Menu, Avatar, Dropdown, Space, Typography } from 'antd';
import {
  UserOutlined, LogoutOutlined, DashboardOutlined, TeamOutlined, ShoppingCartOutlined,
  ToolOutlined, BgColorsOutlined, CalculatorOutlined, FileTextOutlined, ForkOutlined,
  DollarOutlined, TruckOutlined, SafetyCertificateOutlined, BarChartOutlined, GlobalOutlined,
  CalendarOutlined, MessageOutlined, ThunderboltOutlined, SwapOutlined, WalletOutlined,
  ApartmentOutlined, SafetyOutlined, ShoppingCartOutlined as PurchaseIcon,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../hooks/useAuth';

const { Header, Sider, Content } = AntLayout;
const { Text } = Typography;

const menuItems = [
  { key: '/', icon: <DashboardOutlined />, label: 'Дашборд' },
  { key: '/clients', icon: <TeamOutlined />, label: 'Клиенты' },
  { key: '/orders', icon: <ShoppingCartOutlined />, label: 'Заказы' },
  { key: '/measurements', icon: <ToolOutlined />, label: 'Замеры' },
  { key: '/designs', icon: <BgColorsOutlined />, label: 'Проектирование' },
  { key: '/calculator', icon: <CalculatorOutlined />, label: 'Калькулятор' },
  { key: '/documents', icon: <FileTextOutlined />, label: 'Документы' },
  { key: '/production', icon: <ForkOutlined />, label: 'Производство' },
  { key: '/finance', icon: <DollarOutlined />, label: 'Финансы' },
  { key: '/purchases', icon: <PurchaseIcon />, label: 'Закупки' },
  { key: '/delivery', icon: <TruckOutlined />, label: 'Доставка и монтаж' },
  { key: '/warranty', icon: <SafetyCertificateOutlined />, label: 'Гарантия' },
  { key: '/analytics', icon: <BarChartOutlined />, label: 'Аналитика' },
  { type: 'divider' as const },
  { key: '/calendar', icon: <CalendarOutlined />, label: 'Календарь' },
  { key: '/messages', icon: <MessageOutlined />, label: 'Сообщения' },
  { key: '/automations', icon: <ThunderboltOutlined />, label: 'Автоматизации' },
  { key: '/changes', icon: <SwapOutlined />, label: 'Изменения' },
  { key: '/taxes', icon: <WalletOutlined />, label: 'Налоги (НПД)' },
  { key: '/bazis', icon: <ApartmentOutlined />, label: 'БАЗИС' },
  { key: '/consents', icon: <SafetyOutlined />, label: 'Согласия ПД' },
  { type: 'divider' as const },
  { key: '/portal', icon: <GlobalOutlined />, label: 'Клиентский кабинет' },
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();

  const userMenu = [
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Выйти',
      onClick: () => { logout(); navigate('/login'); },
    },
  ];

  const selectedKey = '/' + location.pathname.split('/')[1];

  return (
    <AntLayout className="app-layout">
      <Sider breakpoint="lg" collapsedWidth="0" width={240}>
        <div className="app-logo"><span>🍳 Kitchen CRM</span></div>
        <Menu theme="dark" mode="inline" selectedKeys={[selectedKey]} items={menuItems} onClick={({ key }) => navigate(key)} />
      </Sider>
      <AntLayout>
        <Header style={{ background: '#fff', padding: '0 24px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
          <Dropdown menu={{ items: userMenu }} placement="bottomRight">
            <Space style={{ cursor: 'pointer' }}>
              <Avatar icon={<UserOutlined />} />
              <Text>{user?.firstName} {user?.lastName}</Text>
            </Space>
          </Dropdown>
        </Header>
        <Content className="app-content">
          <Outlet />
        </Content>
      </AntLayout>
    </AntLayout>
  );
}
