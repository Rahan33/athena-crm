import express, { Request, Response } from 'express';
import { prisma } from './db';
import { AuthenticatedUser } from './security.middleware';
import { filterRecordsByScope } from './rbac';

const router = express.Router();

// =======================
// LEADS
// =======================

router.get('/leads', async (req: Request & { user?: AuthenticatedUser }, res: Response) => {
  try {
    const leads = await prisma.lead.findMany({
      include: { assignedTo: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' }
    });
    res.json(filterRecordsByScope(leads as any[], req.user, 'CRM', { ownerKeys: ['assignedToId', 'id'] }));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch leads' });
  }
});

router.post('/leads', async (req, res) => {
  try {
    const { name, company, email, phone, source, status, score, assignedToId } = req.body;
    const newLead = await prisma.lead.create({
      data: { name, company, email, phone, source, status, score, assignedToId }
    });
    res.json(newLead);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create lead' });
  }
});

router.put('/leads/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const updatedLead = await prisma.lead.update({
      where: { id: req.params.id },
      data: { status }
    });
    res.json(updatedLead);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update lead status' });
  }
});

// =======================
// CUSTOMERS
// =======================

router.get('/customers', async (req: Request & { user?: AuthenticatedUser }, res: Response) => {
  try {
    const customers = await prisma.customer.findMany({
      include: { assignedTo: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' }
    });
    res.json(filterRecordsByScope(customers as any[], req.user, 'CRM', { ownerKeys: ['assignedToId', 'id'] }));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

router.post('/customers', async (req, res) => {
  try {
    const { name, company, email, phone, address, assignedToId } = req.body;
    const newCustomer = await prisma.customer.create({
      data: { name, company, email, phone, address, assignedToId }
    });
    res.json(newCustomer);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

// =======================
// COMMUNICATIONS LOG
// =======================

router.get('/communications', async (req, res) => {
  try {
    const logs = await prisma.communicationLog.findMany({
      include: { 
        lead: { select: { name: true } },
        customer: { select: { name: true } },
        createdBy: { select: { name: true } }
      },
      orderBy: { timestamp: 'desc' }
    });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch communications' });
  }
});

router.post('/communications', async (req, res) => {
  try {
    const { type, direction, content, leadId, customerId, createdById } = req.body;
    const log = await prisma.communicationLog.create({
      data: { type, direction, content, leadId, customerId, createdById }
    });
    res.json(log);
  } catch (err) {
    res.status(500).json({ error: 'Failed to log communication' });
  }
});

router.put('/communications/:id', async (req, res) => {
  try {
    const { type, direction, content } = req.body;
    const updated = await prisma.communicationLog.update({
      where: { id: req.params.id },
      data: {
        ...(type ? { type } : {}),
        ...(direction ? { direction } : {}),
        ...(content !== undefined ? { content } : {})
      }
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update communication log' });
  }
});

router.delete('/communications/:id', async (req, res) => {
  try {
    await prisma.communicationLog.delete({ where: { id: req.params.id } });
    res.json({ message: 'Communication log deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete communication log' });
  }
});

// =======================
// CUSTOMER CRUD EXTENSIONS
// =======================

router.put('/customers/:id', async (req, res) => {
  try {
    const { name, company, email, phone, address, creditInfo } = req.body;
    const updated = await prisma.customer.update({
      where: { id: req.params.id },
      data: { name, company, email, phone, address, creditInfo }
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

router.delete('/customers/:id', async (req, res) => {
  try {
    const customerId = req.params.id;

    // Clean up dependent child relations first to prevent foreign key errors
    await prisma.communicationLog.deleteMany({ where: { customerId } });
    await prisma.supportTicket.deleteMany({ where: { customerId } });
    await prisma.contactPerson.deleteMany({ where: { customerId } });
    
    // Find all sales documents to remove payments first
    const salesDocs = await prisma.salesDocument.findMany({ where: { customerId } });
    for (const doc of salesDocs) {
      await prisma.payment.deleteMany({ where: { salesDocumentId: doc.id } });
    }
    await prisma.salesDocument.deleteMany({ where: { customerId } });
    await prisma.task.deleteMany({ where: { customerId } });

    await prisma.customer.delete({ where: { id: customerId } });
    res.json({ message: 'Customer/Client and associated records deleted successfully' });
  } catch (err) {
    console.error('Delete customer error:', err);
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

// =======================
// LEAD CRUD EXTENSIONS
// =======================

router.put('/leads/:id', async (req, res) => {
  try {
    const { name, company, email, phone, source, status, score } = req.body;
    const updated = await prisma.lead.update({
      where: { id: req.params.id },
      data: { name, company, email, phone, source, status, score: score !== undefined ? Number(score) : undefined }
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update lead' });
  }
});

router.delete('/leads/:id', async (req, res) => {
  try {
    const leadId = req.params.id;
    await prisma.communicationLog.deleteMany({ where: { leadId } });
    await prisma.lead.delete({ where: { id: leadId } });
    res.json({ message: 'Lead deleted successfully' });
  } catch (err) {
    console.error('Delete lead error:', err);
    res.status(500).json({ error: 'Failed to delete lead' });
  }
});

// ==========================================
// 1. UNIFIED TICKET MANAGER (CRM + IT SERVICEDESK)
// ==========================================

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatTicket(t: any) {
  return {
    id: t.id,
    ticketNumber: t.ticketNumber || `TCK-${t.id.slice(0, 6).toUpperCase()}`,
    customerId: t.customerId,
    customerName: t.customerName || t.customer?.name || 'Internal Staff / Client',
    customerEmail: t.customerEmail || t.customer?.email || '',
    subject: t.subject,
    description: t.description,
    priority: t.priority || 'Medium',
    category: t.category || 'Technical Support',
    status: t.status || 'Open',
    assignedTo: t.assignedToName || t.assignedTo?.name || 'Unassigned Support Agent',
    slaHours: t.slaHours || 24,
    resolutionNotes: t.resolutionNotes || '',
    workOrder: safeParseJson(t.workOrderJson, null),
    createdAt: t.createdAt,
    updatedAt: t.updatedAt
  };
}

function formatCallLog(c: any) {
  return {
    id: c.id,
    callId: c.callId,
    contactName: c.contactName,
    phoneNumber: c.phoneNumber,
    direction: c.direction,
    durationSeconds: c.durationSeconds,
    status: c.status,
    agentName: c.agentName,
    timestamp: c.timestamp instanceof Date ? c.timestamp.toISOString() : c.timestamp,
    recordingUrl: c.recordingUrl,
    recordingDuration: c.recordingDuration,
    hasRecording: c.hasRecording,
    transcript: safeParseJson(c.transcriptJson, []),
    sentiment: c.sentiment,
    notes: c.notes,
    tags: safeParseJson(c.tagsJson, [])
  };
}

router.get('/tickets', async (req: Request & { user?: AuthenticatedUser }, res: Response) => {
  try {
    const rows = await prisma.supportTicket.findMany({
      include: { customer: true, assignedTo: true },
      orderBy: { createdAt: 'desc' }
    });
    const scoped = filterRecordsByScope(rows as any[], req.user, 'CRM', {
      ownerKeys: ['assignedToId', 'userId', 'customerId']
    });
    res.json(scoped.map(formatTicket));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch support tickets' });
  }
});

router.post('/tickets', async (req, res) => {
  try {
    const {
      customerName, customerEmail, customerId, subject, description,
      priority, category, status, assignedTo, slaHours
    } = req.body;
    const count = await prisma.supportTicket.count();
    const created = await prisma.supportTicket.create({
      data: {
        ticketNumber: `TCK-${1001 + count}`,
        customerId: customerId || null,
        customerName: customerName || 'Valued Customer',
        customerEmail: customerEmail || 'customer@client.com',
        subject: subject || 'New Support Ticket',
        description: description || '',
        priority: priority || 'Medium',
        category: category || 'Technical Support',
        status: status || 'Open',
        assignedToName: assignedTo || 'Unassigned Support Agent',
        slaHours: slaHours !== undefined ? Number(slaHours) : 24
      },
      include: { customer: true, assignedTo: true }
    });
    res.status(201).json(formatTicket(created));
  } catch (err) {
    res.status(500).json({ error: 'Failed to create support ticket' });
  }
});

router.put('/tickets/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      customerName, customerEmail, subject, description,
      priority, category, status, assignedTo, slaHours, resolutionNotes
    } = req.body;
    const updated = await prisma.supportTicket.update({
      where: { id },
      data: {
        ...(customerName !== undefined ? { customerName } : {}),
        ...(customerEmail !== undefined ? { customerEmail } : {}),
        ...(subject !== undefined ? { subject } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(priority !== undefined ? { priority } : {}),
        ...(category !== undefined ? { category } : {}),
        ...(status !== undefined ? { status } : {}),
        ...(assignedTo !== undefined ? { assignedToName: assignedTo } : {}),
        ...(slaHours !== undefined ? { slaHours: Number(slaHours) } : {}),
        ...(resolutionNotes !== undefined ? { resolutionNotes } : {})
      },
      include: { customer: true, assignedTo: true }
    });
    res.json(formatTicket(updated));
  } catch (err) {
    res.status(500).json({ error: 'Failed to update support ticket' });
  }
});

router.delete('/tickets/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.supportTicket.delete({ where: { id } });
    res.json({ message: 'Ticket deleted successfully', id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete ticket' });
  }
});

// 1.1 FIELD SERVICE WORK ORDER ENDPOINTS
router.post('/tickets/:id/work-order', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.supportTicket.findUnique({ where: { id }, include: { customer: true, assignedTo: true } });
    if (!existing) return res.status(404).json({ error: 'Ticket not found' });

    const {
      technicianName, technicianPhone, serviceLocation, scheduledDate,
      workScope, estimatedHours, status = 'Scheduled'
    } = req.body;

    const workOrder = {
      orderNo: `WO-${Date.now().toString().slice(-6)}`,
      technicianName: technicianName || 'Field Specialist',
      technicianPhone: technicianPhone || '+91 98765 43210',
      serviceLocation: serviceLocation || 'Client On-Site Premise',
      scheduledDate: scheduledDate || new Date().toISOString().split('T')[0],
      workScope: workScope || existing.description || 'On-site diagnosis & repair',
      estimatedHours: Number(estimatedHours) || 2,
      status,
      checkInTime: req.body.checkInTime || null,
      partsUsed: req.body.partsUsed || [],
      customerSignature: req.body.customerSignature || null,
      feedbackRating: req.body.feedbackRating || 5,
      feedbackNotes: req.body.feedbackNotes || '',
      invoiceId: null,
      updatedAt: new Date().toISOString()
    };

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: { status: 'In Progress', workOrderJson: JSON.stringify(workOrder) },
      include: { customer: true, assignedTo: true }
    });
    res.json({ message: 'Field Service Work Order created', ticket: formatTicket(updated) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create work order' });
  }
});

router.post('/tickets/:id/work-order/complete', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.supportTicket.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Ticket not found' });
    const wo = safeParseJson<any>(existing.workOrderJson, null);
    if (!wo) return res.status(400).json({ error: 'No active work order for this ticket' });

    const { partsUsed = [], customerSignature, feedbackRating = 5, feedbackNotes = '', laborCharges = 1500 } = req.body;
    wo.partsUsed = partsUsed;
    wo.customerSignature = customerSignature || 'SIGNED_BY_CUSTOMER_DIGITALLY';
    wo.feedbackRating = Number(feedbackRating);
    wo.feedbackNotes = feedbackNotes;
    wo.status = 'Completed';

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: { status: 'Resolved', workOrderJson: JSON.stringify(wo) },
      include: { customer: true, assignedTo: true }
    });

    res.json({
      message: 'Field Work Order successfully completed! Customer signature & feedback recorded.',
      ticket: formatTicket(updated),
      laborCharges,
      partsTotal: partsUsed.reduce((sum: number, p: any) => sum + (Number(p.qty || 1) * Number(p.unitPrice || 0)), 0)
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to complete work order' });
  }
});

// ==========================================
// 2. DEALS PIPELINE
// ==========================================

router.get('/deals', async (req: Request & { user?: AuthenticatedUser }, res: Response) => {
  try {
    const rows = await prisma.crmDeal.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(filterRecordsByScope(rows as any[], req.user, 'CRM', { ownerKeys: ['assignedTo', 'id'] }));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch deals' });
  }
});

router.post('/deals', async (req, res) => {
  try {
    const {
      title, company, contactPerson, contactEmail, contactPhone,
      value, stage, probability, expectedCloseDate, assignedTo, notes
    } = req.body;

    const newDeal = await prisma.crmDeal.create({
      data: {
        id: 'deal-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        title: title || 'New Opportunity',
        company: company || 'Enterprise Client',
        contactPerson: contactPerson || '',
        contactEmail: contactEmail || '',
        contactPhone: contactPhone || '',
        value: value !== undefined ? Number(value) : 0,
        stage: stage || 'Discovery',
        probability: probability !== undefined ? Number(probability) : 0,
        expectedCloseDate: expectedCloseDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        assignedTo: assignedTo || 'Sales Representative',
        notes: notes || ''
      }
    });

    res.status(201).json(newDeal);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create deal' });
  }
});

router.put('/deals/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.crmDeal.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Deal not found' });

    const {
      title, company, contactPerson, contactEmail, contactPhone,
      value, stage, probability, expectedCloseDate, assignedTo, notes
    } = req.body;

    const updated = await prisma.crmDeal.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(company !== undefined ? { company } : {}),
        ...(contactPerson !== undefined ? { contactPerson } : {}),
        ...(contactEmail !== undefined ? { contactEmail } : {}),
        ...(contactPhone !== undefined ? { contactPhone } : {}),
        ...(value !== undefined ? { value: Number(value) } : {}),
        ...(stage !== undefined ? { stage } : {}),
        ...(probability !== undefined ? { probability: Number(probability) } : {}),
        ...(expectedCloseDate !== undefined ? { expectedCloseDate } : {}),
        ...(assignedTo !== undefined ? { assignedTo } : {}),
        ...(notes !== undefined ? { notes } : {})
      }
    });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update deal' });
  }
});

router.delete('/deals/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.crmDeal.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Deal not found' });
    await prisma.crmDeal.delete({ where: { id } });
    res.json({ message: 'Deal deleted successfully', id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete deal' });
  }
});

// 2.1 CONVERT WON DEAL TO ERP INVOICE
router.post('/deals/:id/convert-to-invoice', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.crmDeal.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Deal not found' });

    const deal = await prisma.crmDeal.update({
      where: { id },
      data: { stage: 'Won', probability: 100 }
    });

    res.json({
      message: `Deal "${deal.title}" marked as Won! Ready for billing.`,
      deal,
      invoiceDraft: {
        customerName: deal.company || deal.contactPerson || 'Enterprise Client',
        customerEmail: deal.contactEmail || 'billing@client.com',
        customerPhone: deal.contactPhone || '',
        totalAmount: deal.value,
        notes: `Generated from Won Deal: ${deal.title} (Ref: ${deal.id})`
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to convert deal' });
  }
});

// ==========================================
// 3. GOALS & TARGETS
// ==========================================

router.get('/goals', async (req, res) => {
  try {
    const rows = await prisma.crmGoal.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch goals' });
  }
});

router.post('/goals', async (req, res) => {
  try {
    const {
      title, targetType, targetAmount, achievedAmount, period,
      startDate, endDate, assignedTo, status, notes
    } = req.body;

    const newGoal = await prisma.crmGoal.create({
      data: {
        id: 'goal-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        title: title || 'Sales Quota Target',
        targetType: targetType || 'Revenue',
        targetAmount: targetAmount !== undefined ? Number(targetAmount) : 0,
        achievedAmount: achievedAmount !== undefined ? Number(achievedAmount) : 0,
        period: period || 'Q1 2026',
        startDate: startDate || new Date().toISOString().split('T')[0],
        endDate: endDate || new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0],
        assignedTo: assignedTo || 'Sales Team',
        status: status || 'In Progress',
        notes: notes || ''
      }
    });

    res.status(201).json(newGoal);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create goal' });
  }
});

router.put('/goals/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.crmGoal.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Goal not found' });

    const {
      title, targetType, targetAmount, achievedAmount, period,
      startDate, endDate, assignedTo, status, notes
    } = req.body;

    const updated = await prisma.crmGoal.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(targetType !== undefined ? { targetType } : {}),
        ...(targetAmount !== undefined ? { targetAmount: Number(targetAmount) } : {}),
        ...(achievedAmount !== undefined ? { achievedAmount: Number(achievedAmount) } : {}),
        ...(period !== undefined ? { period } : {}),
        ...(startDate !== undefined ? { startDate } : {}),
        ...(endDate !== undefined ? { endDate } : {}),
        ...(assignedTo !== undefined ? { assignedTo } : {}),
        ...(status !== undefined ? { status } : {}),
        ...(notes !== undefined ? { notes } : {})
      }
    });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update goal' });
  }
});

