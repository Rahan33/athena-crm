import express, { Request, Response } from 'express';
import { prisma } from './db';
import { AuthenticatedUser } from './security.middleware';

const router = express.Router();

// GET /api/portal/me - Scoped strictly to logged-in Customer/External user's own tickets, invoices, and documents
router.get('/me', async (req: Request & { user?: AuthenticatedUser }, res: Response) => {
  try {
    const user = req.user!;
    const customerId = user.customerId || null;
    const email = user.email || '';

    const [customer, tickets, salesDocuments, documents] = await Promise.all([
      customerId
        ? prisma.customer.findUnique({ where: { id: customerId } }).catch(() => null)
        : email
        ? prisma.customer.findFirst({ where: { email } }).catch(() => null)
        : Promise.resolve(null),
      prisma.supportTicket.findMany({
        where: {
          OR: [
            ...(customerId ? [{ customerId }] : []),
            ...(email ? [{ customerEmail: email }] : []),
            { userId: user.id }
          ]
        },
        orderBy: { createdAt: 'desc' }
      }),
      customerId
        ? prisma.salesDocument.findMany({
            where: { customerId },
            include: { payments: true },
            orderBy: { createdAt: 'desc' }
          })
        : Promise.resolve([]),
      prisma.hrDocument.findMany({
        where: {
          OR: [
            { employeeId: user.id },
            ...(customerId ? [{ employeeId: customerId }] : [])
          ]
        },
        orderBy: { createdAt: 'desc' }
      })
    ]);

    res.json({
      customer,
      tickets,
      invoices: salesDocuments,
      documents
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load customer portal data' });
  }
});

// POST /api/portal/tickets - Customer creates their own support ticket
router.post('/tickets', async (req: Request & { user?: AuthenticatedUser }, res: Response) => {
  try {
    const user = req.user!;
    const { subject, description, priority = 'Medium', category = 'Client Support' } = req.body;
    if (!subject) return res.status(400).json({ error: 'subject is required' });

    const count = await prisma.supportTicket.count();
    const ticket = await prisma.supportTicket.create({
      data: {
        ticketNumber: `TCK-${1001 + count}`,
        customerId: user.customerId || null,
        customerName: user.name,
        customerEmail: user.email,
        userId: user.id,
        subject,
        description: description || '',
        priority,
        category,
        status: 'Open'
      }
    });
    res.status(201).json(ticket);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create portal support ticket' });
  }
});

export default router;
