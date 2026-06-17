import React, { useState, useEffect, useRef } from 'react';
import { Card, Statistic, Row, Col, Table, Tag, Empty } from 'antd';
import { ArrowUpOutlined, ShoppingCartOutlined, DollarOutlined, ShopOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import api from '../../lib/axios';
import { DashboardSalesData } from '../../../shared/types';
import io from 'socket.io-client';

const { Countdown } = Statistic;

const HqDashboard: React.FC = () => {
  const [salesData, setSalesData] = useState<DashboardSalesData | null>(null);
  const [loading, setLoading] = useState(true);
  const socketRef = useRef<any>(null);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);

    socketRef.current = io('http://localhost:3002');
    socketRef.current.on('order:created', (data: any) => {
      fetchData();
    });

    return () => {
      clearInterval(interval);
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, []);

  const fetchData = async () => {
    try {
      const response = await api.get('/dashboard/sales');
      setSalesData(response.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getLineChartOption = () => ({
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255,255,255,0.95)',
      borderColor: '#e5e7eb',
      borderWidth: 1,
      textStyle: { color: '#374151' },
    },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: salesData?.hourlySales.map(h => h.hour) || [],
      axisLine: { lineStyle: { color: '#e5e7eb' } },
      axisLabel: { color: '#6b7280' },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#e5e7eb' } },
      axisLabel: { color: '#6b7280', formatter: '¥{value}' },
      splitLine: { lineStyle: { color: '#f3f4f6' } },
    },
    series: [
      {
        name: '销售额',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { width: 3, color: '#3b82f6' },
        itemStyle: { color: '#3b82f6' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(59, 130, 246, 0.3)' },
              { offset: 1, color: 'rgba(59, 130, 246, 0.05)' },
            ],
          },
        },
        data: salesData?.hourlySales.map(h => h.sales) || [],
      },
    ],
  });

  const getBarChartOption = () => ({
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255,255,255,0.95)',
      borderColor: '#e5e7eb',
      borderWidth: 1,
      textStyle: { color: '#374151' },
    },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      data: salesData?.storeSales.map(s => s.storeName) || [],
      axisLine: { lineStyle: { color: '#e5e7eb' } },
      axisLabel: { color: '#6b7280' },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: '#e5e7eb' } },
      axisLabel: { color: '#6b7280', formatter: '¥{value}' },
      splitLine: { lineStyle: { color: '#f3f4f6' } },
    },
    series: [
      {
        name: '销售额',
        type: 'bar',
        barWidth: '50%',
        itemStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: '#60a5fa' },
              { offset: 1, color: '#3b82f6' },
            ],
          },
          borderRadius: [4, 4, 0, 0],
        },
        data: salesData?.storeSales.map(s => s.sales) || [],
      },
    ],
  });

  const storeColumns = [
    {
      title: '排名',
      dataIndex: 'rank',
      width: 80,
      render: (rank: number) => {
        const colors = ['bg-yellow-400', 'bg-gray-300', 'bg-amber-600'];
        return (
          <div className="flex items-center justify-center">
            {rank <= 3 ? (
              <span className={`w-8 h-8 rounded-full ${colors[rank - 1]} text-white font-bold flex items-center justify-center text-sm`}>
                {rank}
              </span>
            ) : (
              <span className="text-gray-500 font-medium">{rank}</span>
            )}
          </div>
        );
      },
    },
    {
      title: '门店名称',
      dataIndex: 'storeName',
      render: (name: string) => <span className="font-medium text-gray-800">{name}</span>,
    },
    {
      title: '销售额',
      dataIndex: 'sales',
      render: (val: number) => <span className="text-blue-600 font-semibold">¥{val.toFixed(2)}</span>,
    },
    {
      title: '订单数',
      dataIndex: 'orderCount',
      render: (val: number) => <span className="text-gray-600">{val} 单</span>,
    },
    {
      title: '状态',
      render: () => <Tag color="green">营业中</Tag>,
    },
  ];

  const storeTableData = salesData?.storeSales
    .sort((a, b) => b.sales - a.sales)
    .map((s, i) => ({ ...s, rank: i + 1, key: s.storeId })) || [];

  if (loading && !salesData) {
    return <div className="flex items-center justify-center h-96">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0 rounded-xl shadow-lg" styles={{ body: { padding: '24px' } }}>
            <Statistic
              title={<span className="text-blue-100 text-sm">今日总营业额</span>}
              value={salesData?.totalSales || 0}
              prefix={<DollarOutlined />}
              suffix="元"
              valueStyle={{ color: 'white', fontSize: '32px', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white border-0 rounded-xl shadow-lg" styles={{ body: { padding: '24px' } }}>
            <Statistic
              title={<span className="text-emerald-100 text-sm">今日订单数</span>}
              value={salesData?.orderCount || 0}
              prefix={<ShoppingCartOutlined />}
              suffix="单"
              valueStyle={{ color: 'white', fontSize: '32px', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white border-0 rounded-xl shadow-lg" styles={{ body: { padding: '24px' } }}>
            <Statistic
              title={<span className="text-purple-100 text-sm">活跃门店</span>}
              value={salesData?.storeSales.length || 0}
              prefix={<ShopOutlined />}
              suffix="家"
              valueStyle={{ color: 'white', fontSize: '32px', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white border-0 rounded-xl shadow-lg" styles={{ body: { padding: '24px' } }}>
            <Statistic
              title={<span className="text-orange-100 text-sm">客单价</span>}
              value={salesData?.orderCount ? (salesData.totalSales / salesData.orderCount) : 0}
              prefix={<ArrowUpOutlined />}
              suffix="元"
              precision={2}
              valueStyle={{ color: 'white', fontSize: '32px', fontWeight: 'bold' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title="今日销售趋势" className="rounded-xl shadow-sm border-gray-100" extra={<Tag color="blue">每30秒自动刷新</Tag>}>
            {salesData?.hourlySales?.some(h => h.sales > 0) ? (
              <ReactECharts option={getLineChartOption()} style={{ height: '320px' }} />
            ) : (
              <Empty description="今日暂无销售数据" className="py-16" />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="各门店今日销售对比" className="rounded-xl shadow-sm border-gray-100">
            {salesData?.storeSales?.length ? (
              <ReactECharts option={getBarChartOption()} style={{ height: '320px' }} />
            ) : (
              <Empty description="暂无门店销售数据" className="py-16" />
            )}
          </Card>
        </Col>
      </Row>

      <Card title="门店销售排行" className="rounded-xl shadow-sm border-gray-100">
        <Table
          columns={storeColumns}
          dataSource={storeTableData}
          pagination={false}
          rowKey="key"
        />
      </Card>
    </div>
  );
};

export default HqDashboard;
