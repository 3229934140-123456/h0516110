import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, requireRole } from '../middleware/auth';
import * as XLSX from 'xlsx';

const router = Router();

router.get('/store-ranking', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { month } = req.query;
    const targetMonth = month ? String(month) : new Date().toISOString().slice(0, 7);

    const startDate = new Date(targetMonth + '-01');
    const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0, 23, 59, 59);

    const stores = await prisma.store.findMany({
      include: {
        orders: {
          where: { createdAt: { gte: startDate, lte: endDate } },
          include: { items: true },
        },
      },
    });

    const ranking = stores.map((store, index) => {
      const totalSales = store.orders.reduce((sum, order) => sum + Number(order.actualAmount), 0);
      const orderCount = store.orders.length;
      const totalQuantity = store.orders.reduce((sum, order) =>
        sum + order.items.reduce((s, item) => s + item.quantity, 0), 0);

      return {
        rank: index + 1,
        storeId: store.id,
        storeName: store.name,
        area: store.area || '',
        sales: totalSales,
        orderCount,
        avgOrderAmount: orderCount > 0 ? totalSales / orderCount : 0,
        totalQuantity,
      };
    }).sort((a, b) => b.sales - a.sales).map((item, index) => ({ ...item, rank: index + 1 }));

    res.json({ success: true, data: ranking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取门店排名失败' });
  }
});

router.get('/product-ranking', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { month, top = 20 } = req.query;
    const targetMonth = month ? String(month) : new Date().toISOString().slice(0, 7);

    const startDate = new Date(targetMonth + '-01');
    const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0, 23, 59, 59);

    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: { createdAt: { gte: startDate, lte: endDate } },
      },
      include: { product: { select: { category: true } } },
    });

    const productMap = new Map<number, { productId: number; productName: string; category: string; quantity: number; sales: number }>();
    for (const item of orderItems) {
      const existing = productMap.get(item.productId) || {
        productId: item.productId,
        productName: item.productName,
        category: item.product?.category || '',
        quantity: 0,
        sales: 0,
      };
      existing.quantity += item.quantity;
      existing.sales += Number(item.subtotal);
      productMap.set(item.productId, existing);
    }

    const ranking = Array.from(productMap.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, Number(top))
      .map((item, index) => ({ ...item, rank: index + 1 }));

    res.json({ success: true, data: ranking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取商品排名失败' });
  }
});

router.get('/area-trend', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { months = 6 } = req.query;
    const monthCount = Number(months);

    const result: Array<{ date: string; area: string; sales: number }> = [];
    const areas = await prisma.store.findMany({ select: { area: true }, distinct: ['area'] });
    const areaList = areas.map(a => a.area).filter(Boolean) as string[];

    for (let i = monthCount - 1; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const monthStr = date.toISOString().slice(0, 7);
      const startDate = new Date(monthStr + '-01');
      const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0, 23, 59, 59);

      for (const area of areaList) {
        const stores = await prisma.store.findMany({
          where: { area },
          include: {
            orders: {
              where: { createdAt: { gte: startDate, lte: endDate } },
            },
          },
        });

        const sales = stores.reduce((sum, store) =>
          sum + store.orders.reduce((s, order) => s + Number(order.actualAmount), 0), 0);

        result.push({ date: monthStr, area, sales });
      }
    }

    res.json({ success: true, data: result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取地区趋势失败' });
  }
});

router.get('/export', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { month } = req.query;
    const targetMonth = month ? String(month) : new Date().toISOString().slice(0, 7);

    const startDate = new Date(targetMonth + '-01');
    const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0, 23, 59, 59);

    const [stores, orders, orderItems] = await Promise.all([
      prisma.store.findMany({
        include: {
          orders: { where: { createdAt: { gte: startDate, lte: endDate } } },
        },
      }),
      prisma.order.findMany({
        where: { createdAt: { gte: startDate, lte: endDate } },
        include: { store: { select: { name: true, area: true } }, cashier: { select: { name: true } } },
      }),
      prisma.orderItem.findMany({
        where: { order: { createdAt: { gte: startDate, lte: endDate } } },
      }),
    ]);

    const storeRanking = stores.map(store => ({
      门店名称: store.name,
      区域: store.area,
      销售额: store.orders.reduce((sum, o) => sum + Number(o.actualAmount), 0),
      订单数: store.orders.length,
      客单价: store.orders.length > 0
        ? (store.orders.reduce((sum, o) => sum + Number(o.actualAmount), 0) / store.orders.length).toFixed(2)
        : '0.00',
    })).sort((a, b) => b.销售额 - a.销售额);

    const productMap = new Map<string, { 商品名称: string; 类别: string; 销量: number; 销售额: number }>();
    for (const item of orderItems) {
      const key = item.productName;
      const existing = productMap.get(key) || { 商品名称: item.productName, 类别: '', 销量: 0, 销售额: 0 };
      existing.销量 += item.quantity;
      existing.销售额 += Number(item.subtotal);
      productMap.set(key, existing);
    }
    const productRanking = Array.from(productMap.values()).sort((a, b) => b.销量 - a.销量).slice(0, 50);

    const orderList = orders.map(order => ({
      订单号: order.orderNo,
      门店: order.store?.name,
      区域: order.store?.area,
      收银员: order.cashier?.name,
      商品金额: Number(order.totalAmount),
      优惠金额: Number(order.discountAmount),
      实收金额: Number(order.actualAmount),
      支付方式: order.paymentMethod,
      时间: order.createdAt.toISOString(),
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(storeRanking), '门店销售排名');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(productRanking), '商品销量排名');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(orderList), '订单明细');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="销售报表_${targetMonth}.xlsx"`);
    res.send(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '导出报表失败' });
  }
});

export default router;
