import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();

function generateTransferNo() {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `TRF${dateStr}${random}`;
}

router.get('/', authenticateToken, requireRole('hq_admin', 'store_manager'), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const { status, type, page = 1, pageSize = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(pageSize);

    const where: any = {};
    if (user.role !== 'hq_admin' && user.storeId) {
      if (type === 'out') {
        where.fromStoreId = user.storeId;
      } else if (type === 'in') {
        where.toStoreId = user.storeId;
      } else {
        where.OR = [{ fromStoreId: user.storeId }, { toStoreId: user.storeId }];
      }
    }
    if (status) where.status = String(status);

    const [transfers, total] = await Promise.all([
      prisma.transfer.findMany({
        where,
        include: {
          items: true,
          fromStore: { select: { name: true } },
          toStore: { select: { name: true } },
        },
        skip,
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.transfer.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        list: transfers.map(t => ({
          id: t.id,
          transferNo: t.transferNo,
          fromStoreId: t.fromStoreId,
          fromStore: t.fromStore,
          toStoreId: t.toStoreId,
          toStore: t.toStore,
          status: t.status,
          items: t.items,
          itemCount: t.items.length,
          totalQuantity: t.items.reduce((sum, item) => sum + item.quantity, 0),
          createdAt: t.createdAt.toISOString(),
          confirmedAt: t.confirmedAt?.toISOString(),
        })),
        total,
        page: Number(page),
        pageSize: Number(pageSize),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取调拨列表失败' });
  }
});

router.get('/pending/count', authenticateToken, requireRole('store_manager'), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const count = await prisma.transfer.count({
      where: {
        toStoreId: user.storeId,
        status: 'pending',
      },
    });
    res.json({ success: true, data: count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取待确认数量失败' });
  }
});

router.post('/', authenticateToken, requireRole('store_manager'), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const { toStoreId, items } = req.body;

    if (!user.storeId) {
      return res.status(400).json({ success: false, message: '用户不属于任何门店' });
    }

    if (user.storeId === toStoreId) {
      return res.status(400).json({ success: false, message: '不能调入本门店' });
    }

    for (const item of items) {
      const storeProduct = await prisma.storeProduct.findUnique({
        where: {
          storeId_productId: {
            storeId: user.storeId,
            productId: item.productId,
          },
        },
      });
      if (!storeProduct || storeProduct.stock < item.quantity) {
        return res.status(400).json({ success: false, message: `商品 ${item.productName} 库存不足` });
      }
    }

    const transferNo = generateTransferNo();

    const transfer = await prisma.transfer.create({
      data: {
        transferNo,
        fromStoreId: user.storeId,
        toStoreId,
        items: {
          create: items.map((item: any) => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
          })),
        },
      },
      include: { items: true },
    });

    res.json({ success: true, data: transfer });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '创建调拨失败' });
  }
});

router.put('/:id/accept', authenticateToken, requireRole('store_manager'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = req.user!;
    const transferId = Number(id);

    const transfer = await prisma.transfer.findUnique({
      where: { id: transferId },
      include: { items: true },
    });

    if (!transfer) {
      return res.status(404).json({ success: false, message: '调拨单不存在' });
    }

    if (transfer.toStoreId !== user.storeId) {
      return res.status(403).json({ success: false, message: '权限不足' });
    }

    if (transfer.status !== 'pending') {
      return res.status(400).json({ success: false, message: '调拨单状态不正确' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const lockedTransfer = await tx.transfer.findUnique({
        where: { id: transferId },
        include: { items: true },
      });

      if (!lockedTransfer || lockedTransfer.status !== 'pending') {
        throw new Error('调拨单已被处理，请刷新后重试');
      }

      const insufficientItems: string[] = [];

      for (const item of lockedTransfer.items) {
        const fromStoreProduct = await tx.storeProduct.findUnique({
          where: {
            storeId_productId: {
              storeId: lockedTransfer.fromStoreId,
              productId: item.productId,
            },
          },
        });
        if (!fromStoreProduct || fromStoreProduct.stock < item.quantity) {
          insufficientItems.push(
            `${item.productName}（当前库存: ${fromStoreProduct?.stock || 0}，需调出: ${item.quantity}）`
          );
        }
      }

      if (insufficientItems.length > 0) {
        throw new Error(`调出门店库存不足：${insufficientItems.join('；')}，请联系调出门店补充库存后再确认`);
      }

      for (const item of lockedTransfer.items) {
        const updated = await tx.storeProduct.updateMany({
          where: {
            storeId: lockedTransfer.fromStoreId,
            productId: item.productId,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
            updatedAt: new Date(),
          },
        });

        if (updated.count === 0) {
          throw new Error(`商品 ${item.productName} 库存不足，可能其他调拨单已占用库存，请刷新后重试`);
        }

        const targetProduct = await tx.storeProduct.findUnique({
          where: {
            storeId_productId: {
              storeId: lockedTransfer.toStoreId,
              productId: item.productId,
            },
          },
        });

        if (targetProduct) {
          await tx.storeProduct.update({
            where: { id: targetProduct.id },
            data: {
              stock: { increment: item.quantity },
              updatedAt: new Date(),
            },
          });
        } else {
          await tx.storeProduct.create({
            data: {
              storeId: lockedTransfer.toStoreId,
              productId: item.productId,
              stock: item.quantity,
            },
          });
        }
      }

      const updatedTransfer = await tx.transfer.update({
        where: { id: transferId },
        data: {
          status: 'completed',
          confirmedAt: new Date(),
        },
        include: { items: true, fromStore: { select: { name: true } }, toStore: { select: { name: true } } },
      });

      return updatedTransfer;
    }, {
      maxWait: 5000,
      timeout: 10000,
    });

    res.json({ success: true, data: result });
  } catch (err: any) {
    console.error(err);
    if (err.message && (err.message.includes('库存') || err.message.includes('已被处理'))) {
      return res.status(400).json({ success: false, message: err.message });
    }
    res.status(500).json({ success: false, message: '确认调拨失败：' + (err.message || '未知错误') });
  }
});

router.put('/:id/reject', authenticateToken, requireRole('store_manager'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const user = req.user!;

    const transfer = await prisma.transfer.findUnique({
      where: { id: Number(id) },
    });

    if (!transfer) {
      return res.status(404).json({ success: false, message: '调拨单不存在' });
    }

    if (transfer.toStoreId !== user.storeId) {
      return res.status(403).json({ success: false, message: '权限不足' });
    }

    if (transfer.status !== 'pending') {
      return res.status(400).json({ success: false, message: '调拨单状态不正确' });
    }

    const updated = await prisma.transfer.update({
      where: { id: Number(id) },
      data: {
        status: 'rejected',
        confirmedAt: new Date(),
      },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '拒绝调拨失败' });
  }
});

export default router;
