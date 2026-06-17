import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, requireRole } from '../middleware/auth';
import { Order, OrderItem } from '../../shared/types';

const router = Router();

function generateOrderNo() {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `ORD${dateStr}${random}`;
}

router.post('/', authenticateToken, requireRole('store_manager', 'cashier'), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const { items, totalAmount, discountAmount, actualAmount, paymentMethod, customerPhone, receiptType } = req.body;

    if (!user.storeId) {
      return res.status(400).json({ success: false, message: '用户不属于任何门店' });
    }

    const orderNo = generateOrderNo();

    const order = await prisma.order.create({
      data: {
        orderNo,
        storeId: user.storeId,
        cashierId: user.id,
        totalAmount,
        discountAmount,
        actualAmount,
        paymentMethod,
        customerPhone,
        receiptType,
        items: {
          create: items.map((item: any) => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            subtotal: item.subtotal,
          })),
        },
      },
      include: {
        items: true,
        cashier: { select: { name: true } },
        store: { select: { name: true } },
      },
    });

    for (const item of items) {
      await prisma.storeProduct.updateMany({
        where: {
          storeId: user.storeId,
          productId: item.productId,
        },
        data: {
          stock: { decrement: item.quantity },
          updatedAt: new Date(),
        },
      });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('order:created', {
        orderId: order.id,
        storeId: order.storeId,
        amount: actualAmount,
        createdAt: order.createdAt,
      });
    }

    res.json({
      success: true,
      data: {
        id: order.id,
        orderNo: order.orderNo,
        totalAmount: Number(order.totalAmount),
        discountAmount: Number(order.discountAmount),
        actualAmount: Number(order.actualAmount),
        paymentMethod: order.paymentMethod,
        receiptType: order.receiptType,
        createdAt: order.createdAt.toISOString(),
        items: order.items.map((item: any) => ({
          id: item.id,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          subtotal: Number(item.subtotal),
        })),
        cashierName: order.cashier?.name,
        storeName: order.store?.name,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '创建订单失败' });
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
      where.createdAt = { ...where.createdAt, gte: new Date(String(startDate)) };
    }
    if (endDate) {
      where.createdAt = { ...where.createdAt, lte: new Date(String(endDate) + 'T23:59:59') };
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: true,
          cashier: { select: { name: true } },
          store: { select: { name: true } },
        },
        skip,
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.order.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        list: orders.map(order => ({
          id: order.id,
          orderNo: order.orderNo,
          storeId: order.storeId,
          storeName: order.store?.name,
          cashierName: order.cashier?.name,
          totalAmount: Number(order.totalAmount),
          discountAmount: Number(order.discountAmount),
          actualAmount: Number(order.actualAmount),
          paymentMethod: order.paymentMethod,
          itemCount: order.items.length,
          createdAt: order.createdAt.toISOString(),
        })),
        total,
        page: Number(page),
        pageSize: Number(pageSize),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取订单列表失败' });
  }
});

router.get('/:id', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = req.user!;

    const order = await prisma.order.findUnique({
      where: { id: Number(id) },
      include: {
        items: true,
        cashier: { select: { name: true } },
        store: { select: { name: true, address: true, phone: true } },
      },
    });

    if (!order) {
      return res.status(404).json({ success: false, message: '订单不存在' });
    }

    if (user.role !== 'hq_admin' && order.storeId !== user.storeId) {
      return res.status(403).json({ success: false, message: '权限不足' });
    }

    res.json({
      success: true,
      data: {
        id: order.id,
        orderNo: order.orderNo,
        storeName: order.store?.name,
        storeAddress: order.store?.address,
        storePhone: order.store?.phone,
        cashierName: order.cashier?.name,
        totalAmount: Number(order.totalAmount),
        discountAmount: Number(order.discountAmount),
        actualAmount: Number(order.actualAmount),
        paymentMethod: order.paymentMethod,
        customerPhone: order.customerPhone,
        receiptType: order.receiptType,
        createdAt: order.createdAt.toISOString(),
        items: order.items.map(item => ({
          id: item.id,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          subtotal: Number(item.subtotal),
        })),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取订单详情失败' });
  }
});

export default router;
