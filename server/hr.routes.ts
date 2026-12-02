import express from 'express';
import { PrismaClient } from '@prisma/client';
import { cpmKudos } from './hem.routes';
import { persistNamespace } from './state-store';

const router = express.Router();
const prisma = new PrismaClient();

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const DEFAULT_LETTER_TEMPLATES = [
  {
    id: 'TPL-LET-1',
    name: 'Employment Offer & Appointment Letter',
    type: 'Appointment',
    variables: ['{{employee_name}}', '{{designation}}', '{{department}}', '{{ctc}}', '{{joining_date}}', '{{work_location}}'],
    body: `Dear {{employee_name}},

We are delighted to formally offer you the position of {{designation}} in the {{department}} department at Athena HR, commencing on {{joining_date}} at our {{work_location}} office.

Your total annual Cost to Company (CTC) will be ₹{{ctc}}. Enclosed are your specific terms of employment and compensation annexures.

Welcome aboard!
Yours sincerely,
Athena HR People Operations`
  },
  {
    id: 'TPL-LET-2',
    name: 'Probation Confirmation Letter',
    type: 'Confirmation',
    variables: ['{{employee_name}}', '{{designation}}', '{{effective_date}}'],
    body: `Dear {{employee_name}},

Consequent to the successful completion of your probationary period and subsequent performance evaluation, we are pleased to confirm your employment as {{designation}} with effective date {{effective_date}}.

All other terms of your appointment letter remain unchanged. Congratulations on your confirmation!

Sincerely,
People & Culture Team`
  },
  {
    id: 'TPL-LET-3',
    name: 'Annual Compensation Increment & Appraisal Letter',
    type: 'Increment',
    variables: ['{{employee_name}}', '{{designation}}', '{{previous_ctc}}', '{{revised_ctc}}', '{{effective_date}}'],
    body: `Dear {{employee_name}},

In recognition of your exceptional performance and valuable contribution towards our corporate objectives, management is pleased to revise your annual compensation.

Effective {{effective_date}}, your revised CTC will be ₹{{revised_ctc}} (revised from ₹{{previous_ctc}}).

We look forward to your continued dedication and excellence.
Sincerely,
Chief Human Resources Officer`
  },
  {
    id: 'TPL-LET-4',
    name: 'Work Experience & Relieving Certificate',
    type: 'Relieving',
    variables: ['{{employee_name}}', '{{designation}}', '{{joining_date}}', '{{relieving_date}}'],
    body: `TO WHOMSOEVER IT MAY CONCERN

This is to certify that {{employee_name}} was employed with Athena HR as {{designation}} from {{joining_date}} to {{relieving_date}}.

During their tenure with us, they demonstrated high professionalism, ethical conduct, and technical competence. All dues have been cleared, and they stand relieved from company duties as of {{relieving_date}}.

We wish them success in all future endeavors.
Yours faithfully,
Athena HR Management`
  }
];

async function ensureLetterTemplatesSeeded() {
  const count = await prisma.hrLetterTemplate.count();
  if (count === 0) {
    for (const tpl of DEFAULT_LETTER_TEMPLATES) {
      await prisma.hrLetterTemplate.create({
        data: {
          id: tpl.id,
          name: tpl.name,
          type: tpl.type,
          variablesJson: JSON.stringify(tpl.variables),
          body: tpl.body
        }
      });
    }
  }
}

// ==========================================
// 2. DOCUMENT MANAGEMENT & VAULT
// ==========================================

router.get('/documents', async (req, res) => {
  const rows = await prisma.hrDocument.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows);
});

router.post('/documents', async (req, res) => {
  const { employeeId, employeeName, category, title, documentNumber, expiryDate, fileUrl, notes } = req.body;
  const created = await prisma.hrDocument.create({
    data: {
      id: `DOC-${Date.now().toString().slice(-5)}`,
      employeeId: employeeId || 'General',
      employeeName: employeeName || 'Company-Wide',
      category: category || 'Identification & KYC',
      title: title || 'Document File',
      documentNumber: documentNumber || '',
      uploadDate: new Date().toISOString().split('T')[0],
      expiryDate: expiryDate || '',
      fileUrl: fileUrl || 'https://storage.athenahr.io/docs/employee-record.pdf',
      verified: false,
      notes: notes || ''
    }
  });
  res.status(201).json(created);
});

