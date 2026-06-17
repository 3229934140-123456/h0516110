import prisma from '../lib/prisma';
import bcrypt from 'bcryptjs';

const hashPassword = (password: string) => bcrypt.hashSync(password, 10);

async function main() {
  console.log('开始初始化数据库...');

  const adminPassword = hashPassword('admin123');
  const managerPassword = hashPassword('123456');
  const cashierPassword = hashPassword('123456');

  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      passwordHash: adminPassword,
      role: 'hq_admin',
      name: '系统管理员',
      phone: '13800000000',
      status: 'active',
    },
  });

  const stores = [
    { name: '中心店', address: '北京市朝阳区建国路88号', area: '华北区', manager: '张三', phone: '13800000001' },
    { name: '朝阳店', address: '北京市朝阳区朝阳路100号', area: '华北区', manager: '李四', phone: '13800000002' },
    { name: '海淀店', address: '北京市海淀区中关村大街1号', area: '华北区', manager: '王五', phone: '13800000003' },
  ];

  for (const storeData of stores) {
    const store = await prisma.store.upsert({
      where: { id: stores.indexOf(storeData) + 1 },
      update: storeData,
      create: storeData,
    });

    if (stores.indexOf(storeData) === 0) {
      await prisma.user.upsert({
        where: { username: 'manager1' },
        update: {},
        create: {
          username: 'manager1',
          passwordHash: managerPassword,
          role: 'store_manager',
          storeId: store.id,
          name: '张店长',
          phone: '13800000001',
          status: 'active',
        },
      });

      await prisma.user.upsert({
        where: { username: 'cashier1' },
        update: {},
        create: {
          username: 'cashier1',
          passwordHash: cashierPassword,
          role: 'cashier',
          storeId: store.id,
          name: '李收银',
          phone: '13800000004',
          status: 'active',
        },
      });
    }
  }

  const products = [
    { barcode: '6901028300056', name: '农夫山泉550ml', category: '饮料', unit: '瓶', basePrice: 2.00, description: '天然饮用水' },
    { barcode: '6901028300063', name: '可口可乐330ml', category: '饮料', unit: '罐', basePrice: 3.50, description: '碳酸饮料' },
    { barcode: '6901028300070', name: '康师傅红烧牛肉面', category: '食品', unit: '桶', basePrice: 5.00, description: '方便面' },
    { barcode: '6901028300087', name: '乐事薯片原味', category: '食品', unit: '袋', basePrice: 8.50, description: '膨化食品' },
    { barcode: '6901028300094', name: '清风抽纸3层', category: '日用品', unit: '包', basePrice: 6.00, description: '卫生纸品' },
    { barcode: '6901028300100', name: '高露洁牙膏', category: '日用品', unit: '支', basePrice: 12.00, description: '口腔护理' },
    { barcode: '6901028300117', name: '双汇火腿肠', category: '食品', unit: '根', basePrice: 3.00, description: '肉制品' },
    { barcode: '6901028300124', name: '统一冰红茶', category: '饮料', unit: '瓶', basePrice: 4.00, description: '茶饮料' },
    { barcode: '6901028300131', name: '奥利奥饼干', category: '食品', unit: '盒', basePrice: 15.00, description: '夹心饼干' },
    { barcode: '6901028300148', name: '维达卷纸', category: '日用品', unit: '提', basePrice: 25.00, description: '卫生纸品' },
  ];

  for (const productData of products) {
    await prisma.product.upsert({
      where: { barcode: productData.barcode },
      update: productData,
      create: productData,
    });
  }

  const allStores = await prisma.store.findMany();
  const allProducts = await prisma.product.findMany();

  const stockData = [
    [100, 80, 50, 60, 40, 30, 70, 90, 25, 20],
    [80, 60, 40, 50, 30, 25, 55, 70, 20, 15],
    [120, 90, 60, 70, 45, 35, 80, 100, 30, 25],
  ];

  for (let i = 0; i < allStores.length; i++) {
    for (let j = 0; j < allProducts.length; j++) {
      await prisma.storeProduct.upsert({
        where: {
          storeId_productId: {
            storeId: allStores[i].id,
            productId: allProducts[j].id,
          },
        },
        update: {
          stock: stockData[i]?.[j] || 50,
        },
        create: {
          storeId: allStores[i].id,
          productId: allProducts[j].id,
          stock: stockData[i]?.[j] || 50,
        },
      });
    }
  }

  console.log('数据库初始化完成！');
  console.log('');
  console.log('测试账号：');
  console.log('  总部管理员: admin / admin123');
  console.log('  门店店长: manager1 / 123456');
  console.log('  收银员: cashier1 / 123456');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
