import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Form, Input, Button, Card, message, Typography } from 'antd';
import { UserOutlined, LockOutlined, ShopOutlined } from '@ant-design/icons';
import { useAuthStore } from '../store/useAuthStore';

const { Title, Text } = Typography;

const Login: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const { login, user, token } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (token && user) {
      if (user.role === 'hq_admin') {
        navigate('/hq/dashboard', { replace: true });
      } else {
        navigate('/store/pos', { replace: true });
      }
    }
  }, [token, user, navigate]);

  const onFinish = async (values: { username: string; password: string }) => {
    setLoading(true);
    try {
      await login(values);
      message.success('登录成功');
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_30%_20%,rgba(59,130,246,0.2),transparent_50%)]"></div>
        <div className="absolute bottom-0 right-0 w-full h-full bg-[radial-gradient(circle_at_70%_80%,rgba(99,102,241,0.2),transparent_50%)]"></div>
      </div>
      
      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-white/10 backdrop-blur-sm rounded-2xl mb-4">
            <ShopOutlined className="text-4xl text-white" />
          </div>
          <Title level={2} className="text-white !mb-2">多门店收银管理系统</Title>
          <Text className="text-blue-200">POS & Store Management System</Text>
        </div>

        <Card className="backdrop-blur-md bg-white/95 shadow-2xl rounded-2xl border-0">
          <Form
            name="login"
            onFinish={onFinish}
            autoComplete="off"
            size="large"
            className="pt-4"
          >
            <Form.Item
              name="username"
              rules={[{ required: true, message: '请输入用户名' }]}
            >
              <Input 
                prefix={<UserOutlined className="text-gray-400" />} 
                placeholder="用户名" 
                className="h-12 rounded-xl"
              />
            </Form.Item>

            <Form.Item
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined className="text-gray-400" />}
                placeholder="密码"
                className="h-12 rounded-xl"
              />
            </Form.Item>

            <Form.Item className="mb-4">
              <Button 
                type="primary" 
                htmlType="submit" 
                loading={loading}
                className="w-full h-12 rounded-xl text-lg font-medium bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 border-0"
              >
                登 录
              </Button>
            </Form.Item>
          </Form>

          <div className="mt-6 pt-4 border-t border-gray-100">
            <Text type="secondary" className="text-sm">
              <div className="mb-1">测试账号：</div>
              <div className="space-y-1">
                <div>总部管理员: admin / admin123</div>
                <div>门店店长: manager1 / 123456</div>
                <div>收银员: cashier1 / 123456</div>
              </div>
            </Text>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Login;
