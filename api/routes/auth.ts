import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { authenticateToken } from '../middleware/auth';
import { LoginRequest, LoginResponse } from '../../shared/types';

const router = Router();

router.post('/login', async (req: Request<{}, {}, LoginRequest>, res: Response) => {
  try {
    const { username, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { username },
      include: { store: true },
    });

    if (!user) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ success: false, message: '账号已被禁用' });
    }

    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: user.role,
        storeId: user.storeId,
        name: user.name,
      },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '24h' }
    );

    const response: LoginResponse = {
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role as any,
        storeId: user.storeId || undefined,
        name: user.name,
        phone: user.phone || undefined,
        status: user.status as any,
        createdAt: user.createdAt.toISOString(),
        store: user.store ? {
          id: user.store.id,
          name: user.store.name,
          address: user.store.address || undefined,
          area: user.store.area || undefined,
          manager: user.store.manager || undefined,
          phone: user.store.phone || undefined,
          status: user.store.status as any,
          createdAt: user.store.createdAt.toISOString(),
        } : undefined,
      },
    };

    res.json({ success: true, data: response });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '登录失败' });
  }
});

router.get('/me', authenticateToken, async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { store: true },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: '用户不存在' });
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        role: user.role,
        storeId: user.storeId || undefined,
        name: user.name,
        phone: user.phone || undefined,
        status: user.status,
        createdAt: user.createdAt.toISOString(),
        store: user.store ? {
          id: user.store.id,
          name: user.store.name,
          address: user.store.address || undefined,
          area: user.store.area || undefined,
          manager: user.store.manager || undefined,
          phone: user.store.phone || undefined,
          status: user.store.status,
          createdAt: user.store.createdAt.toISOString(),
        } : undefined,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取用户信息失败' });
  }
});

export default router;
