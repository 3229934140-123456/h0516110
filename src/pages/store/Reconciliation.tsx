import React, { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Button,
  Modal,
  Form,
  InputNumber,
  Input,
  message,
  Tag,
  Space,
  Row,
  Col,
  Statistic,
  DatePicker,
  Descriptions,
} from 'antd';
import {
  FileTextOutlined,
  PlusOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import api from '../../lib/axios';
import { Reconciliation } from '../../../shared/types';
import dayjs, { Dayjs } from 'dayjs';

const { TextArea } = Input;

const StoreReconciliation: React.FC = () => {
  const [reconciliations, setReconciliations] = useState<Reconciliation[]>([]);
  const [loading, setLoading] = useState(false);
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [currentReconciliation, setCurrentReconciliation] = useState<Reconciliation | null>(null);
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [systemAmount, setSystemAmount] = useState<number>(0);

  useEffect(() => {
    fetchReconciliations();
  }, []);

  const fetchReconciliations = async () => {
    try {
      setLoading(true);
      const response = await api.get('/reconciliations', { params: { pageSize: 200 } });
      const result = response.data.data;
      const list = Array.isArray(result) ? result : (result?.list || []);
      setReconciliations(list);
    } catch (err) {
      message.error('获取对账记录失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchSystemAmount = async (date: Dayjs) => {
    try {
      const dateStr = date.format('YYYY-MM-DD');
      const response = await api.get(`/reconciliations/system-amount?date=${dateStr}`);
      const data = response.data.data;
      setSystemAmount(data?.systemAmount || 0);

      if (data?.existing) {
        form.setFieldsValue({
          actualAmount: data.existing.actualAmount,
          differenceReason: data.existing.differenceReason,
        });
      } else {
        form.setFieldsValue({
          actualAmount: undefined,
          differenceReason: undefined,
        });
      }
    } catch (err) {
      message.error('获取系统金额失败');
    }
  };

  const handleCreate = () => {
    setSelectedDate(dayjs());
    setSystemAmount(0);
    form.resetFields();
    fetchSystemAmount(dayjs());
    setCreateModalVisible(true);
  };

  const handleDateChange = (date: Dayjs | null) => {
    if (date) {
      setSelectedDate(date);
      fetchSystemAmount(date);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const difference = values.actualAmount - systemAmount;

      const reconciliationData = {
        reconciliationDate: selectedDate.format('YYYY-MM-DD'),
        systemAmount,
        actualAmount: values.actualAmount,
        difference,
        differenceReason: difference !== 0 ? values.differenceReason : undefined,
      };

      await api.post('/reconciliations', reconciliationData);
      message.success('对账提交成功');
      setCreateModalVisible(false);
      fetchReconciliations();
    } catch (err: any) {
      message.error(err.response?.data?.message || '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetail = (record: Reconciliation) => {
    setCurrentReconciliation(record);
    setDetailModalVisible(true);
  };

  const submittedCount = reconciliations.filter((r) => r.status === 'submitted').length;
  const totalDifference = reconciliations.reduce((sum, r) => sum + r.difference, 0);

  const columns = [
    {
      title: '对账日期',
      dataIndex: 'reconciliationDate',
      key: 'reconciliationDate',
      width: 140,
    },
    {
      title: '系统记录',
      dataIndex: 'systemAmount',
      key: 'systemAmount',
      width: 120,
      render: (val: number) => <span>¥{val.toFixed(2)}</span>,
    },
    {
      title: '实收金额',
      dataIndex: 'actualAmount',
      key: 'actualAmount',
      width: 120,
      render: (val: number) => <span>¥{val.toFixed(2)}</span>,
    },
    {
      title: '差额',
      dataIndex: 'difference',
      key: 'difference',
      width: 120,
      render: (val: number) => (
        <span className={val === 0 ? 'text-green-600' : val > 0 ? 'text-blue-600' : 'text-red-600'}>
          {val >= 0 ? '+' : ''}¥{val.toFixed(2)}
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) =>
        status === 'submitted' ? (
          <Tag color="green">已提交</Tag>
        ) : (
          <Tag color="orange">待提交</Tag>
        ),
    },
    {
      title: '提交时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date: string) => new Date(date).toLocaleString('zh-CN'),
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: any, record: Reconciliation) => (
        <Button type="link" icon={<EyeOutlined />} onClick={() => handleViewDetail(record)}>
          详情
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <Row gutter={16}>
        <Col span={8}>
          <Card className="shadow-sm">
            <Statistic
              title="已提交对账"
              value={submittedCount}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#059669' }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card className="shadow-sm">
            <Statistic
              title="累计差额"
              value={totalDifference}
              precision={2}
              prefix={totalDifference >= 0 ? '+' : ''}
              suffix="¥"
              valueStyle={{ color: totalDifference >= 0 ? '#3b82f6' : '#ef4444' }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card className="shadow-sm">
            <Statistic
              title="总记录数"
              value={reconciliations.length}
              prefix={<FileTextOutlined />}
              valueStyle={{ color: '#6366f1' }}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="对账记录"
        className="shadow-sm"
        extra={
          <Space>
            <Button icon={<ReloadOutlined />} onClick={fetchReconciliations}>
              刷新
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleCreate}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              今日对账
            </Button>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={reconciliations}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
        />
      </Card>

      <Modal
        title="收银对账"
        open={createModalVisible}
        onCancel={() => setCreateModalVisible(false)}
        width={500}
        footer={[
          <Button key="cancel" onClick={() => setCreateModalVisible(false)}>
            取消
          </Button>,
          <Button
            key="submit"
            type="primary"
            loading={submitting}
            onClick={handleSubmit}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            提交对账
          </Button>,
        ]}
      >
        <Form form={form} layout="vertical">
          <Form.Item label="对账日期">
            <DatePicker
              value={selectedDate}
              onChange={handleDateChange}
              disabledDate={(current) => current && current > dayjs().endOf('day')}
              style={{ width: '100%' }}
            />
          </Form.Item>

          <div className="mb-4 p-4 bg-blue-50 rounded-lg">
            <div className="text-sm text-blue-600 mb-2">系统记录应收金额</div>
            <div className="text-3xl font-bold text-blue-700">¥{systemAmount.toFixed(2)}</div>
            <div className="text-xs text-blue-500 mt-1">
              {selectedDate.format('YYYY-MM-DD')} 的订单总额
            </div>
          </div>

          <Form.Item
            name="actualAmount"
            label="实收金额"
            rules={[
              { required: true, message: '请输入实收金额' },
              { type: 'number', min: 0, message: '实收金额不能为负数' },
            ]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              precision={2}
              placeholder="请输入实际收到的金额"
              prefix="¥"
              size="large"
            />
          </Form.Item>

          {form.getFieldValue('actualAmount') !== undefined &&
            form.getFieldValue('actualAmount') !== null && (
              <div className="mb-4">
                <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <span className="text-gray-600">差额</span>
                  <span
                    className={`text-xl font-bold ${
                      form.getFieldValue('actualAmount') - systemAmount === 0
                        ? 'text-green-600'
                        : form.getFieldValue('actualAmount') - systemAmount > 0
                        ? 'text-blue-600'
                        : 'text-red-600'
                    }`}
                  >
                    {form.getFieldValue('actualAmount') - systemAmount >= 0 ? '+' : ''}¥
                    {(form.getFieldValue('actualAmount') - systemAmount).toFixed(2)}
                  </span>
                </div>
                {form.getFieldValue('actualAmount') - systemAmount !== 0 && (
                  <div className="mt-2 p-3 bg-yellow-50 rounded-lg">
                    <div className="flex items-center gap-2 text-yellow-700">
                      <WarningOutlined />
                      <span className="text-sm">存在差异，请填写差异说明</span>
                    </div>
                  </div>
                )}
              </div>
            )}

          <Form.Item
            name="differenceReason"
            label="差异说明"
            rules={[
              ({ getFieldValue }) => ({
                validator(_, value) {
                  const difference = getFieldValue('actualAmount') - systemAmount;
                  if (difference !== 0 && (!value || !value.trim())) {
                    return Promise.reject('请填写差异说明');
                  }
                  return Promise.resolve();
                },
              }),
            ]}
          >
            <TextArea
              rows={4}
              placeholder="请说明差异原因，如：现金短款、长款、退款未记录等"
              maxLength={500}
              showCount
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="对账详情"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        width={500}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
        ]}
      >
        {currentReconciliation && (
          <div>
            <Descriptions bordered size="small" column={1} className="mb-4">
              <Descriptions.Item label="对账日期">
                {currentReconciliation.reconciliationDate}
              </Descriptions.Item>
              <Descriptions.Item label="系统记录金额">
                <span className="text-blue-600">¥{currentReconciliation.systemAmount.toFixed(2)}</span>
              </Descriptions.Item>
              <Descriptions.Item label="实收金额">
                <span className="text-emerald-600">¥{currentReconciliation.actualAmount.toFixed(2)}</span>
              </Descriptions.Item>
              <Descriptions.Item label="差额">
                <span
                  className={
                    currentReconciliation.difference === 0
                      ? 'text-green-600'
                      : currentReconciliation.difference > 0
                      ? 'text-blue-600'
                      : 'text-red-600'
                  }
                >
                  {currentReconciliation.difference >= 0 ? '+' : ''}¥
                  {currentReconciliation.difference.toFixed(2)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="状态">
                {currentReconciliation.status === 'submitted' ? (
                  <Tag color="green">已提交</Tag>
                ) : (
                  <Tag color="orange">待提交</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="提交时间">
                {new Date(currentReconciliation.createdAt).toLocaleString('zh-CN')}
              </Descriptions.Item>
            </Descriptions>

            {currentReconciliation.differenceReason && (
              <div className="p-3 bg-gray-50 rounded-lg">
                <div className="text-sm font-medium text-gray-700 mb-1">差异说明</div>
                <div className="text-gray-600">{currentReconciliation.differenceReason}</div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default StoreReconciliation;