router.put('/documents/:id/verify', async (req, res) => {
  const existing = await prisma.hrDocument.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Document not found' });
  const { verified, verifiedBy, notes } = req.body;
  const updated = await prisma.hrDocument.update({
    where: { id: req.params.id },
    data: {
      verified: verified !== undefined ? Boolean(verified) : true,
      verifiedBy: verifiedBy || 'HR Admin',
      verifiedAt: new Date().toISOString(),
      ...(notes ? { notes } : {})
    }
  });
  res.json(updated);
});

router.put('/documents/:id', async (req, res) => {
  const existing = await prisma.hrDocument.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Document not found' });
  const { employeeId, employeeName, category, title, documentNumber, expiryDate, fileUrl, notes, verified } = req.body;
  const updated = await prisma.hrDocument.update({
    where: { id: req.params.id },
    data: {
      ...(employeeId !== undefined ? { employeeId } : {}),
      ...(employeeName !== undefined ? { employeeName } : {}),
      ...(category !== undefined ? { category } : {}),
      ...(title !== undefined ? { title } : {}),
      ...(documentNumber !== undefined ? { documentNumber } : {}),
      ...(expiryDate !== undefined ? { expiryDate } : {}),
      ...(fileUrl !== undefined ? { fileUrl } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(verified !== undefined ? { verified: Boolean(verified) } : {})
    }
  });
  res.json(updated);
});

router.delete('/documents/:id', async (req, res) => {
  await prisma.hrDocument.deleteMany({ where: { id: req.params.id } });
  res.json({ message: 'Document removed from vault' });
});

// ==========================================
// 3. EMPLOYEE COMMUNICATION & BULLETINS
// ==========================================

function formatComm(c: any) {
  return {
    ...c,
    channels: parseJson(c.channelsJson, []),
    attachments: parseJson(c.attachmentsJson, [])
  };
}

router.get('/communications', async (req, res) => {
  const rows = await prisma.hrCommunication.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows.map(formatComm));
});

router.post('/communications', async (req, res) => {
  const { title, category, targetAudience, channels, content, priority, authorName, attachments } = req.body;
  const created = await prisma.hrCommunication.create({
    data: {
      id: `COM-${Date.now().toString().slice(-5)}`,
      title: title || 'Company Announcement',
      category: category || 'Corporate Announcement',
      targetAudience: targetAudience || 'All Employees',
      channelsJson: JSON.stringify(channels || ['In-App Bulletin', 'Email Broadcast']),
      content: content || '',
      priority: priority || 'Normal',
      authorName: authorName || 'HR Leadership',
      publishDate: new Date().toISOString().split('T')[0],
      attachmentsJson: JSON.stringify(attachments || [])
    }
  });
  res.status(201).json(formatComm(created));
});

router.put('/communications/:id', async (req, res) => {
  const existing = await prisma.hrCommunication.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Communication not found' });
  const { title, category, targetAudience, channels, content, priority, authorName, attachments } = req.body;
  const updated = await prisma.hrCommunication.update({
    where: { id: req.params.id },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(category !== undefined ? { category } : {}),
      ...(targetAudience !== undefined ? { targetAudience } : {}),
      ...(channels !== undefined ? { channelsJson: JSON.stringify(channels) } : {}),
      ...(content !== undefined ? { content } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(authorName !== undefined ? { authorName } : {}),
      ...(attachments !== undefined ? { attachmentsJson: JSON.stringify(attachments) } : {})
    }
  });
  res.json(formatComm(updated));
});

