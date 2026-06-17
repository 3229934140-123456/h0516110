import React, { useState, useEffect } from 'react';
import { Layout, Menu, Avatar, Dropdown, Badge, theme } from 'antd';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
  DesktopOutlined,
  UnorderedListOutlined,
  SwapOutlined,
  FileTextOutlined,
  LogoutOutlined,
  UserOutlined,
  BellOutlined,
  ShopOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../store/useAuthStore';
import api from '../lib/axios';

const { Header, Sider, Content } = Layout;

const StoreLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  useEffect(() => {
    if (user?.role === 'store_manager') {
      fetchPendingCount();
    }
  }, [user]);

  const fetchPendingCount = async () => {
    try {
      const response = await api.get('/transfers/pending/count');
      setPendingCount(response.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const isManager = user?.role === 'store_manager';

  const menuItems = [
    {
      key: '/store/pos',
      icon: <DesktopOutlined />,
      label: '收银台',
    },
    ...(isManager ? [
      {
        key: '/store/inventory',
        icon: <UnorderedListOutlined />,
        label: '库存管理',
      },
      {
        key: '/store/transfer',
        icon: <SwapOutlined />,
        label: (
          <Badge count={pendingCount} size="small" offset={[8, 0]}>
            调拨管理
          </Badge>
        ),
      },
      {
        key: '/store/reconciliation',
        icon: <FileTextOutlined />,
        label: '每日对账',
      },
    ] : []),
  ];

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const userMenu = {
    items: [
      {
        key: '1',
        icon: <ShopOutlined />,
        label: user?.store?.name,
        disabled: true,
      },
      {
        key: '2',
        icon: <UserOutlined />,
        label: `${user?.name} (${user?.role === 'store_manager' ? '店长' : '收银员'})`,
        disabled: true,
      },
      { type: 'divider' as const },
      {
        key: '3',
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
        className="bg-gradient-to-b from-emerald-900 to-emerald-950"
        width={240}
      >
        <div className="h-16 flex items-center justify-center border-b border-emerald-800">
          <span className={`text-white font-bold transition-all ${collapsed ? 'text-xl' : 'text-xl'}`}>
            {collapsed ? 'POS' : '门店运营'}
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
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-semibold text-gray-800">
              {menuItems.find(m => m.key === location.pathname)?.label as string}
            </h2>
            {user?.store && (
              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-sm font-medium">
                {user.store.name}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            <Badge count={0} size="small">
              <BellOutlined className="text-xl text-gray-500 cursor-pointer hover:text-emerald-600 transition-colors" />
            </Badge>
            <Dropdown menu={userMenu} placement="bottomRight">
              <div className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 px-3 py-1.5 rounded-lg transition-colors">
                <Avatar size={36} className="bg-gradient-to-r from-emerald-500 to-teal-500">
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

export default StoreLayout;
