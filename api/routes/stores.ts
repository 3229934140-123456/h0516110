import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();

router.get('/', authenticateToken, requireRole('hq_admin', 'store_manager', 'cashier'), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const onlyOpen = user.role !== 'hq_admin';

    const where: any = onlyOpen ? { status: 'open' } : {};

    const stores = await prisma.store.findMany({
      where,
      include: user.role === 'hq_admin' ? {
        _count: {
          select: { users: true, orders: true },
        },
      } : undefined,
      orderBy: { id: 'asc' },
    });

    res.json({
      success: true,
      data: stores.map((store: any) => ({
        id: store.id,
        name: store.name,
        address: store.address,
        area: store.area,
        manager: store.manager,
        phone: store.phone,
        status: store.status,
        createdAt: store.createdAt.toISOString(),
        ...(user.role === 'hq_admin' ? {
          userCount: store._count?.users,
          orderCount: store._count?.orders,
        } : {}),
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取门店列表失败' });
  }
});

router.post('/', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { name, address, area, manager, phone } = req.body;

    const store = await prisma.store.create({
      data: { name, address, area, manager, phone },
    });

    res.json({ success: true, data: store });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '创建门店失败' });
  }
});

router.put('/:id', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, address, area, manager, phone, status } = req.body;

    const store = await prisma.store.update({
      where: { id: Number(id) },
      data: { name, address, area, manager, phone, status },
    });

    res.json({ success: true, data: store });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '更新门店失败' });
  }
});

router.delete('/:id', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.store.delete({ where: { id: Number(id) } });

    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '删除门店失败' });
  }
});

router.get('/:id/users', authenticateToken, requireRole('hq_admin', 'store_manager'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const storeId = Number(id);

    if (req.user!.role === 'store_manager' && req.user!.storeId !== storeId) {
      return res.status(403).json({ success: false, message: '权限不足' });
    }

    const users = await prisma.user.findMany({
      where: { storeId },
      orderBy: { id: 'asc' },
    });

    res.json({
      success: true,
      data: users.map(user => ({
        id: user.id,
        username: user.username,
        role: user.role,
        name: user.name,
        phone: user.phone,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取门店用户失败' });
  }
});

export default router;
