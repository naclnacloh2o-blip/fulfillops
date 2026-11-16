import { PrismaClient } from '../src/generated/prisma/client';

const prisma = new PrismaClient({} as any);

async function main() {
  console.log('Bắt đầu tạo dữ liệu mẫu cho Sản phẩm, Kho và Tồn kho...');

  // Xóa dữ liệu cũ 
  await prisma.inventory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();

  // Tạo dữ liệu Kho
  const warehouse1 = await prisma.warehouse.create({
    data: {
      warehouseCode: 'kho-hn-01',
      name: 'Kho Trung tâm Hà Nội',
      address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
      active: true,
    },
  });

  const warehouse2 = await prisma.warehouse.create({
    data: {
      warehouseCode: 'kho-hcm-01',
      name: 'Kho Phân phối TP.HCM',
      address: 'Quận 1, TP. Hồ Chí Minh',
      active: true,
    },
  });

  // Tạo dữ liệu Sản phẩm
  const product1 = await prisma.product.create({
    data: {
      productCode: 'sp-keyboard-k2',
      name: 'Bàn phím cơ Keychron K2',
      unit: 'cai',
      currentUnitPriceVnd: BigInt(1500000),
      unitWeightKg: '0.8',
      active: true,
    },
  });

  const product2 = await prisma.product.create({
    data: {
      productCode: 'sp-mouse-mx3',
      name: 'Chuột không dây Logitech MX Master 3',
      unit: 'cai',
      currentUnitPriceVnd: BigInt(2200000),
      unitWeightKg: '0.2',
      active: true,
    },
  });

  // Tạo dữ liệu Tồn kho (Minh họa quy tắc 0 và UNKNOWN)
  await prisma.inventory.createMany({
    data: [
      // Bàn phím ở Kho HN còn 50 cái
      { productId: product1.id, warehouseId: warehouse1.id, quantity: 50 },
      
      // Bàn phím ở Kho HCM đã bán hết (quantity = 0)
      { productId: product1.id, warehouseId: warehouse2.id, quantity: 0 },
      
      // Chuột ở Kho HN còn 20 cái
      { productId: product2.id, warehouseId: warehouse1.id, quantity: 20 },
      
      // Chú ý: Chuột (product2) không được khai báo tại Kho HCM (warehouse2) 
      // => Điều này sẽ tạo ra trạng thái UNKNOWN khi test
    ],
  });

  console.log('Đã tạo dữ liệu mẫu thành công!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });