import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/sales', authenticateToken, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const today = new Date().toISOString().slice(0, 10);
    const startOfDay = new Date(today);
    const endOfDay = new Date(today + 'T23:59:59');

    const where: any = {
      createdAt: { gte: startOfDay, lte: endOfDay },
    };

    if (user.role !== 'hq_admin' && user.storeId) {
      where.storeId = user.storeId;
    }

    const orders = await prisma.order.findMany({
      where,
      include: { store: { select: { id: true, name: true } } },
    });

    const totalSales = orders.reduce((sum, order) => sum + Number(order.actualAmount), 0);

    const storeSalesMap = new Map<number, { storeId: number; storeName: string; sales: number; orderCount: number }>();
    for (const order of orders) {
      const existing = storeSalesMap.get(order.storeId) || {
        storeId: order.storeId,
        storeName: order.store?.name || '',
        sales: 0,
        orderCount: 0,
      };
      existing.sales += Number(order.actualAmount);
      existing.orderCount += 1;
      storeSalesMap.set(order.storeId, existing);
    }

    const hourlySales = Array(24).fill(0).map((_, i) => ({ hour: `${i.toString().padStart(2, '0')}:00`, sales: 0 }));
    for (const order of orders) {
      const hour = order.createdAt.getHours();
      hourlySales[hour].sales += Number(order.actualAmount);
    }

    res.json({
      success: true,
      data: {
        totalSales,
        orderCount: orders.length,
        storeSales: Array.from(storeSalesMap.values()),
        hourlySales,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取销售数据失败' });
  }
});

export default router;