router.delete('/communications/:id', async (req, res) => {
  await prisma.hrCommunication.deleteMany({ where: { id: req.params.id } });
  res.json({ message: 'Communication bulletin archived' });
});

// ==========================================
// 4. EMPLOYEE ENGAGEMENT & RECOGNITION
// ==========================================

function formatSurvey(s: any) {
  return {
    ...s,
    questions: parseJson(s.questionsJson, [])
  };
}

router.get('/engagement/surveys', async (req, res) => {
  const rows = await prisma.hrSurvey.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows.map(formatSurvey));
});

router.post('/engagement/surveys', async (req, res) => {
  const { title, description, category, questions, deadline } = req.body;
  const defaultQuestions = [
    { id: 'Q1', text: 'How likely are you to recommend Athena HR as a great place to work?', type: 'Rating_1_10' },
    { id: 'Q2', text: 'Do you feel valued and recognized for your contributions?', type: 'Yes_No' },
    { id: 'Q3', text: 'What is one area leadership could improve?', type: 'Text' }
  ];
  const created = await prisma.hrSurvey.create({
    data: {
      id: `SUR-${Date.now().toString().slice(-5)}`,
      title: title || 'Quarterly Pulse Survey',
      description: description || 'Your feedback shapes our workplace culture and benefits.',
      category: category || 'eNPS & Culture',
      questionsJson: JSON.stringify(questions || defaultQuestions),
      deadline: deadline || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      status: 'Active'
    }
  });
  res.status(201).json(formatSurvey(created));
});

router.put('/engagement/surveys/:id', async (req, res) => {
  const existing = await prisma.hrSurvey.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Survey not found' });
  const { title, description, category, questions, deadline, status } = req.body;
  const updated = await prisma.hrSurvey.update({
    where: { id: req.params.id },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(category !== undefined ? { category } : {}),
      ...(questions !== undefined ? { questionsJson: JSON.stringify(questions) } : {}),
      ...(deadline !== undefined ? { deadline } : {}),
      ...(status !== undefined ? { status } : {})
    }
  });
  res.json(formatSurvey(updated));
});

router.delete('/engagement/surveys/:id', async (req, res) => {
  await prisma.hrSurvey.deleteMany({ where: { id: req.params.id } });
  res.json({ message: 'Survey deleted successfully' });
});

router.post('/engagement/surveys/:id/respond', async (req, res) => {
  const existing = await prisma.hrSurvey.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Survey not found' });
  const updated = await prisma.hrSurvey.update({
    where: { id: req.params.id },
    data: {
      responsesCount: existing.responsesCount + 1,
      averageScore: 8.5
    }
  });
  res.json({ message: 'Survey response submitted anonymously', survey: formatSurvey(updated) });
});

router.get('/engagement/kudos', (req, res) => {
  res.json(cpmKudos.map(k => ({
    id: k.id,
    senderName: k.fromEmployeeName,
    recipientName: k.toEmployeeName,
    category: k.badge,
    message: k.message,
    points: 100,
    likes: k.likes,
    timestamp: k.createdAt
  })));
});

router.post('/engagement/kudos', (req, res) => {
  const { senderName, recipientName, category, message, points } = req.body;
  const newKudos = {
    id: `KUD-${Date.now().toString().slice(-5)}`,
    fromEmployeeId: 'EMP-100',
    fromEmployeeName: senderName || 'Colleague',
    toEmployeeId: 'EMP-101',
    toEmployeeName: recipientName || 'Team Member',
    badge: category || 'Team Player',
    message: message || 'Thank you for going above and beyond on our latest project!',
    coreValue: category || 'Team Player',
    likes: 1,
    createdAt: new Date().toISOString()
  };

  cpmKudos.unshift(newKudos);
  void persistNamespace('hem');
  res.status(201).json({
    id: newKudos.id,
    senderName: newKudos.fromEmployeeName,
    recipientName: newKudos.toEmployeeName,
    category: newKudos.badge,
    message: newKudos.message,
    points: Number(points) || 100,
    timestamp: newKudos.createdAt
  });
});

