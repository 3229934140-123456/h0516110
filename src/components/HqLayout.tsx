import React, { useState } from 'react';
import { Layout, Menu, Avatar, Dropdown, Badge, theme } from 'antd';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
  DashboardOutlined,
  ShopOutlined,
  BarChartOutlined,
  UnorderedListOutlined,
  LogoutOutlined,
  UserOutlined,
  BellOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../store/useAuthStore';

const { Header, Sider, Content } = Layout;

const HqLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  const menuItems = [
    {
      key: '/hq/dashboard',
      icon: <DashboardOutlined />,
      label: '实时看板',
    },
    {
      key: '/hq/products',
      icon: <UnorderedListOutlined />,
      label: '商品管理',
    },
    {
      key: '/hq/stores',
      icon: <ShopOutlined />,
      label: '门店管理',
    },
    {
      key: '/hq/reports',
      icon: <BarChartOutlined />,
      label: '报表中心',
    },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const userMenu = {
    items: [
      {
        key: '1',
        icon: <UserOutlined />,
        label: `${user?.name} (${user?.role === 'hq_admin' ? '总部管理员' : '管理员'})`,
        disabled: true,
      },
      { type: 'divider' as const },
      {
        key: '2',
        icon: <LogoutOutlined />,
        label: '退出登录',
        onClick: handleLogout,
      },
    ],
  };

  return (
    <Layout className="min-h-screen">
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        className="bg-gradient-to-b from-blue-900 to-blue-950"
        width={240}
      >
        <div className="h-16 flex items-center justify-center border-b border-blue-800">
          <span className={`text-white font-bold transition-all ${collapsed ? 'text-xl' : 'text-xl'}`}>
            {collapsed ? 'POS' : '总部管理'}
          </span>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          className="bg-transparent border-r-0 mt-2"
        />
      </Sider>
      <Layout>
        <Header className="bg-white shadow-sm px-6 flex items-center justify-between h-16">
          <div className="flex items-center">
            <h2 className="text-xl font-semibold text-gray-800">
              {menuItems.find(m => m.key === location.pathname)?.label}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <Badge count={0} size="small">
              <BellOutlined className="text-xl text-gray-500 cursor-pointer hover:text-blue-600 transition-colors" />
            </Badge>
            <Dropdown menu={userMenu} placement="bottomRight">
              <div className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 px-3 py-1.5 rounded-lg transition-colors">
                <Avatar size={36} className="bg-gradient-to-r from-blue-500 to-indigo-500">
                  {user?.name?.charAt(0)}
                </Avatar>
                <span className="text-gray-700 font-medium">{user?.name}</span>
              </div>
            </Dropdown>
          </div>
        </Header>
        <Content
          className="p-6 bg-gray-50"
          style={{
            minHeight: 280,
            background: colorBgContainer,
            borderRadius: borderRadiusLG,
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};

export default HqLayout;