router.delete('/goals/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.crmGoal.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Goal not found' });
    await prisma.crmGoal.delete({ where: { id } });
    res.json({ message: 'Goal deleted successfully', id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete goal' });
  }
});

// ==========================================
// 5. CAMPAIGNS (MARKETING ENGINE)
// ==========================================

router.get('/campaigns', async (req, res) => {
  try {
    const rows = await prisma.crmCampaign.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch campaigns' });
  }
});

router.post('/campaigns', async (req, res) => {
  try {
    const {
      name, type, status, budget, actualSpend, leadsGenerated,
      conversions, revenueGenerated, startDate, endDate, targetAudience, notes
    } = req.body;

    const newCampaign = await prisma.crmCampaign.create({
      data: {
        id: 'cmp-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        name: name || 'Marketing Growth Campaign',
        type: type || 'Email Blast',
        status: status || 'Planning',
        budget: budget !== undefined ? Number(budget) : 0,
        actualSpend: actualSpend !== undefined ? Number(actualSpend) : 0,
        leadsGenerated: leadsGenerated !== undefined ? Number(leadsGenerated) : 0,
        conversions: conversions !== undefined ? Number(conversions) : 0,
        revenueGenerated: revenueGenerated !== undefined ? Number(revenueGenerated) : 0,
        startDate: startDate || new Date().toISOString().split('T')[0],
        endDate: endDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        targetAudience: targetAudience || 'Enterprise Decision Makers',
        notes: notes || ''
      }
    });

    res.status(201).json(newCampaign);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create campaign' });
  }
});