router.put('/engagement/kudos/:id', (req, res) => {
  const k = cpmKudos.find(item => item.id === req.params.id);
  if (!k) return res.status(404).json({ error: 'Kudos not found' });
  if (req.body.senderName) k.fromEmployeeName = req.body.senderName;
  if (req.body.recipientName) k.toEmployeeName = req.body.recipientName;
  if (req.body.category) k.badge = req.body.category;
  if (req.body.message) k.message = req.body.message;
  void persistNamespace('hem');
  res.json(k);
});

router.delete('/engagement/kudos/:id', (req, res) => {
  const idx = cpmKudos.findIndex(item => item.id === req.params.id);
  if (idx !== -1) cpmKudos.splice(idx, 1);
  void persistNamespace('hem');
  res.json({ message: 'Kudos removed successfully' });
});

// ==========================================
// 5. EXTENSIVE LABOUR & LAW REPORTS
// ==========================================

router.get('/labour-law-reports', async (req, res) => {
  const rows = await prisma.statutoryReport.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows);
});

router.post('/labour-law-reports/generate', async (req, res) => {
  const { actType, period, state, comments } = req.body;
  const empCount = await prisma.user.count().catch(() => 0);

  const created = await prisma.statutoryReport.create({
    data: {
      id: `REP-LL-${Date.now().toString().slice(-5)}`,
      actType: actType || 'Employees Provident Fund (EPFO / ECR)',
      period: period || 'September 2026',
      state: state || 'All States / Pan-India',
      complianceStatus: 'Compliant & Audit Ready',
      generatedDate: new Date().toISOString().split('T')[0],
      filingDeadline: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      recordsAudited: empCount,
      fileDownloadUrl: `https://storage.athenahr.io/compliance/statutory_${Date.now()}.pdf`,
      comments: comments || 'Auto-generated statutory return based on current payroll and attendance logs.'
    }
  });
  res.status(201).json(created);
});

router.put('/labour-law-reports/:id', async (req, res) => {
  const existing = await prisma.statutoryReport.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Report not found' });
  const { actType, period, state, complianceStatus, comments } = req.body;
  const updated = await prisma.statutoryReport.update({
    where: { id: req.params.id },
    data: {
      ...(actType !== undefined ? { actType } : {}),
      ...(period !== undefined ? { period } : {}),
      ...(state !== undefined ? { state } : {}),
      ...(complianceStatus !== undefined ? { complianceStatus } : {}),
      ...(comments !== undefined ? { comments } : {})
    }
  });
  res.json(updated);
});

router.delete('/labour-law-reports/:id', async (req, res) => {
  await prisma.statutoryReport.deleteMany({ where: { id: req.params.id } });
  res.json({ message: 'Statutory report deleted successfully' });
});

// ==========================================
// 6. LETTER & MAIL MERGE
// ==========================================

function formatTpl(t: any) {
  return {
    id: t.id,
    name: t.name,
    type: t.type,
    variables: parseJson(t.variablesJson, []),
    body: t.body
  };
}

router.get('/letters/templates', async (req, res) => {
  await ensureLetterTemplatesSeeded();
  const rows = await prisma.hrLetterTemplate.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows.map(formatTpl));
});

router.post('/letters/templates', async (req, res) => {
  const { name, type, body, variables } = req.body;
  const created = await prisma.hrLetterTemplate.create({
    data: {
      id: `TPL-LET-${Date.now().toString().slice(-5)}`,
      name: name || 'Custom HR Letter Template',
      type: type || 'General',
      variablesJson: JSON.stringify(variables || ['{{employee_name}}', '{{designation}}', '{{department}}']),
      body: body || 'Dear {{employee_name}},\n\n'
    }
  });
  res.status(201).json(formatTpl(created));
});

