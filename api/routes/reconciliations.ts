import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();

router.get('/system-amount', authenticateToken, requireRole('store_manager'), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ success: false, message: '缺少日期参数' });
    }

    const dateStr = String(date);
    const startOfDay = new Date(dateStr + 'T00:00:00');
    const endOfDay = new Date(dateStr + 'T23:59:59');

    const orders = await prisma.order.findMany({
      where: {
        storeId: user.storeId,
        createdAt: { gte: startOfDay, lte: endOfDay },
      },
      select: { actualAmount: true, paymentMethod: true },
    });

    const systemAmount = orders.reduce((sum, order) => sum + Number(order.actualAmount), 0);
    const paymentStats = orders.reduce((stats, order) => {
      stats[order.paymentMethod] = (stats[order.paymentMethod] || 0) + Number(order.actualAmount);
      return stats;
    }, {} as Record<string, number>);

    const existing = await prisma.reconciliation.findUnique({
      where: {
        storeId_reconciliationDate: {
          storeId: user.storeId!,
          reconciliationDate: new Date(dateStr),
        },
      },
    });

    res.json({
      success: true,
      data: {
        date: dateStr,
        systemAmount,
        orderCount: orders.length,
        paymentStats,
        existing: existing ? {
          id: existing.id,
          systemAmount: Number(existing.systemAmount),
          actualAmount: Number(existing.actualAmount),
          difference: Number(existing.difference),
          differenceReason: existing.differenceReason,
          status: existing.status,
        } : null,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取系统金额失败' });
  }
});

router.get('/today', authenticateToken, requireRole('store_manager'), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const today = new Date().toISOString().slice(0, 10);

    const startOfDay = new Date(today + 'T00:00:00');
    const endOfDay = new Date(today + 'T23:59:59');

    const orders = await prisma.order.findMany({
      where: {
        storeId: user.storeId,
        createdAt: { gte: startOfDay, lte: endOfDay },
      },
      select: { actualAmount: true, paymentMethod: true },
    });

    const systemAmount = orders.reduce((sum, order) => sum + Number(order.actualAmount), 0);
    const paymentStats = orders.reduce((stats, order) => {
      stats[order.paymentMethod] = (stats[order.paymentMethod] || 0) + Number(order.actualAmount);
      return stats;
    }, {} as Record<string, number>);

    const existing = await prisma.reconciliation.findUnique({
      where: {
        storeId_reconciliationDate: {
          storeId: user.storeId!,
          reconciliationDate: new Date(today),
        },
      },
    });

    res.json({
      success: true,
      data: {
        date: today,
        systemAmount,
        orderCount: orders.length,
        paymentStats,
        existing: existing ? {
          id: existing.id,
          actualAmount: Number(existing.actualAmount),
          difference: Number(existing.difference),
          differenceReason: existing.differenceReason,
          status: existing.status,
        } : null,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取对账数据失败' });
  }
});

router.post('/', authenticateToken, requireRole('store_manager'), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const { reconciliationDate, systemAmount, actualAmount, difference, differenceReason } = req.body;

    if (actualAmount === undefined || actualAmount === null) {
      return res.status(400).json({ success: false, message: '请输入实收金额' });
    }

    const dateStr = reconciliationDate || new Date().toISOString().slice(0, 10);

    if (Math.abs(difference) > 0 && (!differenceReason || !differenceReason.trim())) {
      return res.status(400).json({ success: false, message: '存在差额，请填写差异说明' });
    }

    const existing = await prisma.reconciliation.findUnique({
      where: {
        storeId_reconciliationDate: {
          storeId: user.storeId!,
          reconciliationDate: new Date(dateStr),
        },
      },
    });

    let reconciliation;
    if (existing) {
      reconciliation = await prisma.reconciliation.update({
        where: { id: existing.id },
        data: {
          systemAmount,
          actualAmount,
          difference,
          differenceReason: Math.abs(difference) > 0 ? differenceReason : null,
          status: 'submitted',
        },
      });
    } else {
      reconciliation = await prisma.reconciliation.create({
        data: {
          storeId: user.storeId!,
          reconciliationDate: new Date(dateStr),
          systemAmount,
          actualAmount,
          difference,
          differenceReason: Math.abs(difference) > 0 ? differenceReason : null,
          status: 'submitted',
        },
      });
    }

    res.json({ success: true, data: reconciliation });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '提交对账失败' });
  }
});

router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const { storeId, startDate, endDate, page = 1, pageSize = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(pageSize);

    const where: any = {};
    if (user.role === 'hq_admin') {
      if (storeId) where.storeId = Number(storeId);
    } else {
      where.storeId = user.storeId;
    }

    if (startDate) {
      where.reconciliationDate = { ...where.reconciliationDate, gte: new Date(String(startDate)) };
    }
    if (endDate) {
      where.reconciliationDate = { ...where.reconciliationDate, lte: new Date(String(endDate)) };
    }

    const [reconciliations, total] = await Promise.all([
      prisma.reconciliation.findMany({
        where,
        include: { store: { select: { name: true, area: true } } },
        skip,
        take: Number(pageSize),
        orderBy: { reconciliationDate: 'desc' },
      }),
      prisma.reconciliation.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        list: reconciliations.map(r => ({
          id: r.id,
          storeId: r.storeId,
          storeName: r.store?.name,
          area: r.store?.area,
          reconciliationDate: r.reconciliationDate.toISOString().slice(0, 10),
          systemAmount: Number(r.systemAmount),
          actualAmount: Number(r.actualAmount),
          difference: Number(r.difference),
          differenceReason: r.differenceReason,
          status: r.status,
          createdAt: r.createdAt.toISOString(),
        })),
        total,
        page: Number(page),
        pageSize: Number(pageSize),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取对账列表失败' });
  }
});

export default router;
