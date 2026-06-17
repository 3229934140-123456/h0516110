import React, { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Button,
  Modal,
  Form,
  Select,
  InputNumber,
  message,
  Tag,
  Space,
  Tabs,
  Row,
  Col,
  Statistic,
  Descriptions,
  List,
  Popconfirm,
} from 'antd';
import {
  SwapOutlined,
  PlusOutlined,
  CheckOutlined,
  CloseOutlined,
  ReloadOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
} from '@ant-design/icons';
import api from '../../lib/axios';
import { useAuthStore } from '../../store/useAuthStore';
import { Transfer, Store, StoreProduct, TransferItem } from '../../../shared/types';

const { Option } = Select;
const { TabPane } = Tabs;

interface TransferFormItem {
  productId: number;
  productName: string;
  quantity: number;
  stock: number;
}

const StoreTransfer: React.FC = () => {
  const [outgoingTransfers, setOutgoingTransfers] = useState<Transfer[]>([]);
  const [incomingTransfers, setIncomingTransfers] = useState<Transfer[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [currentTransfer, setCurrentTransfer] = useState<Transfer | null>(null);
  const [form] = Form.useForm();
  const [transferItems, setTransferItems] = useState<TransferFormItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const { user } = useAuthStore();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      const results = await Promise.allSettled([
        api.get('/transfers', { params: { type: 'out', pageSize: 200 } }),
        api.get('/transfers', { params: { type: 'in', pageSize: 200 } }),
        api.get('/stores'),
        api.get('/store-products', { params: { pageSize: 200 } }),
      ]);

      const [outgoingResult, incomingResult, storesResult, productsResult] = results;

      let errorMessages: string[] = [];

      if (outgoingResult.status === 'fulfilled') {
        const result = outgoingResult.value.data.data;
        const list = Array.isArray(result) ? result : (result?.list || []);
        setOutgoingTransfers(list);
      } else {
        errorMessages.push('调拨列表(发出)');
      }

      if (incomingResult.status === 'fulfilled') {
        const result = incomingResult.value.data.data;
        const list = Array.isArray(result) ? result : (result?.list || []);
        setIncomingTransfers(list);
      } else {
        errorMessages.push('调拨列表(收到)');
      }

      if (storesResult.status === 'fulfilled') {
        const result = storesResult.value.data.data;
        const list = Array.isArray(result) ? result : [];
        const filteredStores = list.filter((s: any) => s.status === 'open');
        setStores(filteredStores);
      } else {
        errorMessages.push('门店列表');
      }

      if (productsResult.status === 'fulfilled') {
        const result = productsResult.value.data.data;
        const list = Array.isArray(result) ? result : (result?.list || []);
        setProducts(list);
      } else {
        errorMessages.push('商品列表');
      }

      if (errorMessages.length > 0) {
        message.warning(`以下数据加载失败：${errorMessages.join('、')}，请刷新重试`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = () => {
    setTransferItems([
      ...transferItems,
      { productId: 0, productName: '', quantity: 1, stock: 0 },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setTransferItems(transferItems.filter((_, i) => i !== index));
  };

  const handleProductChange = (index: number, productId: number) => {
    const product = products.find((p) => p.productId === productId);
    if (!product) return;

    const newItems = [...transferItems];
    newItems[index] = {
      productId,
      productName: product.product?.name || '',
      quantity: 1,
      stock: product.stock,
    };
    setTransferItems(newItems);
  };

  const handleQuantityChange = (index: number, quantity: number) => {
    const newItems = [...transferItems];
    newItems[index].quantity = Math.max(1, Math.min(quantity, newItems[index].stock));
    setTransferItems(newItems);
  };

  const handleCreateTransfer = async () => {
    try {
      const values = await form.validateFields();

      if (transferItems.length === 0) {
        message.warning('请添加至少一个商品');
        return;
      }

      if (transferItems.some((item) => !item.productId)) {
        message.warning('请选择完整的商品信息');
        return;
      }

      setSubmitting(true);

      const transferData = {
        toStoreId: values.toStoreId,
        items: transferItems.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
        })),
      };

      await api.post('/transfers', transferData);
      message.success('调拨申请已提交');
      setCreateModalVisible(false);
      setTransferItems([]);
      form.resetFields();
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.message || '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAccept = async (transferId: number) => {
    try {
      await api.put(`/transfers/${transferId}/accept`);
      message.success('已确认接受调拨');
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.message || '操作失败');
      fetchData();
    }
  };

  const handleReject = async (transferId: number) => {
    try {
      await api.put(`/transfers/${transferId}/reject`);
      message.success('已拒绝调拨');
      fetchData();
    } catch (err: any) {
      message.error(err.response?.data?.message || '操作失败');
      fetchData();
    }
  };

  const handleViewDetail = (transfer: Transfer) => {
    setCurrentTransfer(transfer);
    setDetailModalVisible(true);
  };

  const getStatusTag = (status: string) => {
    const statusMap: Record<string, { color: string; text: string }> = {
      pending: { color: 'orange', text: '待确认' },
      accepted: { color: 'blue', text: '已接受' },
      rejected: { color: 'red', text: '已拒绝' },
      completed: { color: 'green', text: '已完成' },
    };
    const config = statusMap[status] || { color: 'default', text: status };
    return <Tag color={config.color}>{config.text}</Tag>;
  };

  const pendingOutgoing = outgoingTransfers.filter((t) => t.status === 'pending').length;
  const pendingIncoming = incomingTransfers.filter((t) => t.status === 'pending').length;

  const outgoingColumns = [
    {
      title: '调拨单号',
      dataIndex: 'transferNo',
      key: 'transferNo',
      width: 140,
    },
    {
      title: '调入门店',
      dataIndex: ['toStore', 'name'],
      key: 'toStore',
    },
    {
      title: '商品数量',
      key: 'itemCount',
      width: 100,
      render: (_: any, record: Transfer) => record.items?.length || 0,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => getStatusTag(status),
    },
    {
      title: '申请时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date: string) => new Date(date).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: any, record: Transfer) => (
        <Button type="link" onClick={() => handleViewDetail(record)}>
          详情
        </Button>
      ),
    },
  ];

  const incomingColumns = [
    {
      title: '调拨单号',
      dataIndex: 'transferNo',
      key: 'transferNo',
      width: 140,
    },
    {
      title: '调出门店',
      dataIndex: ['fromStore', 'name'],
      key: 'fromStore',
    },
    {
      title: '商品数量',
      key: 'itemCount',
      width: 100,
      render: (_: any, record: Transfer) => record.items?.length || 0,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => getStatusTag(status),
    },
    {
      title: '申请时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date: string) => new Date(date).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      render: (_: any, record: Transfer) => (
        <Space>
          <Button type="link" onClick={() => handleViewDetail(record)}>
            详情
          </Button>
          {record.status === 'pending' && (
            <>
              <Popconfirm
                title="确认接受此调拨？"
                onConfirm={() => handleAccept(record.id)}
                okText="确认"
                cancelText="取消"
              >
                <Button type="link" icon={<CheckOutlined />} className="text-green-600">
                  接受
                </Button>
              </Popconfirm>
              <Popconfirm
                title="确认拒绝此调拨？"
                onConfirm={() => handleReject(record.id)}
                okText="确认"
                cancelText="取消"
              >
                <Button type="link" danger icon={<CloseOutlined />}>
                  拒绝
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  const availableStores = stores.filter((s) => s.id !== user?.storeId && s.status === 'open');
  const availableProducts = products.filter((p) => p.stock > 0);

  return (
    <div className="space-y-4">
      <Row gutter={16}>
        <Col span={6}>
          <Card className="shadow-sm">
            <Statistic
              title="待确认（发出）"
              value={pendingOutgoing}
              prefix={<ArrowUpOutlined />}
              valueStyle={{ color: '#f59e0b' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="shadow-sm">
            <Statistic
              title="待确认（收到）"
              value={pendingIncoming}
              prefix={<ArrowDownOutlined />}
              valueStyle={{ color: '#ef4444' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="shadow-sm">
            <Statistic
              title="已发出调拨"
              value={outgoingTransfers.length}
              prefix={<SwapOutlined />}
              valueStyle={{ color: '#3b82f6' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="shadow-sm">
            <Statistic
              title="已收到调拨"
              value={incomingTransfers.length}
              prefix={<SwapOutlined />}
              valueStyle={{ color: '#059669' }}
            />
          </Card>
        </Col>
      </Row>

      <Card
        className="shadow-sm"
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={fetchData}>
              刷新
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setTransferItems([]);
                form.resetFields();
                setCreateModalVisible(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              发起调拨
            </Button>
          </Space>
        }
      >
        <Tabs defaultActiveKey="outgoing">
          <TabPane tab="我发出的" key="outgoing">
            <Table
              columns={outgoingColumns}
              dataSource={outgoingTransfers}
              rowKey="id"
              loading={loading}
              pagination={{
                pageSize: 10,
                showTotal: (total) => `共 ${total} 条记录`,
              }}
            />
          </TabPane>
          <TabPane tab={`我收到的 ${pendingIncoming > 0 ? `(${pendingIncoming})` : ''}`} key="incoming">
            <Table
              columns={incomingColumns}
              dataSource={incomingTransfers}
              rowKey="id"
              loading={loading}
              pagination={{
                pageSize: 10,
                showTotal: (total) => `共 ${total} 条记录`,
              }}
            />
          </TabPane>
        </Tabs>
      </Card>

      <Modal
        title="发起调拨申请"
        open={createModalVisible}
        onCancel={() => setCreateModalVisible(false)}
        width={700}
        footer={[
          <Button key="cancel" onClick={() => setCreateModalVisible(false)}>
            取消
          </Button>,
          <Button key="submit" type="primary" loading={submitting} onClick={handleCreateTransfer} className="bg-emerald-600 hover:bg-emerald-700">
            提交申请
          </Button>,
        ]}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="toStoreId"
            label="调入门店"
            rules={[{ required: true, message: '请选择调入门店' }]}
          >
            <Select placeholder="请选择调入门店">
              {availableStores.map((store) => (
                <Option key={store.id} value={store.id}>
                  {store.name} - {store.area}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <label className="text-sm font-medium text-gray-700">调拨商品</label>
              <Button type="dashed" size="small" icon={<PlusOutlined />} onClick={handleAddItem}>
                添加商品
              </Button>
            </div>

            {transferItems.length === 0 ? (
              <div className="text-center py-8 text-gray-400 bg-gray-50 rounded-lg">
                暂无商品，请点击上方"添加商品"按钮
              </div>
            ) : (
              <List
                dataSource={transferItems}
                renderItem={(item, index) => (
                  <List.Item className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg mb-2">
                    <Select
                      style={{ flex: 1 }}
                      placeholder="选择商品"
                      value={item.productId || undefined}
                      onChange={(value) => handleProductChange(index, value)}
                    >
                      {availableProducts.map((p) => (
                        <Option key={p.productId} value={p.productId}>
                          {p.product?.name} (库存: {p.stock})
                        </Option>
                      ))}
                    </Select>
                    <InputNumber
                      min={1}
                      max={item.stock || 999}
                      value={item.quantity}
                      onChange={(val) => val && handleQuantityChange(index, val)}
                      style={{ width: 100 }}
                    />
                    <Button
                      type="text"
                      danger
                      icon={<CloseOutlined />}
                      onClick={() => handleRemoveItem(index)}
                    />
                  </List.Item>
                )}
              />
            )}
          </div>
        </Form>
      </Modal>

      <Modal
        title="调拨详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        width={600}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
        ]}
      >
        {currentTransfer && (
          <div>
            <Descriptions bordered size="small" column={2} className="mb-4">
              <Descriptions.Item label="调拨单号">{currentTransfer.transferNo}</Descriptions.Item>
              <Descriptions.Item label="状态">{getStatusTag(currentTransfer.status)}</Descriptions.Item>
              <Descriptions.Item label="调出门店">{currentTransfer.fromStore?.name}</Descriptions.Item>
              <Descriptions.Item label="调入门店">{currentTransfer.toStore?.name}</Descriptions.Item>
              <Descriptions.Item label="申请时间" span={2}>
                {new Date(currentTransfer.createdAt).toLocaleString('zh-CN')}
              </Descriptions.Item>
              {currentTransfer.confirmedAt && (
                <Descriptions.Item label="确认时间" span={2}>
                  {new Date(currentTransfer.confirmedAt).toLocaleString('zh-CN')}
                </Descriptions.Item>
              )}
            </Descriptions>

            <div className="font-medium mb-2">调拨商品清单</div>
            <List
              dataSource={currentTransfer.items}
              bordered
              renderItem={(item: TransferItem) => (
                <List.Item className="flex justify-between">
                  <span>{item.productName}</span>
                  <span className="font-medium">x {item.quantity}</span>
                </List.Item>
              )}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default StoreTransfer;