router.put('/letters/templates/:id', async (req, res) => {
  const existing = await prisma.hrLetterTemplate.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Template not found' });
  const { name, type, body, variables } = req.body;
  const updated = await prisma.hrLetterTemplate.update({
    where: { id: req.params.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(type !== undefined ? { type } : {}),
      ...(body !== undefined ? { body } : {}),
      ...(variables !== undefined ? { variablesJson: JSON.stringify(variables) } : {})
    }
  });
  res.json(formatTpl(updated));
});

router.delete('/letters/templates/:id', async (req, res) => {
  await prisma.hrLetterTemplate.deleteMany({ where: { id: req.params.id } });
  res.json({ message: 'Letter template deleted successfully' });
});

router.get('/letters/history', async (req, res) => {
  const rows = await prisma.hrLetterHistory.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows);
});

router.post('/letters/generate', async (req, res) => {
  await ensureLetterTemplatesSeeded();
  const { templateId, employeeId, employeeName, designation, department, customVariables } = req.body;
  const template = (templateId ? await prisma.hrLetterTemplate.findUnique({ where: { id: templateId } }) : null)
    || await prisma.hrLetterTemplate.findFirst();

  let generatedContent = template ? template.body : '';
  const vars: any = {
    '{{employee_name}}': employeeName || 'Employee',
    '{{designation}}': designation || 'Software Engineer',
    '{{department}}': department || 'Engineering',
    '{{joining_date}}': new Date().toISOString().split('T')[0],
    '{{effective_date}}': new Date().toISOString().split('T')[0],
    '{{ctc}}': '15,00,000',
    '{{work_location}}': 'Bangalore Headquarters',
    ...customVariables
  };

  Object.keys(vars).forEach(key => {
    generatedContent = generatedContent.replaceAll(key, vars[key]);
  });

  const record = await prisma.hrLetterHistory.create({
    data: {
      id: `LET-${Date.now().toString().slice(-5)}`,
      templateId: template ? template.id : 'CUSTOM',
      templateName: template ? template.name : 'Custom Letter',
      employeeId: employeeId || 'EMP-TEMP',
      employeeName: employeeName || 'Employee Name',
      generatedDate: new Date().toISOString().split('T')[0],
      content: generatedContent,
      pdfUrl: `https://storage.athenahr.io/letters/${Date.now()}.pdf`,
      status: 'Dispatched & Archived'
    }
  });

  res.status(201).json(record);
});

router.put('/letters/history/:id', async (req, res) => {
  const existing = await prisma.hrLetterHistory.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Letter record not found' });
  const { content, status, employeeName } = req.body;
  const updated = await prisma.hrLetterHistory.update({
    where: { id: req.params.id },
    data: {
      ...(content !== undefined ? { content } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(employeeName !== undefined ? { employeeName } : {})
    }
  });
  res.json(updated);
});

router.delete('/letters/history/:id', async (req, res) => {
  await prisma.hrLetterHistory.deleteMany({ where: { id: req.params.id } });
  res.json({ message: 'Letter record deleted successfully' });
});

// ==========================================
// 7. COMPANY POLICIES & FORMS
// ==========================================

const standardCompanyForms = [
  {
    id: 'FRM-01',
    name: 'Form 12BB - Tax Deduction & Investment Proof Declaration',
    category: 'Finance & Tax',
    description: 'Statutory income tax declaration form for HRA, 80C, 80D, and Home Loan interest.',
    format: 'Digital Fillable',
    pdfUrl: 'https://storage.athenahr.io/forms/form_12bb.pdf'
  },
  {
    id: 'FRM-02',
    name: 'Official Travel & Expense Reimbursement Claim',
    category: 'Finance & Operations',
    description: 'Submit domestic and international flight, hotel, and client meal bills for reimbursement.',
    format: 'Digital Fillable',
    pdfUrl: 'https://storage.athenahr.io/forms/travel_expense.pdf'
  },
  {
    id: 'FRM-03',
    name: 'No Objection Certificate (NOC) Request Form',
    category: 'Administration',
    description: 'Application for visa processing, higher education, or passport renewal NOC.',
    format: 'Digital Fillable',
    pdfUrl: 'https://storage.athenahr.io/forms/noc_request.pdf'
  },
  {
    id: 'FRM-04',
    name: 'Medical Insurance Dependent Addition / Deletion Form',
    category: 'Benefits & Health',
    description: 'Add newly married spouse or newborn child to corporate group mediclaim policy.',
    format: 'Digital Fillable',
    pdfUrl: 'https://storage.athenahr.io/forms/insurance_dependent.pdf'
  },
  {
    id: 'FRM-05',
    name: 'Comprehensive Exit Clearance & Handover Form',
    category: 'Separation',
    description: 'Digital sign-offs from IT hardware, finance, admin, and project lead during exit.',
    format: 'Digital Fillable',
    pdfUrl: 'https://storage.athenahr.io/forms/exit_clearance.pdf'
  }
];

function formatSubmission(s: any) {
  return {
    ...s,
    data: parseJson(s.dataJson, {})
  };
}

router.get('/forms', (req, res) => {
  res.json(standardCompanyForms);
});

router.get('/forms/submissions', async (req, res) => {
  const rows = await prisma.hrFormSubmission.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows.map(formatSubmission));
});

