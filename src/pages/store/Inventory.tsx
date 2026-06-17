import React, { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Input,
  Button,
  Modal,
  Form,
  InputNumber,
  message,
  Tag,
  Space,
  Row,
  Col,
  Statistic,
} from 'antd';
import {
  SearchOutlined,
  EditOutlined,
  ReloadOutlined,
  WarningOutlined,
  ShoppingOutlined,
  RiseOutlined,
  StockOutlined,
} from '@ant-design/icons';
import api from '../../lib/axios';
import { StoreProduct } from '../../../shared/types';

const { Search } = Input;

const StoreInventory: React.FC = () => {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<StoreProduct | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await api.get('/store-products', { params: { pageSize: 200 } });
      const result = response.data.data;
      const list = Array.isArray(result) ? result : (result?.list || []);
      setProducts(list);
    } catch (err) {
      message.error('获取库存列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (product: StoreProduct) => {
    setEditingProduct(product);
    form.setFieldsValue({
      promotionPrice: product.promotionPrice,
    });
    setEditModalVisible(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);

      await api.put(`/store-products/${editingProduct?.id}/promotion`, {
        promotionPrice: values.promotionPrice ?? null,
      });

      message.success('促销价设置成功');
      setEditModalVisible(false);
      fetchProducts();
    } catch (err: any) {
      message.error(err.response?.data?.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const filteredProducts = products.filter(
    (p) =>
      !searchKeyword ||
      p.product?.barcode.includes(searchKeyword) ||
      p.product?.name.toLowerCase().includes(searchKeyword.toLowerCase())
  );

  const lowStockCount = products.filter((p) => p.stock <= 10).length;
  const promotionCount = products.filter((p) => p.promotionPrice).length;
  const totalStockValue = products.reduce(
    (sum, p) => sum + (p.promotionPrice || p.product?.basePrice || 0) * p.stock,
    0
  );

  const columns = [
    {
      title: '条码',
      dataIndex: ['product', 'barcode'],
      key: 'barcode',
      width: 140,
    },
    {
      title: '商品名称',
      dataIndex: ['product', 'name'],
      key: 'name',
      render: (text: string) => <div className="font-medium">{text}</div>,
    },
    {
      title: '类别',
      dataIndex: ['product', 'category'],
      key: 'category',
      width: 100,
    },
    {
      title: '基准价',
      dataIndex: ['product', 'basePrice'],
      key: 'basePrice',
      width: 100,
      render: (price: number) => <span>¥{price.toFixed(2)}</span>,
    },
    {
      title: '促销价',
      dataIndex: 'promotionPrice',
      key: 'promotionPrice',
      width: 100,
      render: (price: number | null | undefined, record: StoreProduct) => (
        <div>
          {price ? (
            <Tag color="red">¥{price.toFixed(2)}</Tag>
          ) : (
            <span className="text-gray-400">-</span>
          )}
          {price && record.product && (
            <div className="text-xs text-gray-400">
              省 ¥{(record.product.basePrice - price).toFixed(2)}
            </div>
          )}
        </div>
      ),
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
      width: 100,
      render: (stock: number) => (
        <Tag color={stock > 20 ? 'green' : stock > 10 ? 'orange' : 'red'}>
          {stock} 件
        </Tag>
      ),
    },
    {
      title: '库存价值',
      key: 'stockValue',
      width: 120,
      render: (_: any, record: StoreProduct) => {
        const price = record.promotionPrice || record.product?.basePrice || 0;
        return <span className="font-medium">¥{(price * record.stock).toFixed(2)}</span>;
      },
    },
    {
      title: '最后更新',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 160,
      render: (date: string) => new Date(date).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: any, record: StoreProduct) => (
        <Button
          type="link"
          icon={<EditOutlined />}
          onClick={() => handleEdit(record)}
        >
          设置促销价
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Row gutter={16}>
        <Col span={6}>
          <Card className="shadow-sm">
            <Statistic
              title="商品总数"
              value={products.length}
              prefix={<ShoppingOutlined />}
              valueStyle={{ color: '#3b82f6' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="shadow-sm">
            <Statistic
              title="库存总价值"
              value={totalStockValue}
              precision={2}
              prefix="¥"
              valueStyle={{ color: '#059669' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="shadow-sm">
            <Statistic
              title="促销商品"
              value={promotionCount}
              prefix={<RiseOutlined />}
              valueStyle={{ color: '#dc2626' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="shadow-sm">
            <Statistic
              title="库存预警"
              value={lowStockCount}
              prefix={<WarningOutlined />}
              valueStyle={{ color: '#f59e0b' }}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="库存列表"
        className="shadow-sm"
        extra={
          <Space>
            <Search
              placeholder="搜索商品条码/名称"
              allowClear
              style={{ width: 280 }}
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onSearch={setSearchKeyword}
              prefix={<SearchOutlined />}
            />
            <Button icon={<ReloadOutlined />} onClick={fetchProducts}>
              刷新
            </Button>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={filteredProducts}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
        />
      </Card>

      <Modal
        title="设置促销价"
        open={editModalVisible}
        onCancel={() => setEditModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setEditModalVisible(false)}>
            取消
          </Button>,
          <Button key="save" type="primary" loading={saving} onClick={handleSave}>
            保存
          </Button>,
        ]}
      >
        {editingProduct && (
          <Form form={form} layout="vertical">
            <div className="mb-4 p-3 bg-gray-50 rounded-lg">
              <div className="font-medium">{editingProduct.product?.name}</div>
              <div className="text-sm text-gray-500">条码: {editingProduct.product?.barcode}</div>
              <div className="text-sm text-gray-500 mt-1">
                基准价: <span className="text-gray-700">¥{editingProduct.product?.basePrice.toFixed(2)}</span>
              </div>
              <div className="text-sm text-gray-500">
                当前库存: <span className="text-gray-700">{editingProduct.stock} 件</span>
              </div>
            </div>

            <Form.Item
              name="promotionPrice"
              label="促销价"
              rules={[
                {
                  validator: (_, value) => {
                    if (value === null || value === undefined || value === '') {
                      return Promise.resolve();
                    }
                    if (value < 0) {
                      return Promise.reject('促销价不能为负数');
                    }
                    if (editingProduct.product && value >= editingProduct.product.basePrice) {
                      return Promise.reject('促销价必须低于基准价');
                    }
                    return Promise.resolve();
                  },
                },
              ]}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={0}
                precision={2}
                placeholder="留空则取消促销价"
                prefix="¥"
              />
            </Form.Item>

            <div className="text-sm text-gray-500">
              <StockOutlined className="mr-1" />
              提示：促销价设置后，门店销售时将自动使用促销价。留空可以取消促销价。
            </div>
          </Form>
        )}
      </Modal>
    </div>
  );
};

export default StoreInventory;
