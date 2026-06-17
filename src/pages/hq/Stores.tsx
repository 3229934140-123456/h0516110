import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, Modal, Form, Select, Tag, message, Popconfirm, Card, Statistic, Row, Col } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, ShopOutlined, UserOutlined, ShoppingOutlined } from '@ant-design/icons';
import api from '../../lib/axios';
import { Store } from '../../../shared/types';

const { Option } = Select;

const HqStores: React.FC = () => {
  const [stores, setStores] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchStores();
  }, []);

  const fetchStores = async () => {
    setLoading(true);
    try {
      const response = await api.get('/stores');
      setStores(response.data.data);
    } catch (err) {
      message.error('获取门店列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editingStore) {
        await api.put(`/stores/${editingStore.id}`, values);
        message.success('更新门店成功');
      } else {
        await api.post('/stores', values);
        message.success('创建门店成功');
      }
      setModalVisible(false);
      form.resetFields();
      fetchStores();
    } catch (err: any) {
      message.error(err.response?.data?.message || '操作失败');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/stores/${id}`);
      message.success('删除成功');
      fetchStores();
    } catch (err) {
      message.error('删除失败');
    }
  };

  const handleEdit = (store: Store) => {
    setEditingStore(store);
    form.setFieldsValue(store);
    setModalVisible(true);
  };

  const handleAdd = () => {
    setEditingStore(null);
    form.resetFields();
    setModalVisible(true);
  };

  const columns = [
    {
      title: '门店名称',
      dataIndex: 'name',
      render: (name: string) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <ShopOutlined className="text-blue-600 text-lg" />
          </div>
          <span className="font-medium text-gray-800">{name}</span>
        </div>
      ),
    },
    { title: '区域', dataIndex: 'area', render: (area: string) => area && <Tag color="purple">{area}</Tag> },
    { title: '地址', dataIndex: 'address', ellipsis: true },
    { title: '店长', dataIndex: 'manager' },
    { title: '联系电话', dataIndex: 'phone' },
    {
      title: '员工数',
      dataIndex: 'userCount',
      render: (count: number) => (
        <span className="inline-flex items-center gap-1">
          <UserOutlined className="text-gray-400" /> {count}
        </span>
      ),
    },
    {
      title: '订单数',
      dataIndex: 'orderCount',
      render: (count: number) => (
        <span className="inline-flex items-center gap-1">
          <ShoppingOutlined className="text-gray-400" /> {count}
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      render: (status: string) => (
        <Tag color={status === 'open' ? 'green' : 'default'}>
          {status === 'open' ? '营业中' : '已关闭'}
        </Tag>
      ),
    },
    {
      title: '操作',
      width: 160,
      render: (_: any, record: Store) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm title="确定删除此门店？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const totalStores = stores.length;
  const openStores = stores.filter(s => s.status === 'open').length;
  const totalUsers = stores.reduce((sum, s) => sum + s.userCount, 0);
  const totalOrders = stores.reduce((sum, s) => sum + s.orderCount, 0);

  return (
    <div className="space-y-6">
      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}>
          <Card className="rounded-xl">
            <Statistic
              title="总门店数"
              value={totalStores}
              prefix={<ShopOutlined className="text-blue-500" />}
              suffix="家"
              valueStyle={{ color: '#2563eb' }}
            />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card className="rounded-xl">
            <Statistic
              title="营业中"
              value={openStores}
              suffix="家"
              valueStyle={{ color: '#10b981' }}
            />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card className="rounded-xl">
            <Statistic
              title="员工总数"
              value={totalUsers}
              prefix={<UserOutlined className="text-purple-500" />}
              suffix="人"
              valueStyle={{ color: '#8b5cf6' }}
            />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card className="rounded-xl">
            <Statistic
              title="总订单数"
              value={totalOrders}
              prefix={<ShoppingOutlined className="text-orange-500" />}
              suffix="单"
              valueStyle={{ color: '#f59e0b' }}
            />
          </Card>
        </Col>
      </Row>

      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-gray-800">门店列表</h3>
        <Button type="primary" size="large" icon={<PlusOutlined />} onClick={handleAdd}>
          新增门店
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={stores}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title={editingStore ? '编辑门店' : '新增门店'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={520}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} className="mt-4">
          <Form.Item
            name="name"
            label="门店名称"
            rules={[{ required: true, message: '请输入门店名称' }]}
          >
            <Input size="large" placeholder="请输入门店名称" />
          </Form.Item>
          <Form.Item
            name="area"
            label="所属区域"
            rules={[{ required: true, message: '请选择所属区域' }]}
          >
            <Select size="large" placeholder="选择区域">
              <Option value="华北区">华北区</Option>
              <Option value="华东区">华东区</Option>
              <Option value="华南区">华南区</Option>
              <Option value="华中区">华中区</Option>
              <Option value="西南区">西南区</Option>
              <Option value="西北区">西北区</Option>
              <Option value="东北区">东北区</Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="address"
            label="门店地址"
            rules={[{ required: true, message: '请输入门店地址' }]}
          >
            <Input size="large" placeholder="请输入门店详细地址" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="manager"
              label="店长姓名"
              rules={[{ required: true, message: '请输入店长姓名' }]}
            >
              <Input size="large" placeholder="店长姓名" />
            </Form.Item>
            <Form.Item
              name="phone"
              label="联系电话"
              rules={[{ required: true, message: '请输入联系电话' }]}
            >
              <Input size="large" placeholder="联系电话" />
            </Form.Item>
          </div>
          {editingStore && (
            <Form.Item name="status" label="门店状态">
              <Select size="large">
                <Option value="open">营业中</Option>
                <Option value="closed">已关闭</Option>
              </Select>
            </Form.Item>
          )}
          <Form.Item className="mb-0">
            <div className="flex justify-end gap-3">
              <Button size="large" onClick={() => setModalVisible(false)}>取消</Button>
              <Button type="primary" size="large" htmlType="submit">
                {editingStore ? '更新' : '创建'}
              </Button>
            </div>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default HqStores;