router.post('/forms/submissions', async (req, res) => {
  const { formId, formName, employeeName, department, submissionData } = req.body;
  const created = await prisma.hrFormSubmission.create({
    data: {
      id: `SUB-${Date.now().toString().slice(-5)}`,
      formId: formId || 'FRM-01',
      formName: formName || 'Standard Form',
      employeeName: employeeName || 'Employee',
      department: department || 'General',
      submissionDate: new Date().toISOString().split('T')[0],
      dataJson: JSON.stringify(submissionData || {}),
      status: 'Pending Review'
    }
  });
  res.status(201).json(formatSubmission(created));
});

router.put('/forms/submissions/:id/status', async (req, res) => {
  const existing = await prisma.hrFormSubmission.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Submission not found' });
  const { status, reviewedBy } = req.body;
  const updated = await prisma.hrFormSubmission.update({
    where: { id: req.params.id },
    data: {
      status,
      reviewedBy: reviewedBy || 'HR Admin',
      reviewedAt: new Date().toISOString()
    }
  });
  res.json(formatSubmission(updated));
});

router.put('/forms/submissions/:id', async (req, res) => {
  const existing = await prisma.hrFormSubmission.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Submission not found' });
  const { status, employeeName, department, formName } = req.body;
  const updated = await prisma.hrFormSubmission.update({
    where: { id: req.params.id },
    data: {
      ...(status !== undefined ? { status } : {}),
      ...(employeeName !== undefined ? { employeeName } : {}),
      ...(department !== undefined ? { department } : {}),
      ...(formName !== undefined ? { formName } : {})
    }
  });
  res.json(formatSubmission(updated));
});

router.delete('/forms/submissions/:id', async (req, res) => {
  await prisma.hrFormSubmission.deleteMany({ where: { id: req.params.id } });
  res.json({ message: 'Submission deleted successfully' });
});

// ==========================================
// 8. OVERVIEW STATS (Aggregated)
// ==========================================

router.get('/overview-stats', async (req, res) => {
  const [totalEmployees, activeDocuments, announcements, activeSurveys, labourLawReports, lettersGenerated, formSubmissions] = await Promise.all([
    prisma.user.count().catch(() => 0),
    prisma.hrDocument.count().catch(() => 0),
    prisma.hrCommunication.count().catch(() => 0),
    prisma.hrSurvey.count().catch(() => 0),
    prisma.statutoryReport.count().catch(() => 0),
    prisma.hrLetterHistory.count().catch(() => 0),
    prisma.hrFormSubmission.count().catch(() => 0)
  ]);

  res.json({
    totalEmployees,
    activeDocuments,
    announcements,
    activeSurveys,
    totalKudos: cpmKudos.length,
    labourLawReports,
    lettersGenerated,
    formSubmissions
  });
});

export default router;
