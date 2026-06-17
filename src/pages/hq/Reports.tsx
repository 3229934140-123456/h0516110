import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Select, Tabs, Tag, Space, message, DatePicker } from 'antd';
import { DownloadOutlined, TrophyOutlined, BarChartOutlined, LineChartOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import api from '../../lib/axios';
import { StoreRankingItem, ProductRankingItem, AreaTrendItem } from '../../../shared/types';
import dayjs from 'dayjs';

const { Option } = Select;
const { TabPane } = Tabs;

const HqReports: React.FC = () => {
  const [currentMonth, setCurrentMonth] = useState(dayjs().format('YYYY-MM'));
  const [storeRanking, setStoreRanking] = useState<StoreRankingItem[]>([]);
  const [productRanking, setProductRanking] = useState<ProductRankingItem[]>([]);
  const [areaTrend, setAreaTrend] = useState<AreaTrendItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchStoreRanking();
    fetchProductRanking();
    fetchAreaTrend();
  }, [currentMonth]);

  const fetchStoreRanking = async () => {
    setLoading(true);
    try {
      const response = await api.get('/reports/store-ranking', { params: { month: currentMonth } });
      setStoreRanking(response.data.data);
    } catch (err) {
      message.error('获取门店排名失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchProductRanking = async () => {
    try {
      const response = await api.get('/reports/product-ranking', { params: { month: currentMonth } });
      setProductRanking(response.data.data);
    } catch (err) {
      message.error('获取商品排名失败');
    }
  };

  const fetchAreaTrend = async () => {
    try {
      const response = await api.get('/reports/area-trend', { params: { months: 6 } });
      setAreaTrend(response.data.data);
    } catch (err) {
      message.error('获取地区趋势失败');
    }
  };

  const handleExport = async () => {
    try {
      const response = await api.get('/reports/export', {
        params: { month: currentMonth },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `销售报表_${currentMonth}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      message.success('导出成功');
    } catch (err) {
      message.error('导出失败');
    }
  };

  const getStoreChartOption = () => ({
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(255,255,255,0.95)',
    },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'value',
      axisLabel: { formatter: '¥{value}' },
    },
    yAxis: {
      type: 'category',
      data: storeRanking.slice(0, 10).reverse().map(s => s.storeName),
    },
    series: [{
      type: 'bar',
      data: storeRanking.slice(0, 10).reverse().map(s => s.sales),
      itemStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 1, y2: 0,
          colorStops: [
            { offset: 0, color: '#60a5fa' },
            { offset: 1, color: '#3b82f6' },
          ],
        },
        borderRadius: [0, 4, 4, 0],
      },
      label: {
        show: true,
        position: 'right',
        formatter: '¥{c}',
      },
    }],
  });

  const getProductChartOption = () => ({
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(255,255,255,0.95)',
    },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'center',
    },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['40%', '50%'],
      data: productRanking.slice(0, 8).map(p => ({
        name: p.productName,
        value: p.quantity,
      })),
      label: {
        formatter: '{b}: {c}件',
      },
    }],
  });

  const getAreaChartOption = () => {
    const areas = [...new Set(areaTrend.map(a => a.area))];
    const dates = [...new Set(areaTrend.map(a => a.date))].sort();
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(255,255,255,0.95)',
      },
      legend: { data: areas, bottom: 0 },
      grid: { left: '3%', right: '4%', bottom: '15%', top: '5%', containLabel: true },
      xAxis: { type: 'category', data: dates },
      yAxis: { type: 'value', axisLabel: { formatter: '¥{value}' } },
      series: areas.map((area, index) => ({
        name: area,
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: { width: 3, color: colors[index % colors.length] },
        itemStyle: { color: colors[index % colors.length] },
        data: dates.map(date => {
          const item = areaTrend.find(a => a.area === area && a.date === date);
          return item ? item.sales : 0;
        }),
      })),
    };
  };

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
    { title: '门店名称', dataIndex: 'storeName', render: (name: string) => <span className="font-medium">{name}</span> },
    { title: '区域', dataIndex: 'area', render: (area: string) => <Tag color="purple">{area}</Tag> },
    { title: '销售额', dataIndex: 'sales', render: (val: number) => <span className="text-blue-600 font-semibold">¥{val.toFixed(2)}</span> },
    { title: '订单数', dataIndex: 'orderCount', render: (val: number) => `${val} 单` },
    { title: '客单价', dataIndex: 'avgOrderAmount', render: (val: number) => `¥${val.toFixed(2)}` },
  ];

  const productColumns = [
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
    { title: '商品名称', dataIndex: 'productName', render: (name: string) => <span className="font-medium">{name}</span> },
    { title: '分类', dataIndex: 'category', render: (cat: string) => cat && <Tag color="blue">{cat}</Tag> },
    { title: '销量', dataIndex: 'quantity', render: (val: number) => <span className="text-emerald-600 font-semibold">{val} 件</span> },
    { title: '销售额', dataIndex: 'sales', render: (val: number) => `¥${val.toFixed(2)}` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <Space size="large">
          <h3 className="text-xl font-semibold text-gray-800 m-0">报表中心</h3>
          <DatePicker.MonthPicker
            value={dayjs(currentMonth)}
            onChange={(date) => date && setCurrentMonth(date.format('YYYY-MM'))}
            size="large"
            format="YYYY年MM月"
          />
        </Space>
        <Button type="primary" size="large" icon={<DownloadOutlined />} onClick={handleExport}>
          导出Excel报表
        </Button>
      </div>

      <Tabs defaultActiveKey="store" size="large">
        <TabPane tab={<span><TrophyOutlined /> 门店销售排名</span>} key="store">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <Card title="TOP10 门店销售" className="rounded-xl">
              <ReactECharts option={getStoreChartOption()} style={{ height: '350px' }} />
            </Card>
            <Card title="门店销售分布" className="rounded-xl">
              <ReactECharts option={{
                tooltip: { trigger: 'item' },
                series: [{
                  type: 'pie',
                  radius: ['45%', '75%'],
                  data: storeRanking.slice(0, 6).map(s => ({ name: s.storeName, value: s.sales })),
                }],
              }} style={{ height: '350px' }} />
            </Card>
          </div>
          <Table
            columns={storeColumns}
            dataSource={storeRanking}
            rowKey="storeId"
            loading={loading}
            pagination={false}
          />
        </TabPane>

        <TabPane tab={<span><BarChartOutlined /> 商品销量排行</span>} key="product">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <Card title="TOP8 商品销量占比" className="rounded-xl">
              <ReactECharts option={getProductChartOption()} style={{ height: '350px' }} />
            </Card>
            <Card title="TOP20 商品销量趋势" className="rounded-xl">
              <ReactECharts option={{
                tooltip: { trigger: 'axis' },
                grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
                xAxis: { type: 'category', data: productRanking.slice(0, 20).map(p => p.productName), axisLabel: { rotate: 45 } },
                yAxis: { type: 'value' },
                series: [{
                  type: 'bar',
                  data: productRanking.slice(0, 20).map(p => p.quantity),
                  itemStyle: { color: '#10b981', borderRadius: [4, 4, 0, 0] },
                }],
              }} style={{ height: '350px' }} />
            </Card>
          </div>
          <Table
            columns={productColumns}
            dataSource={productRanking}
            rowKey="productId"
            pagination={{ pageSize: 20 }}
          />
        </TabPane>

        <TabPane tab={<span><LineChartOutlined /> 地区业绩趋势</span>} key="area">
          <Card title="近6个月各地区业绩趋势" className="rounded-xl mb-6">
            <ReactECharts option={getAreaChartOption()} style={{ height: '400px' }} />
          </Card>
        </TabPane>
      </Tabs>
    </div>
  );
};

export default HqReports;