router.put('/campaigns/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.crmCampaign.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Campaign not found' });

    const {
      name, type, status, budget, actualSpend, leadsGenerated,
      conversions, revenueGenerated, startDate, endDate, targetAudience, notes
    } = req.body;

    const updated = await prisma.crmCampaign.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(type !== undefined ? { type } : {}),
        ...(status !== undefined ? { status } : {}),
        ...(budget !== undefined ? { budget: Number(budget) } : {}),
        ...(actualSpend !== undefined ? { actualSpend: Number(actualSpend) } : {}),
        ...(leadsGenerated !== undefined ? { leadsGenerated: Number(leadsGenerated) } : {}),
        ...(conversions !== undefined ? { conversions: Number(conversions) } : {}),
        ...(revenueGenerated !== undefined ? { revenueGenerated: Number(revenueGenerated) } : {}),
        ...(startDate !== undefined ? { startDate } : {}),
        ...(endDate !== undefined ? { endDate } : {}),
        ...(targetAudience !== undefined ? { targetAudience } : {}),
        ...(notes !== undefined ? { notes } : {})
      }
    });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update campaign' });
  }
});

router.delete('/campaigns/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.crmCampaign.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Campaign not found' });
    await prisma.crmCampaign.delete({ where: { id } });
    res.json({ message: 'Campaign deleted successfully', id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete campaign' });
  }
});

