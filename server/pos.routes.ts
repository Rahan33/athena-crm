import { Router } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

// Unified POS Shift Drawer State
const activeShift = {
  id: 'SHIFT-001',
  registerName: 'Main Counter Register #1',
  cashierName: 'Store Cashier',
  openedAt: new Date().toISOString(),
  openingCash: 5000,
  cashSales: 0,
  upiSales: 0,
  cardSales: 0,
  cashExpenses: 0,
  totalRevenue: 0,
  expectedDrawerCash: 5000,
  actualDrawerCash: 0,
  cashVariance: 0,
  status: 'Open' as 'Open' | 'Closed',
  closedAt: null as string | null
};

// Fetch all available products for POS (using unified Product table)
router.get('/products', async (req, res) => {
  try {
    let products = await prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
    if (products.length === 0) {
      const seedProducts = [
        { name: 'Wireless Noise-Cancelling Headphones', price: 299.99, stock: 45, category: 'Electronics', sku: 'HW-101', barcode: '101', reorderLevel: 10 },
        { name: 'Ergonomic Office Chair', price: 199.50, stock: 12, category: 'Furniture', sku: 'FC-202', barcode: '202', reorderLevel: 5 }
      ];
      await prisma.product.createMany({ data: seedProducts });
      products = await prisma.product.findMany({ orderBy: { createdAt: 'desc' } });
    }
    res.json({ success: true, products });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/products', async (req, res) => {
  try {
    const { name, sku, barcode, price, stock, category, reorderLevel } = req.body;
    const product = await prisma.product.create({
      data: {
        name,
        sku: sku || `SKU-${Date.now().toString().slice(-5)}`,
        barcode: barcode || `BC-${Date.now().toString().slice(-5)}`,
        price: Number(price) || 0,
        stock: Number(stock) || 0,
        category: category || 'General',
        reorderLevel: Number(reorderLevel) || 10
      }
    });
    res.json({ success: true, product });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const { name, sku, barcode, price, stock, category, reorderLevel } = req.body;
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(sku !== undefined ? { sku } : {}),
        ...(barcode !== undefined ? { barcode } : {}),
        ...(price !== undefined ? { price: Number(price) } : {}),
        ...(stock !== undefined ? { stock: Number(stock) } : {}),
        ...(category !== undefined ? { category } : {}),
        ...(reorderLevel !== undefined ? { reorderLevel: Number(reorderLevel) } : {})
      }
    });
    res.json({ success: true, product });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    await prisma.product.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Unified Shift Status & Closing
router.get('/shift', (req, res) => {
  res.json(activeShift);
});

router.post('/close-shift', (req, res) => {
  const { actualDrawerCash = 0 } = req.body;
  activeShift.actualDrawerCash = Number(actualDrawerCash);
  activeShift.cashVariance = Number(actualDrawerCash) - activeShift.expectedDrawerCash;
  activeShift.status = 'Closed';
  activeShift.closedAt = new Date().toISOString();
  res.json({
    success: true,
    message: `Shift closed! Variance: ₹${activeShift.cashVariance}`,
    shift: activeShift
  });
});

// Unified POS Checkout (Updates Prisma Orders, Unified Product Stock & Register Shift)
router.post('/checkout', async (req, res) => {
  const { items = [], paymentType, tenderMethod, subtotal, tax, total, amountPaid, cashierId } = req.body;
  const method = paymentType || tenderMethod || 'Cash';
  const finalTotal = Number(total ?? amountPaid ?? 0);

  try {
    const receiptId = 'REC-' + Math.floor(100000 + Math.random() * 900000);

    // Record in DB when items reference real Product IDs
    const validProductItems = items.filter((item: any) => item.id && typeof item.id === 'string' && !item.id.startsWith('GITEM-'));
    if (validProductItems.length > 0) {
      await prisma.$transaction(async (tx) => {
        await tx.posOrder.create({
          data: {
            receiptId,
            cashierId: cashierId || 'SYSTEM',
            subtotal: Number(subtotal) || finalTotal,
            tax: Number(tax) || 0,
            total: finalTotal,
            paymentType: method,
            items: {
              create: validProductItems.map((item: any) => ({
                productId: item.id,
                quantity: Number(item.cartQty || item.qty || 1),
                priceAtSale: Number(item.price || 0)
              }))
            }
          }
        });

        for (const item of validProductItems) {
          const qty = Number(item.cartQty || item.qty || 1);
          await tx.product.update({
            where: { id: item.id },
            data: { stock: { decrement: qty } }
          });
        }
      });
    }

    if (method.toLowerCase() === 'cash') activeShift.cashSales += finalTotal;
    else if (method.toLowerCase() === 'upi') activeShift.upiSales += finalTotal;
    else activeShift.cardSales += finalTotal;

    activeShift.totalRevenue += finalTotal;
    activeShift.expectedDrawerCash = activeShift.openingCash + activeShift.cashSales - activeShift.cashExpenses;

    res.json({ success: true, receiptId, receiptNo: receiptId, tenderMethod: method, amountPaid: finalTotal, shift: activeShift });
  } catch (err: any) {
    console.error('POS Checkout Error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
