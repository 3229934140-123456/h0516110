import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();

router.get('/', authenticateToken, requireRole('hq_admin', 'store_manager', 'cashier'), async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    const { storeId, search, category, page = 1, pageSize = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(pageSize);

    let targetStoreId = user.storeId;
    if (user.role === 'hq_admin' && storeId) {
      targetStoreId = Number(storeId);
    }

    if (!targetStoreId) {
      return res.status(400).json({ success: false, message: '缺少门店ID' });
    }

    const where: any = {
      storeId: targetStoreId,
      product: { status: 'active' },
    };

    if (search || category) {
      if (search) {
        where.product.OR = [
          { name: { contains: String(search) } },
          { barcode: { contains: String(search) } },
        ];
      }
      if (category) {
        where.product.category = String(category);
      }
    }

    const [storeProducts, total] = await Promise.all([
      prisma.storeProduct.findMany({
        where,
        include: { product: true },
        skip,
        take: Number(pageSize),
        orderBy: { id: 'asc' },
      }),
      prisma.storeProduct.count({ where }),
    ]);

    const categories = await prisma.product.findMany({
      select: { category: true },
      distinct: ['category'],
    });

    res.json({
      success: true,
      data: {
        list: storeProducts.map(sp => ({
          id: sp.id,
          storeId: sp.storeId,
          productId: sp.productId,
          stock: sp.stock,
          promotionPrice: sp.promotionPrice ? Number(sp.promotionPrice) : undefined,
          updatedAt: sp.updatedAt.toISOString(),
          product: {
            id: sp.product.id,
            barcode: sp.product.barcode,
            name: sp.product.name,
            category: sp.product.category,
            unit: sp.product.unit,
            basePrice: Number(sp.product.basePrice),
            image: sp.product.image,
          },
        })),
        total,
        page: Number(page),
        pageSize: Number(pageSize),
        categories: categories.map(c => c.category).filter(Boolean),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取门店商品列表失败' });
  }
});

router.put('/:id/promotion', authenticateToken, requireRole('store_manager'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { promotionPrice } = req.body;
    const user = req.user!;

    const storeProduct = await prisma.storeProduct.findUnique({
      where: { id: Number(id) },
    });

    if (!storeProduct) {
      return res.status(404).json({ success: false, message: '商品不存在' });
    }

    if (storeProduct.storeId !== user.storeId) {
      return res.status(403).json({ success: false, message: '权限不足' });
    }

    const promotionValue = promotionPrice === null || promotionPrice === undefined || promotionPrice === ''
      ? null
      : Number(promotionPrice);

    const updated = await prisma.storeProduct.update({
      where: { id: Number(id) },
      data: { promotionPrice: promotionValue, updatedAt: new Date() },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '设置促销价失败' });
  }
});

export default router;