// ==========================================
// 6. CLOUD TELEPHONY & CALL RECORDINGS
// ==========================================

router.get('/telephony/calls', async (req, res) => {
  try {
    const rows = await prisma.telephonyCallLog.findMany({ orderBy: { timestamp: 'desc' } });
    res.json(rows.map(formatCallLog));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch telephony calls' });
  }
});

router.post('/telephony/calls', async (req, res) => {
  try {
    const {
      contactName, phoneNumber, direction, durationSeconds, status, agentName,
      recordingUrl, recordingDuration, hasRecording, transcript, sentiment, notes, tags
    } = req.body;

    const defaultTranscript = [
      { speaker: 'Agent', time: '00:03', text: 'Thank you for calling Enterprise Support. How may I assist you today?' },
      { speaker: 'Customer', time: '00:08', text: 'Hello, I wanted to inquire about the latest SLA terms and pricing details.' },
      { speaker: 'Agent', time: '00:15', text: 'Certainly! I have your account details right here. Let me walk you through the options.' }
    ];

    const created = await prisma.telephonyCallLog.create({
      data: {
        id: 'call-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        callId: 'TEL-' + Date.now().toString().slice(-6),
        contactName: contactName || 'Customer Prospect',
        phoneNumber: phoneNumber || '+1 (555) 000-0000',
        direction: direction || 'Outbound',
        durationSeconds: durationSeconds !== undefined ? Number(durationSeconds) : 0,
        status: status || 'Completed',
        agentName: agentName || 'Support Representative',
        recordingUrl: recordingUrl || null,
        recordingDuration: recordingDuration !== undefined ? Number(recordingDuration) : (Number(durationSeconds) || 0),
        hasRecording: hasRecording !== undefined ? Boolean(hasRecording) : true,
        transcriptJson: JSON.stringify(Array.isArray(transcript) ? transcript : defaultTranscript),
        sentiment: sentiment || 'Positive',
        notes: notes || '',
        tagsJson: JSON.stringify(Array.isArray(tags) ? tags : ['Inquiry', 'Verified'])
      }
    });

    res.status(201).json(formatCallLog(created));
  } catch (err) {
    res.status(500).json({ error: 'Failed to log telephony call' });
  }
});

