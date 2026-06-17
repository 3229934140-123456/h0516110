import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Select, Space, Modal, Form, InputNumber, message, Popconfirm, Tag } from 'antd';
import { PlusOutlined, SearchOutlined, EditOutlined, DeleteOutlined, BarcodeOutlined } from '@ant-design/icons';
import api from '../../lib/axios';
import { Product } from '../../../shared/types';

const { Search } = Input;
const { Option } = Select;
const { TextArea } = Input;

const HqProducts: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 });
  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);

  useEffect(() => {
    fetchProducts();
  }, [pagination.current, pagination.pageSize, searchText, categoryFilter]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const params: any = {
        page: pagination.current,
        pageSize: pagination.pageSize,
      };
      if (searchText) params.search = searchText;
      if (categoryFilter) params.category = categoryFilter;

      const response = await api.get('/products', { params });
      setProducts(response.data.data.list);
      setCategories(response.data.data.categories);
      setPagination(prev => ({ ...prev, total: response.data.data.total }));
    } catch (err) {
      message.error('获取商品列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, values);
        message.success('更新商品成功');
      } else {
        await api.post('/products', values);
        message.success('创建商品成功');
      }
      setModalVisible(false);
      form.resetFields();
      fetchProducts();
    } catch (err: any) {
      message.error(err.response?.data?.message || '操作失败');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/products/${id}`);
      message.success('删除成功');
      fetchProducts();
    } catch (err) {
      message.error('删除失败');
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    form.setFieldsValue(product);
    setModalVisible(true);
  };

  const handleAdd = () => {
    setEditingProduct(null);
    form.resetFields();
    setModalVisible(true);
  };

  const columns = [
    {
      title: '条码',
      dataIndex: 'barcode',
      width: 160,
      render: (code: string) => (
        <span className="font-mono text-sm text-gray-600">
          <BarcodeOutlined className="mr-1" />{code}
        </span>
      ),
    },
    {
      title: '商品名称',
      dataIndex: 'name',
      render: (name: string) => <span className="font-medium text-gray-800">{name}</span>,
    },
    {
      title: '分类',
      dataIndex: 'category',
      width: 100,
      render: (cat: string) => cat && <Tag color="blue">{cat}</Tag>,
    },
    {
      title: '单位',
      dataIndex: 'unit',
      width: 80,
    },
    {
      title: '基础售价',
      dataIndex: 'basePrice',
      width: 120,
      render: (price: number) => <span className="text-orange-600 font-semibold">¥{price.toFixed(2)}</span>,
    },
    {
      title: '操作',
      width: 160,
      render: (_: any, record: Product) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm title="确定删除此商品？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div className="flex flex-wrap gap-3">
          <Search
            placeholder="搜索商品名称或条码"
            allowClear
            enterButton={<SearchOutlined />}
            size="large"
            style={{ width: 320 }}
            onSearch={(value) => {
              setSearchText(value);
              setPagination(prev => ({ ...prev, current: 1 }));
            }}
          />
          <Select
            placeholder="选择分类"
            allowClear
            size="large"
            style={{ width: 160 }}
            onChange={(value) => {
              setCategoryFilter(value);
              setPagination(prev => ({ ...prev, current: 1 }));
            }}
          >
            {categories.map(cat => (
              <Option key={cat} value={cat}>{cat}</Option>
            ))}
          </Select>
        </div>
        <Button type="primary" size="large" icon={<PlusOutlined />} onClick={handleAdd}>
          新增商品
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={products}
        rowKey="id"
        loading={loading}
        pagination={{
          ...pagination,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total) => `共 ${total} 条商品`,
          onChange: (page, pageSize) => setPagination(prev => ({ ...prev, current: page, pageSize })),
        }}
      />

      <Modal
        title={editingProduct ? '编辑商品' : '新增商品'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={520}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} className="mt-4">
          <Form.Item
            name="barcode"
            label="商品条码"
            rules={[{ required: true, message: '请输入商品条码' }]}
          >
            <Input size="large" placeholder="请输入商品条码" />
          </Form.Item>
          <Form.Item
            name="name"
            label="商品名称"
            rules={[{ required: true, message: '请输入商品名称' }]}
          >
            <Input size="large" placeholder="请输入商品名称" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="category"
              label="商品分类"
            >
              <Select size="large" placeholder="选择分类" allowClear>
                {categories.map(cat => (
                  <Option key={cat} value={cat}>{cat}</Option>
                ))}
                <Option value="饮料">饮料</Option>
                <Option value="食品">食品</Option>
                <Option value="日用品">日用品</Option>
              </Select>
            </Form.Item>
            <Form.Item
              name="unit"
              label="单位"
              rules={[{ required: true, message: '请输入单位' }]}
            >
              <Select size="large" placeholder="选择单位">
                <Option value="瓶">瓶</Option>
                <Option value="罐">罐</Option>
                <Option value="袋">袋</Option>
                <Option value="包">包</Option>
                <Option value="盒">盒</Option>
                <Option value="个">个</Option>
                <Option value="支">支</Option>
                <Option value="提">提</Option>
                <Option value="桶">桶</Option>
                <Option value="根">根</Option>
              </Select>
            </Form.Item>
          </div>
          <Form.Item
            name="basePrice"
            label="基础售价（元）"
            rules={[{ required: true, message: '请输入基础售价' }]}
          >
            <InputNumber size="large" min={0} step={0.01} precision={2} style={{ width: '100%' }} placeholder="请输入基础售价" />
          </Form.Item>
          <Form.Item name="description" label="商品描述">
            <TextArea rows={3} placeholder="请输入商品描述" />
          </Form.Item>
          <Form.Item className="mb-0">
            <div className="flex justify-end gap-3">
              <Button size="large" onClick={() => setModalVisible(false)}>取消</Button>
              <Button type="primary" size="large" htmlType="submit">
                {editingProduct ? '更新' : '创建'}
              </Button>
            </div>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default HqProducts;
