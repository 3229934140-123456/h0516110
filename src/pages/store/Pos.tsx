import React, { useState, useEffect, useRef } from 'react';
import {
  Input,
  Button,
  Table,
  Card,
  Statistic,
  Row,
  Col,
  Modal,
  Form,
  Select,
  InputNumber,
  message,
  Radio,
  Space,
  Tag,
  Popconfirm,
} from 'antd';
import {
  SearchOutlined,
  DeleteOutlined,
  ShoppingCartOutlined,
  DollarOutlined,
  PrinterOutlined,
  MobileOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import api from '../../lib/axios';
import { useAuthStore } from '../../store/useAuthStore';
import { useCartStore } from '../../store/useCartStore';
import { StoreProduct, Order, CartItem } from '../../../shared/types';

const { Search } = Input;
const { Option } = Select;

const StorePos: React.FC = () => {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [payModalVisible, setPayModalVisible] = useState(false);
  const [paying, setPaying] = useState(false);
  const [receivedAmount, setReceivedAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'wechat' | 'alipay' | 'card'>('wechat');
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [receiptModalVisible, setReceiptModalVisible] = useState(false);
  const searchInputRef = useRef<any>(null);

  const { user } = useAuthStore();
  const {
    items,
    customerPhone,
    receiptType,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    setCustomerPhone,
    setReceiptType,
    getTotalAmount,
    getTotalQuantity,
  } = useCartStore();

  useEffect(() => {
    fetchProducts();
    searchInputRef.current?.focus();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await api.get('/store-products', { params: { pageSize: 200 } });
      const result = response.data.data;
      const list = Array.isArray(result) ? result : (result?.list || []);
      setProducts(list);
    } catch (err) {
      message.error('获取商品列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (value: string) => {
    setSearchKeyword(value.trim());
    if (!value.trim()) {
      return;
    }

    const found = products.find(
      (p) =>
        p.product?.barcode === value ||
        p.product?.name.toLowerCase().includes(value.toLowerCase())
    );

    if (found && found.stock > 0) {
      const unitPrice = found.promotionPrice || found.product?.basePrice || 0;
      addItem({
        productId: found.productId,
        productName: found.product?.name || '',
        barcode: found.product?.barcode || '',
        unitPrice,
        quantity: 1,
        stock: found.stock,
      });
      setSearchKeyword('');
      searchInputRef.current?.focus();
    }
  };

  const handleProductClick = (product: StoreProduct) => {
    if (product.stock <= 0) {
      message.warning('该商品库存不足');
      return;
    }
    const unitPrice = product.promotionPrice || product.product?.basePrice || 0;
    addItem({
      productId: product.productId,
      productName: product.product?.name || '',
      barcode: product.product?.barcode || '',
      unitPrice,
      quantity: 1,
      stock: product.stock,
    });
  };

  const handleCheckout = () => {
    if (items.length === 0) {
      message.warning('购物车为空');
      return;
    }
    setReceivedAmount(getTotalAmount());
    setPayModalVisible(true);
  };

  const handlePayment = async () => {
    try {
      setPaying(true);
      const totalAmount = getTotalAmount();
      const actualAmount = totalAmount;

      const orderData = {
        items: items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
        })),
        totalAmount,
        discountAmount: 0,
        actualAmount,
        paymentMethod,
        customerPhone: customerPhone || undefined,
        receiptType,
      };

      const response = await api.post('/orders', orderData);
      const order = response.data.data;

      setLastOrder(order);
      message.success('订单创建成功');
      setPayModalVisible(false);
      clearCart();

      if (receiptType === 'print' || receiptType === 'both') {
        handlePrintReceipt(order);
      }
      if (receiptType === 'electronic' || receiptType === 'both') {
        if (customerPhone) {
          message.success('电子小票已发送到顾客手机');
        } else {
          setReceiptModalVisible(true);
        }
      }

      fetchProducts();
    } catch (err: any) {
      message.error(err.response?.data?.message || '支付失败');
      fetchProducts();
    } finally {
      setPaying(false);
    }
  };

  const handlePrintReceipt = (order: Order) => {
    const printWindow = window.open('', '_blank', 'width=300,height=600');
    if (!printWindow) return;

    const receiptContent = `
      <html>
        <head>
          <title>购物小票</title>
          <style>
            body { font-family: 'Microsoft YaHei', sans-serif; font-size: 12px; padding: 10px; }
            .header { text-align: center; margin-bottom: 10px; }
            .store-name { font-size: 16px; font-weight: bold; }
            .divider { border-top: 1px dashed #000; margin: 8px 0; }
            .item { display: flex; justify-content: space-between; margin: 4px 0; }
            .total { font-weight: bold; font-size: 14px; }
            .footer { text-align: center; margin-top: 10px; font-size: 11px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="store-name">${order.storeName || order.store?.name || '门店'}</div>
            <div>小票号: ${order.orderNo}</div>
            <div>时间: ${new Date(order.createdAt).toLocaleString('zh-CN')}</div>
            <div>收银员: ${order.cashierName || order.cashier?.name || ''}</div>
          </div>
          <div class="divider"></div>
          ${order.items.map((item) => `
            <div class="item">
              <span>${item.productName} x${item.quantity}</span>
              <span>¥${item.subtotal.toFixed(2)}</span>
            </div>
            <div class="item" style="color: #666;">
              <span></span>
              <span>¥${item.unitPrice.toFixed(2)}/件</span>
            </div>
          `).join('')}
          <div class="divider"></div>
          <div class="item total">
            <span>合计:</span>
            <span>¥${order.totalAmount.toFixed(2)}</span>
          </div>
          <div class="item">
            <span>支付方式:</span>
            <span>${order.paymentMethod === 'cash' ? '现金' : order.paymentMethod === 'wechat' ? '微信' : order.paymentMethod === 'alipay' ? '支付宝' : '银行卡'}</span>
          </div>
          <div class="divider"></div>
          <div class="footer">
            <div>感谢您的光临！</div>
            <div>请妥善保管好您的购物凭证</div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(receiptContent);
    printWindow.document.close();
    printWindow.print();
  };

  const filteredProducts = products.filter(
    (p) =>
      !searchKeyword ||
      p.product?.barcode.includes(searchKeyword) ||
      p.product?.name.toLowerCase().includes(searchKeyword.toLowerCase())
  );

  const cartColumns = [
    {
      title: '商品',
      dataIndex: 'productName',
      key: 'productName',
      render: (text: string, record: CartItem) => (
        <div>
          <div className="font-medium">{text}</div>
          <div className="text-xs text-gray-500">{record.barcode}</div>
        </div>
      ),
    },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: 100,
      render: (price: number, record: CartItem) => {
        const product = products.find((p) => p.productId === record.productId);
        return (
          <div>
            <div className="text-emerald-600 font-medium">¥{price.toFixed(2)}</div>
            {product?.promotionPrice && (
              <div className="text-xs text-gray-400 line-through">¥{product.product?.basePrice.toFixed(2)}</div>
            )}
          </div>
        );
      },
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 120,
      render: (qty: number, record: CartItem) => (
        <div className="flex items-center gap-2">
          <Button
            size="small"
            onClick={() => updateQuantity(record.productId, qty - 1)}
          >
            -
          </Button>
          <InputNumber
            size="small"
            min={1}
            max={record.stock}
            value={qty}
            onChange={(val) => val && updateQuantity(record.productId, val)}
            style={{ width: 50 }}
          />
          <Button
            size="small"
            onClick={() => updateQuantity(record.productId, Math.min(qty + 1, record.stock))}
          >
            +
          </Button>
        </div>
      ),
    },
    {
      title: '小计',
      dataIndex: 'subtotal',
      key: 'subtotal',
      width: 100,
      render: (val: number) => <div className="font-semibold">¥{val.toFixed(2)}</div>,
    },
    {
      title: '操作',
      key: 'action',
      width: 60,
      render: (_: any, record: CartItem) => (
        <Button
          type="text"
          danger
          icon={<DeleteOutlined />}
          onClick={() => removeItem(record.productId)}
        />
      ),
    },
  ];

  const productColumns = [
    {
      title: '条码',
      dataIndex: ['product', 'barcode'],
      key: 'barcode',
      width: 120,
    },
    {
      title: '商品名称',
      dataIndex: ['product', 'name'],
      key: 'name',
      render: (text: string, record: StoreProduct) => (
        <div className="cursor-pointer hover:text-emerald-600" onClick={() => handleProductClick(record)}>
          {text}
          {record.promotionPrice && (
            <Tag color="red" className="ml-2">促销</Tag>
          )}
        </div>
      ),
    },
    {
      title: '类别',
      dataIndex: ['product', 'category'],
      key: 'category',
      width: 100,
    },
    {
      title: '售价',
      key: 'price',
      width: 100,
      render: (_: any, record: StoreProduct) => {
        const price = record.promotionPrice || record.product?.basePrice || 0;
        return (
          <div className="text-emerald-600 font-semibold">¥{price.toFixed(2)}</div>
        );
      },
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
      width: 80,
      render: (stock: number) => (
        <Tag color={stock > 20 ? 'green' : stock > 5 ? 'orange' : 'red'}>
          {stock}
        </Tag>
      ),
    },
  ];

  const totalAmount = getTotalAmount();
  const changeAmount = receivedAmount - totalAmount;

  return (
    <div className="h-full flex flex-col gap-4">
      <Card className="shadow-sm">
        <Row gutter={16} align="middle">
          <Col span={12}>
            <Search
              ref={searchInputRef}
              placeholder="扫码或输入商品条码/名称"
              allowClear
              enterButton={<SearchOutlined />}
              size="large"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onSearch={handleSearch}
              onPressEnter={(e) => handleSearch((e.target as HTMLInputElement).value)}
            />
          </Col>
          <Col span={4}>
            <Button icon={<ReloadOutlined />} size="large" onClick={fetchProducts}>
              刷新商品
            </Button>
          </Col>
          <Col span={8}>
            <Row gutter={16}>
              <Col span={12}>
                <Statistic
                  title="商品数量"
                  value={getTotalQuantity()}
                  prefix={<ShoppingCartOutlined />}
                  valueStyle={{ color: '#059669' }}
                />
              </Col>
              <Col span={12}>
                <Statistic
                  title="应付金额"
                  value={totalAmount}
                  precision={2}
                  prefix="¥"
                  valueStyle={{ color: '#dc2626' }}
                />
              </Col>
            </Row>
          </Col>
        </Row>
      </Card>

      <div className="flex-1 flex gap-4 min-h-0">
        <Card
          title="商品列表"
          className="flex-1 shadow-sm"
          loading={loading}
          extra={
            <span className="text-sm text-gray-500">
              共 {filteredProducts.length} 个商品，点击商品快速添加
            </span>
          }
        >
          <Table
            columns={productColumns}
            dataSource={filteredProducts}
            rowKey="id"
            size="small"
            pagination={{
              pageSize: 8,
              showSizeChanger: false,
            }}
            scroll={{ y: 320 }}
          />
        </Card>

        <Card
          title="购物车"
          className="w-2/5 shadow-sm"
          extra={
            <Popconfirm
              title="确定清空购物车？"
              onConfirm={clearCart}
              okText="确定"
              cancelText="取消"
            >
              <Button type="text" danger disabled={items.length === 0}>
                清空
              </Button>
            </Popconfirm>
          }
        >
          <Table
            columns={cartColumns}
            dataSource={items}
            rowKey="productId"
            size="small"
            pagination={false}
            scroll={{ y: 320 }}
            locale={{ emptyText: '购物车为空，请添加商品' }}
          />
        </Card>
      </div>

      <Card className="shadow-sm">
        <Row gutter={16} align="middle">
          <Col span={10}>
            <Space size="middle">
              <div>
                <label className="block text-sm text-gray-500 mb-1">顾客手机号（电子小票）</label>
                <Input
                  placeholder="选填，用于发送电子小票"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  style={{ width: 200 }}
                  prefix={<MobileOutlined />}
                />
              </div>
              <div>
                <label className="block text-sm text-gray-500 mb-1">小票类型</label>
                <Radio.Group value={receiptType} onChange={(e) => setReceiptType(e.target.value)}>
                  <Radio.Button value="print">
                    <PrinterOutlined /> 打印
                  </Radio.Button>
                  <Radio.Button value="electronic">
                    <MobileOutlined /> 电子
                  </Radio.Button>
                  <Radio.Button value="both">两者都要</Radio.Button>
                </Radio.Group>
              </div>
            </Space>
          </Col>
          <Col span={8} offset={6}>
            <div className="text-right">
              <div className="text-lg text-gray-500 mb-1">
                共 <span className="text-emerald-600 font-bold">{getTotalQuantity()}</span> 件商品
              </div>
              <div className="text-3xl font-bold text-red-600">
                ¥{totalAmount.toFixed(2)}
              </div>
            </div>
          </Col>
        </Row>
        <div className="mt-4 flex justify-end gap-3">
          <Button size="large" onClick={clearCart} disabled={items.length === 0}>
            取消
          </Button>
          <Button
            type="primary"
            size="large"
            icon={<DollarOutlined />}
            onClick={handleCheckout}
            disabled={items.length === 0}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            结账收款
          </Button>
        </div>
      </Card>

      <Modal
        title="收款"
        open={payModalVisible}
        onCancel={() => setPayModalVisible(false)}
        footer={null}
        width={420}
      >
        <div className="space-y-4">
          <div className="text-center py-4 bg-gray-50 rounded-lg">
            <div className="text-gray-500 mb-1">应付金额</div>
            <div className="text-4xl font-bold text-red-600">¥{totalAmount.toFixed(2)}</div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">支付方式</label>
            <Radio.Group
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full"
            >
              <Space direction="vertical" className="w-full">
                <Radio.Button value="wechat" className="w-full py-3">
                  <span className="text-green-600">●</span> 微信支付
                </Radio.Button>
                <Radio.Button value="alipay" className="w-full py-3">
                  <span className="text-blue-600">●</span> 支付宝
                </Radio.Button>
                <Radio.Button value="cash" className="w-full py-3">
                  <span className="text-yellow-600">●</span> 现金
                </Radio.Button>
                <Radio.Button value="card" className="w-full py-3">
                  <span className="text-purple-600">●</span> 银行卡
                </Radio.Button>
              </Space>
            </Radio.Group>
          </div>

          {paymentMethod === 'cash' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">实收金额</label>
              <InputNumber
                size="large"
                min={0}
                precision={2}
                value={receivedAmount}
                onChange={(val) => setReceivedAmount(val || 0)}
                style={{ width: '100%' }}
                prefix="¥"
                placeholder="请输入实收金额"
              />
              {receivedAmount > 0 && (
                <div className="mt-2 text-lg">
                  找零: <span className={`font-bold ${changeAmount >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    ¥{changeAmount.toFixed(2)}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 flex gap-3">
            <Button size="large" block onClick={() => setPayModalVisible(false)}>
              取消
            </Button>
            <Button
              type="primary"
              size="large"
              block
              loading={paying}
              onClick={handlePayment}
              disabled={paymentMethod === 'cash' && receivedAmount < totalAmount}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              确认收款
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        title="电子小票"
        open={receiptModalVisible}
        onCancel={() => setReceiptModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setReceiptModalVisible(false)}>
            关闭
          </Button>,
        ]}
      >
        {lastOrder && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="text-center mb-4">
              <div className="text-lg font-bold">{lastOrder.storeName || lastOrder.store?.name}</div>
              <div className="text-sm text-gray-500">单号: {lastOrder.orderNo}</div>
            </div>
            <div className="border-t border-dashed my-3"></div>
            {lastOrder.items.map((item) => (
              <div key={item.id} className="flex justify-between py-1">
                <span>{item.productName} x{item.quantity}</span>
                <span>¥{item.subtotal.toFixed(2)}</span>
              </div>
            ))}
            <div className="border-t border-dashed my-3"></div>
            <div className="flex justify-between font-bold text-lg">
              <span>合计</span>
              <span className="text-red-600">¥{lastOrder.totalAmount.toFixed(2)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default StorePos;