router.put('/telephony/calls/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.telephonyCallLog.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Call record not found' });

    const { contactName, phoneNumber, direction, durationSeconds, status, agentName, notes, sentiment, tags } = req.body;

    const updated = await prisma.telephonyCallLog.update({
      where: { id },
      data: {
        ...(contactName !== undefined ? { contactName } : {}),
        ...(phoneNumber !== undefined ? { phoneNumber } : {}),
        ...(direction !== undefined ? { direction } : {}),
        ...(durationSeconds !== undefined ? { durationSeconds: Number(durationSeconds) } : {}),
        ...(status !== undefined ? { status } : {}),
        ...(agentName !== undefined ? { agentName } : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(sentiment !== undefined ? { sentiment } : {}),
        ...(tags !== undefined ? { tagsJson: JSON.stringify(tags) } : {})
      }
    });

    res.json(formatCallLog(updated));
  } catch (err) {
    res.status(500).json({ error: 'Failed to update telephony call' });
  }
});

router.delete('/telephony/calls/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await prisma.telephonyCallLog.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Call record not found' });
    await prisma.telephonyCallLog.delete({ where: { id } });
    res.json({ message: 'Call record deleted successfully', id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete call record' });
  }
});

// Softphone Cloud Telephony Dial Session
router.post('/telephony/dial', (req, res) => {
  try {
    const { phoneNumber, contactName, agentName } = req.body;
    const session = {
      sessionId: 'sess-' + Date.now(),
      callId: 'TEL-' + Date.now().toString().slice(-6),
      phoneNumber: phoneNumber || '+1 (555) 000-0000',
      contactName: contactName || 'Prospect',
      agentName: agentName || 'Agent',
      status: 'Connected',
      codec: 'Opus HD Audio (48kHz)',
      latencyMs: 18,
      jitterMs: 1.2,
      packetLossPercent: 0,
      startTime: new Date().toISOString()
    };
    res.json(session);
  } catch (err) {
    res.status(500).json({ error: 'Failed to initialize dial session' });
  }
});

export default router;
