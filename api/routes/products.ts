import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, requireRole } from '../middleware/auth';

const router = Router();

router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { search, category, page = 1, pageSize = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(pageSize);

    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: String(search) } },
        { barcode: { contains: String(search) } },
      ];
    }
    if (category) {
      where.category = String(category);
    }
    where.status = 'active';

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: Number(pageSize),
        orderBy: { id: 'asc' },
      }),
      prisma.product.count({ where }),
    ]);

    const categories = await prisma.product.findMany({
      select: { category: true },
      distinct: ['category'],
    });

    res.json({
      success: true,
      data: {
        list: products.map(p => ({
          id: p.id,
          barcode: p.barcode,
          name: p.name,
          category: p.category,
          unit: p.unit,
          basePrice: Number(p.basePrice),
          image: p.image,
          description: p.description,
          createdAt: p.createdAt.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
        })),
        total,
        page: Number(page),
        pageSize: Number(pageSize),
        categories: categories.map(c => c.category).filter(Boolean),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取商品列表失败' });
  }
});

router.get('/barcode/:barcode', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { barcode } = req.params;
    const user = req.user!;

    const product = await prisma.product.findUnique({
      where: { barcode },
    });

    if (!product) {
      return res.status(404).json({ success: false, message: '商品不存在' });
    }

    let storeProduct = null;
    if (user.storeId) {
      storeProduct = await prisma.storeProduct.findUnique({
        where: {
          storeId_productId: {
            storeId: user.storeId,
            productId: product.id,
          },
        },
      });
    }

    res.json({
      success: true,
      data: {
        product: {
          id: product.id,
          barcode: product.barcode,
          name: product.name,
          category: product.category,
          unit: product.unit,
          basePrice: Number(product.basePrice),
          image: product.image,
          description: product.description,
        },
        stock: storeProduct?.stock || 0,
        promotionPrice: storeProduct?.promotionPrice ? Number(storeProduct.promotionPrice) : undefined,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '获取商品信息失败' });
  }
});

router.post('/', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { barcode, name, category, unit, basePrice, image, description } = req.body;

    const existing = await prisma.product.findUnique({ where: { barcode } });
    if (existing) {
      return res.status(400).json({ success: false, message: '条码已存在' });
    }

    const product = await prisma.product.create({
      data: { barcode, name, category, unit, basePrice, image, description },
    });

    const stores = await prisma.store.findMany();
    for (const store of stores) {
      await prisma.storeProduct.create({
        data: {
          storeId: store.id,
          productId: product.id,
          stock: 0,
        },
      });
    }

    res.json({ success: true, data: product });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '创建商品失败' });
  }
});

router.put('/:id', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { barcode, name, category, unit, basePrice, image, description } = req.body;

    if (barcode !== undefined && barcode !== null) {
      const existing = await prisma.product.findFirst({
        where: {
          barcode: String(barcode),
          id: { not: Number(id) },
        },
      });
      if (existing) {
        return res.status(400).json({ success: false, message: '新条码已被其他商品使用' });
      }
    }

    const product = await prisma.product.update({
      where: { id: Number(id) },
      data: { barcode, name, category, unit, basePrice, image, description, updatedAt: new Date() },
    });

    res.json({ success: true, data: product });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '更新商品失败' });
  }
});

router.delete('/:id', authenticateToken, requireRole('hq_admin'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const productId = Number(id);

    const orderItemCount = await prisma.orderItem.count({
      where: { productId },
    });

    const transferItemCount = await prisma.transferItem.count({
      where: { productId },
    });

    if (orderItemCount > 0 || transferItemCount > 0) {
      await prisma.storeProduct.updateMany({
        where: { productId },
        data: { stock: 0, updatedAt: new Date() },
      });

      await prisma.product.update({
        where: { id: productId },
        data: { status: 'inactive', updatedAt: new Date() },
      });

      return res.json({
        success: true,
        message: '该商品已有销售/调拨记录，已标记为停用（历史数据不受影响）',
        softDelete: true,
      });
    }

    await prisma.storeProduct.deleteMany({ where: { productId } });
    await prisma.product.delete({ where: { id: productId } });

    res.json({ success: true, message: '删除成功', softDelete: false });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: '删除商品失败' });
  }
});

export default router;
