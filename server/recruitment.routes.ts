import express from 'express';
import { PrismaClient } from '@prisma/client';
import { parseResumeWithAI } from './ai.service';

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

const DEFAULT_CHANNELS = [
  { id: 'SC-1', name: 'LinkedIn Recruiter', type: 'Job Board', candidatesCount: 0, costSpent: 0, hiredCount: 0, efficiencyScore: 0 },
  { id: 'SC-2', name: 'Employee Referrals', type: 'Internal', candidatesCount: 0, costSpent: 0, hiredCount: 0, efficiencyScore: 0 },
  { id: 'SC-3', name: 'Indeed Sponsored', type: 'Job Board', candidatesCount: 0, costSpent: 0, hiredCount: 0, efficiencyScore: 0 },
  { id: 'SC-4', name: 'GitHub & Outbound Sourcing', type: 'Outbound', candidatesCount: 0, costSpent: 0, hiredCount: 0, efficiencyScore: 0 },
  { id: 'SC-5', name: 'Campus & Tech Talks', type: 'Events', candidatesCount: 0, costSpent: 0, hiredCount: 0, efficiencyScore: 0 }
];

const DEFAULT_COMM_TEMPLATES = [
  {
    id: 'TPL-1',
    title: 'Round 1 Initial Recruiter Screen',
    type: 'Interview Invitation',
    subject: 'Athena HR: Initial Conversation for {{job_title}}',
    body: 'Hi {{candidate_name}},\n\nThank you for applying for the {{job_title}} role at Athena HR. We were very impressed by your background and would love to schedule a 30-minute introductory call to learn more about your goals and share details about our team.\n\nPlease select a convenient time from my calendar link: https://meet.athenahr.io/recruiter-screen\n\nBest regards,\n{{recruiter_name}}\nTalent Acquisition Team'
  },
  {
    id: 'TPL-2',
    title: 'Technical Panel Interview',
    type: 'Interview Invitation',
    subject: 'Athena HR: Technical Architecture Panel - {{candidate_name}}',
    body: 'Hi {{candidate_name}},\n\nCongratulations on moving forward! For the next stage, we have scheduled a 60-minute technical session covering architecture and system design.\n\nDate: {{interview_date}}\nTime: {{interview_time}}\nMeeting Link: {{meeting_url}}\nInterviewers: {{interviewer_names}}\n\nFeel free to reach out with any questions prior to the session.'
  },
  {
    id: 'TPL-3',
    title: 'Pre-Employment Background Check Request',
    type: 'Verification',
    subject: 'Action Required: Background Screening Authorization - Athena HR',
    body: 'Dear {{candidate_name}},\n\nAs we prepare for the final stages of the hiring process for {{job_title}}, we require pre-employment background screening through our verification partner.\n\nPlease complete the secure verification portal link within 3 business days: {{screening_portal_url}}\n\nThank you,\nAthena HR Compliance & People Operations'
  },
  {
    id: 'TPL-4',
    title: 'Formal Offer Letter Announcement',
    type: 'Offer',
    subject: 'Athena HR: Official Job Offer for {{job_title}}',
    body: 'Dear {{candidate_name}},\n\nWe are overjoyed to formally extend an offer to join Athena HR as our {{job_title}}! Enclosed is your formal offer package detailing compensation, equity, healthcare benefits, and initial start date.\n\nPlease review and sign electronically via DocuSign by {{expiry_date}}.\n\nWelcome to the team!\n{{hiring_manager_name}} & Athena Leadership'
  },
  {
    id: 'TPL-5',
    title: 'Polite Application Rejection',
    type: 'Rejection',
    subject: 'Your application with Athena HR for {{job_title}}',
    body: 'Dear {{candidate_name}},\n\nThank you for your time and interest in the {{job_title}} position at Athena HR. While your qualifications and experience are impressive, we have chosen to proceed with another candidate whose background more closely aligns with our immediate technical requirements.\n\nWe will retain your profile in our talent network for future openings that match your skillset. We wish you continued success in your career.\n\nWarm regards,\nAthena HR Talent Acquisition'
  }
];

async function ensureChannelsSeeded() {
  const count = await prisma.sourcingChannel.count();
  if (count === 0) {
    for (const c of DEFAULT_CHANNELS) {
      await prisma.sourcingChannel.create({ data: c });
    }
  }
}

async function ensureCommTemplatesSeeded() {
  const count = await prisma.communicationTemplate.count();
  if (count === 0) {
    for (const t of DEFAULT_COMM_TEMPLATES) {
      await prisma.communicationTemplate.create({ data: t });
    }
  }
}

function formatCandidate(c: any) {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone: c.phone,
    currentRole: c.currentRole,
    currentCompany: c.currentCompany,
    experienceYears: c.experienceYears,
    education: c.education,
    requisitionId: c.requisitionId,
    targetRole: c.targetRole,
    source: c.source,
    sourceChannelId: c.sourceChannelId,
    atsScore: c.atsScore,
    stage: c.stage,
    skills: parseJson(c.skillsJson, []),
    statusNote: c.statusNote,
    resumeSummary: c.resumeSummary,
    aiAnalysis: parseJson(c.aiAnalysisJson, null),
    createdAt: c.createdAt
  };
}

function formatCampaign(c: any) {
  return {
    ...c,
    channels: parseJson(c.channelsJson, [])
  };
}

function formatScreening(s: any) {
  return {
    ...s,
    checks: parseJson(s.checksJson, [])
  };
}

// ==========================================
// 1. REQUISITION ROUTES
// ==========================================

router.get('/requisitions', async (req, res) => {
  const rows = await prisma.recruitmentRequisition.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows);
});

router.post('/requisitions', async (req, res) => {
  const { title, department, hiringManager, positionsCount, employmentType, location, salaryMin, salaryMax, priority, description, targetDate } = req.body;
  const count = await prisma.recruitmentRequisition.count();
  const created = await prisma.recruitmentRequisition.create({
    data: {
      id: `REQ-2026-${String(count + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`,
      title: title || 'New Role',
      department: department || 'Engineering',
      hiringManager: hiringManager || 'HR Admin',
      positionsCount: Number(positionsCount) || 1,
      filledCount: 0,
      employmentType: employmentType || 'Full-time',
      location: location || 'Remote',
      salaryMin: Number(salaryMin) || 80000,
      salaryMax: Number(salaryMax) || 120000,
      priority: priority || 'Normal',
      status: 'Approved',
      targetDate: targetDate || '2026-11-30',
      description: description || ''
    }
  });
  res.status(201).json(created);
});

router.put('/requisitions/:id', async (req, res) => {
  const existing = await prisma.recruitmentRequisition.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Requisition not found' });
  const { title, department, hiringManager, positionsCount, filledCount, employmentType, location, salaryMin, salaryMax, priority, status, targetDate, description } = req.body;
  const updated = await prisma.recruitmentRequisition.update({
    where: { id: req.params.id },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(department !== undefined ? { department } : {}),
      ...(hiringManager !== undefined ? { hiringManager } : {}),
      ...(positionsCount !== undefined ? { positionsCount: Number(positionsCount) } : {}),
      ...(filledCount !== undefined ? { filledCount: Number(filledCount) } : {}),
      ...(employmentType !== undefined ? { employmentType } : {}),
      ...(location !== undefined ? { location } : {}),
      ...(salaryMin !== undefined ? { salaryMin: Number(salaryMin) } : {}),
      ...(salaryMax !== undefined ? { salaryMax: Number(salaryMax) } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(targetDate !== undefined ? { targetDate } : {}),
      ...(description !== undefined ? { description } : {})
    }
  });
  res.json(updated);
});

router.delete('/requisitions/:id', async (req, res) => {
  await prisma.recruitmentRequisition.deleteMany({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Requisition deleted' });
});

// ==========================================
// 2. CANDIDATE SOURCING ROUTES
// ==========================================

router.get('/sourcing/channels', async (req, res) => {
  await ensureChannelsSeeded();
  const rows = await prisma.sourcingChannel.findMany();
  res.json(rows);
});

router.get('/sourcing/campaigns', async (req, res) => {
  const rows = await prisma.sourcingCampaign.findMany();
  res.json(rows.map(formatCampaign));
});

router.post('/sourcing/candidates', async (req, res) => {
  await ensureChannelsSeeded();
  const { name, email, phone, currentRole, currentCompany, experienceYears, requisitionId, source, skills, notes, resumeSummary } = req.body;
  const count = await prisma.recruitmentCandidate.count();
  const firstReq = requisitionId
    ? await prisma.recruitmentRequisition.findUnique({ where: { id: requisitionId } })
    : await prisma.recruitmentRequisition.findFirst();

  const skillArr = Array.isArray(skills) ? skills : (skills ? skills.split(',').map((s: string) => s.trim()).filter(Boolean) : ['General']);
  const created = await prisma.recruitmentCandidate.create({
    data: {
      id: `CAN-${String(count + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`,
      name: name || 'Candidate',
      email: email || 'candidate@example.com',
      phone: phone || '',
      currentRole: currentRole || 'Candidate',
      currentCompany: currentCompany || 'Independent',
      experienceYears: Number(experienceYears) || 3,
      education: 'University Degree',
      requisitionId: requisitionId || (firstReq?.id || 'REQ-2026-001'),
      targetRole: firstReq?.title || 'Open Position',
      source: source || 'LinkedIn Recruiter',
      sourceChannelId: 'SC-1',
      atsScore: Math.min(96, 75 + skillArr.length * 3),
      stage: 'Sourced',
      skillsJson: JSON.stringify(skillArr),
      statusNote: notes || 'Sourced candidate added to active talent pipeline.',
      resumeSummary: resumeSummary || 'Candidate sourced through talent acquisition outreach.'
    }
  });

  if (source) {
    await prisma.sourcingChannel.updateMany({
      where: { name: source },
      data: { candidatesCount: { increment: 1 } }
    }).catch(() => null);
  }

  res.status(201).json(formatCandidate(created));
});

router.post('/sourcing/campaigns', async (req, res) => {
  const { name, requisitionId, channels, budget, startDate, endDate } = req.body;
  const created = await prisma.sourcingCampaign.create({
    data: {
      id: `CMP-${Math.floor(100 + Math.random() * 900)}-${Date.now().toString().slice(-3)}`,
      name: name || 'Sourcing Campaign',
      requisitionId: requisitionId || null,
      channelsJson: JSON.stringify(channels || ['LinkedIn Recruiter']),
      budget: Number(budget) || 2000,
      status: 'Active',
      startDate: startDate || new Date().toISOString().split('T')[0],
      endDate: endDate || '2026-12-31'
    }
  });
  res.status(201).json(formatCampaign(created));
});

// ==========================================
// 3. RESUME MANAGEMENT ROUTES (WITH MULTI-PROVIDER AI)
// ==========================================

router.get('/resumes', async (req, res) => {
  const rows = await prisma.recruitmentCandidate.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(rows.map(formatCandidate));
});

router.post('/resumes/parse', async (req, res) => {
  const { name, email, targetRole, skills, experienceYears, summaryText, rawResumeText, provider, model, apiKey } = req.body;
  const count = await prisma.recruitmentCandidate.count();
  const firstReq = await prisma.recruitmentRequisition.findFirst();

  const { parsed, aiMeta } = await parseResumeWithAI({
    name,
    email,
    targetRole,
    skills,
    experienceYears,
    summaryText,
    rawResumeText,
    provider,
    model,
    apiKey
  });

  const created = await prisma.recruitmentCandidate.create({
    data: {
      id: `CAN-${String(count + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`,
      name: parsed.name || name || 'Parsed Candidate',
      email: parsed.email || email || 'candidate@example.com',
      phone: parsed.phone || '+91 98000 00000',
      currentRole: parsed.currentRole || targetRole || 'Software Professional',
      currentCompany: parsed.currentCompany || 'Previous Employer',
      experienceYears: Number(parsed.experienceYears ?? experienceYears) || 4,
      education: parsed.education || 'B.S. in Computer Science',
      requisitionId: firstReq?.id || 'REQ-2026-001',
      targetRole: targetRole || parsed.currentRole || 'Senior Engineer',
      source: 'Direct Upload',
      sourceChannelId: 'SC-2',
      atsScore: Number(parsed.atsScore) || 85,
      stage: 'Applied',
      skillsJson: JSON.stringify(Array.isArray(parsed.skills) ? parsed.skills : []),
      statusNote: aiMeta.live
        ? `Parsed & scored by ${aiMeta.provider} (${aiMeta.model})`
        : 'Resume parsed and scored via ATS engine.',
      resumeSummary: parsed.resumeSummary || summaryText || 'Parsed candidate profile.',
      aiAnalysisJson: JSON.stringify({ ...aiMeta, strengths: parsed.strengths, recommendation: parsed.recommendation })
    }
  });

  res.status(201).json(formatCandidate(created));
});

router.put('/resumes/:id', async (req, res) => {
  const existing = await prisma.recruitmentCandidate.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Candidate not found' });
  const { name, email, phone, targetRole, currentRole, currentCompany, experienceYears, education, skills, atsScore, stage, resumeSummary, statusNote } = req.body;
  const updated = await prisma.recruitmentCandidate.update({
    where: { id: req.params.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(email !== undefined ? { email } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(targetRole !== undefined ? { targetRole } : {}),
      ...(currentRole !== undefined ? { currentRole } : {}),
      ...(currentCompany !== undefined ? { currentCompany } : {}),
      ...(experienceYears !== undefined ? { experienceYears: Number(experienceYears) } : {}),
      ...(education !== undefined ? { education } : {}),
      ...(skills !== undefined ? { skillsJson: JSON.stringify(Array.isArray(skills) ? skills : String(skills).split(',').map(s => s.trim()).filter(Boolean)) } : {}),
      ...(atsScore !== undefined ? { atsScore: Number(atsScore) } : {}),
      ...(stage !== undefined ? { stage } : {}),
      ...(resumeSummary !== undefined ? { resumeSummary } : {}),
      ...(statusNote !== undefined ? { statusNote } : {})
    }
  });
  res.json(formatCandidate(updated));
});

router.delete('/resumes/:id', async (req, res) => {
  await prisma.recruitmentCandidate.deleteMany({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Resume candidate profile deleted' });
});

// ==========================================
// 4. CANDIDATE COMMUNICATION ROUTES
// ==========================================

router.get('/communications', async (req, res) => {
  const rows = await prisma.candidateCommunication.findMany({ orderBy: { sentAt: 'desc' } });
  res.json(rows);
});

router.get('/communications/templates', async (req, res) => {
  await ensureCommTemplatesSeeded();
  const rows = await prisma.communicationTemplate.findMany();
  res.json(rows);
});

router.post('/communications', async (req, res) => {
  const { candidateId, candidateName, candidateEmail, type, subject, content, sender } = req.body;
  const count = await prisma.candidateCommunication.count();
  const created = await prisma.candidateCommunication.create({
    data: {
      id: `COMM-${String(count + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`,
      candidateId: candidateId || null,
      candidateName: candidateName || 'Candidate',
      candidateEmail: candidateEmail || 'candidate@mail.com',
      type: type || 'Email',
      subject: subject || '',
      content: content || '',
      sender: sender || 'Athena HR Talent Team',
      status: 'Delivered'
    }
  });
  res.status(201).json(created);
});

// ==========================================
// 5. BACKGROUND SCREENING ROUTES
// ==========================================

router.get('/screening', async (req, res) => {
  const rows = await prisma.backgroundScreening.findMany();
  res.json(rows.map(formatScreening));
});

router.post('/screening', async (req, res) => {
  const { candidateId, candidateName, position, department, provider, packageType, notes } = req.body;
  const count = await prisma.backgroundScreening.count();
  const defaultChecks = [
    { name: 'SSN & Identity Trace', status: 'Passed', detail: 'Identity verified' },
    { name: 'National Criminal History', status: 'Passed', detail: 'No adverse records' },
    { name: 'Prior Employment (Past 5 Years)', status: 'In Progress', detail: 'Verification in progress' },
    { name: 'Highest Degree Credential', status: 'In Progress', detail: 'University registry contact initiated' },
    { name: 'Professional Reference Checks', status: 'Pending', detail: 'Contact forms sent' },
    { name: 'Standard 10-Panel Drug Screen', status: 'Pending', detail: 'Clinic requisition issued' }
  ];

  const created = await prisma.backgroundScreening.create({
    data: {
      id: `BGC-2026-${String(count + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`,
      candidateId: candidateId || 'CAN-NEW',
      candidateName: candidateName || 'Candidate',
      position: position || 'Open Role',
      department: department || 'Engineering',
      provider: provider || 'Checkr Enterprise',
      packageType: packageType || 'Comprehensive Verification',
      submittedDate: new Date().toISOString().split('T')[0],
      status: 'In Progress',
      checksJson: JSON.stringify(defaultChecks),
      notes: notes || 'Verification package initiated with secure candidate consent link.'
    }
  });

  if (candidateId) {
    await prisma.recruitmentCandidate.updateMany({
      where: { id: candidateId },
      data: { stage: 'Screening' }
    }).catch(() => null);
  } else if (candidateName) {
    await prisma.recruitmentCandidate.updateMany({
      where: { name: candidateName },
      data: { stage: 'Screening' }
    }).catch(() => null);
  }

  res.status(201).json(formatScreening(created));
});

router.put('/screening/:id/status', async (req, res) => {
  const existing = await prisma.backgroundScreening.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Screening not found' });
  const { status, notes } = req.body;
  const updated = await prisma.backgroundScreening.update({
    where: { id: req.params.id },
    data: {
      ...(status ? { status } : {}),
      ...(notes ? { notes } : {}),
      ...(status === 'Verified' ? { completedDate: new Date().toISOString().split('T')[0] } : {})
    }
  });
  res.json(formatScreening(updated));
});

// ==========================================
// 6. OFFER LETTER ROUTES
// ==========================================

router.get('/offers', async (req, res) => {
  const rows = await prisma.offerLetter.findMany();
  res.json(rows);
});

router.post('/offers', async (req, res) => {
  const { candidateId, candidateName, requisitionId, positionTitle, department, hiringManager, baseSalary, signOnBonus, annualBonusPercentage, equityShares, startDate, expirationDate, benefitsSummary } = req.body;
  const count = await prisma.offerLetter.count();
  const created = await prisma.offerLetter.create({
    data: {
      id: `OFF-2026-${String(count + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`,
      candidateId: candidateId || 'CAN-NEW',
      candidateName: candidateName || 'Candidate',
      requisitionId: requisitionId || 'REQ-2026-001',
      positionTitle: positionTitle || 'Role',
      department: department || 'Engineering',
      hiringManager: hiringManager || 'HR Manager',
      baseSalary: Number(baseSalary) || 120000,
      signOnBonus: Number(signOnBonus) || 0,
      annualBonusPercentage: Number(annualBonusPercentage) || 10,
      equityShares: Number(equityShares) || 5000,
      startDate: startDate || '2026-11-01',
      expirationDate: expirationDate || '2026-10-15',
      status: 'Sent',
      benefitsSummary: benefitsSummary || 'Comprehensive Healthcare, 401(k) Match, Unlimited PTO, Equity Options.',
      createdDate: new Date().toISOString().split('T')[0],
      eSignatureTrackingId: `DS-${Math.floor(1000000 + Math.random() * 9000000)}`
    }
  });

  if (candidateId) {
    await prisma.recruitmentCandidate.updateMany({ where: { id: candidateId }, data: { stage: 'Offer' } }).catch(() => null);
  } else if (candidateName) {
    await prisma.recruitmentCandidate.updateMany({ where: { name: candidateName }, data: { stage: 'Offer' } }).catch(() => null);
  }

  res.status(201).json(created);
});

router.put('/offers/:id/status', async (req, res) => {
  const existing = await prisma.offerLetter.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Offer not found' });
  const { status } = req.body;
  const updated = await prisma.offerLetter.update({
    where: { id: req.params.id },
    data: {
      status,
      ...(status === 'Accepted' ? { signedDate: new Date().toISOString().split('T')[0] } : {})
    }
  });
  if (status === 'Accepted') {
    await prisma.recruitmentCandidate.updateMany({
      where: { id: existing.candidateId },
      data: { stage: 'Hired' }
    }).catch(() => null);
  }
  res.json(updated);
});

// ==========================================
// 7. HIRING WORKFLOW (ATS STAGES)
// ==========================================

router.get('/workflow', async (req, res) => {
  const rows = await prisma.recruitmentCandidate.findMany({ orderBy: { createdAt: 'desc' } });
  res.json({
    stages: ['Sourced', 'Applied', 'Screened', 'Interview', 'Screening', 'Offer', 'Hired'],
    candidates: rows.map(formatCandidate)
  });
});

router.put('/workflow/:id/stage', async (req, res) => {
  const existing = await prisma.recruitmentCandidate.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Candidate not found' });
  const { stage } = req.body;
  const updated = await prisma.recruitmentCandidate.update({
    where: { id: req.params.id },
    data: { stage }
  });
  res.json(formatCandidate(updated));
});

// ==========================================
// 8. ADVANCED ANALYTICS
// ==========================================

router.get('/analytics', async (req, res) => {
  await ensureChannelsSeeded();
  const [requisitions, candidates, offerLetters, sourcingChannels] = await Promise.all([
    prisma.recruitmentRequisition.findMany(),
    prisma.recruitmentCandidate.findMany(),
    prisma.offerLetter.findMany(),
    prisma.sourcingChannel.findMany()
  ]);

  const totalRequisitions = requisitions.length;
  const openRequisitions = requisitions.filter(r => r.status === 'Approved' && r.filledCount < r.positionsCount).length;
  const totalCandidates = candidates.length;
  const hiredCandidates = candidates.filter(c => c.stage === 'Hired').length;
  const offersExtended = offerLetters.length;
  const offersAccepted = offerLetters.filter(o => o.status === 'Accepted').length;

  res.json({
    summary: {
      timeToHireAvgDays: 0,
      costPerHireAvg: 0,
      openRequisitions,
      totalRequisitions,
      totalCandidates,
      inPipeline: candidates.filter(c => c.stage !== 'Hired').length,
      offersExtended,
      offersAccepted,
      offerAcceptanceRate: offersExtended > 0 ? Math.round((offersAccepted / offersExtended) * 100) : 0,
      fillRatePercentage: totalRequisitions > 0 ? Math.round((hiredCandidates / totalRequisitions) * 100) : 0
    },
    funnel: [
      { stage: 'Sourced', count: candidates.filter(c => c.stage === 'Sourced').length, conversion: 0 },
      { stage: 'Applied', count: candidates.filter(c => c.stage === 'Applied').length, conversion: 0 },
      { stage: 'Screened', count: candidates.filter(c => c.stage === 'Screened').length, conversion: 0 },
      { stage: 'Interviews', count: candidates.filter(c => c.stage === 'Interview').length, conversion: 0 },
      { stage: 'Background Screening', count: candidates.filter(c => c.stage === 'Screening').length, conversion: 0 },
      { stage: 'Offers Extended', count: candidates.filter(c => c.stage === 'Offer').length, conversion: 0 },
      { stage: 'Hired & Onboarded', count: hiredCandidates, conversion: 0 }
    ],
    timeToHireByDepartment: [
      { department: 'Engineering', avgDays: 0 },
      { department: 'Sales', avgDays: 0 },
      { department: 'Marketing', avgDays: 0 },
      { department: 'Product', avgDays: 0 },
      { department: 'Finance', avgDays: 0 }
    ],
    channelPerformance: sourcingChannels.map(sc => ({
      channel: sc.name,
      leads: sc.candidatesCount,
      hires: sc.hiredCount,
      cost: sc.costSpent,
      costPerHire: sc.hiredCount > 0 ? Math.round(sc.costSpent / sc.hiredCount) : 0,
      efficiency: sc.efficiencyScore
    })),
    monthlyHiringVelocity: [
      { month: 'Apr', target: 0, actual: 0 },
      { month: 'May', target: 0, actual: 0 },
      { month: 'Jun', target: 0, actual: 0 },
      { month: 'Jul', target: 0, actual: 0 },
      { month: 'Aug', target: 0, actual: 0 },
      { month: 'Sep', target: 0, actual: 0 }
    ]
  });
});

// Candidates CRUD
router.put('/sourcing/candidates/:id', async (req, res) => {
  const existing = await prisma.recruitmentCandidate.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Candidate not found' });
  const { name, email, phone, currentRole, currentCompany, experienceYears, skills, stage, statusNote, resumeSummary } = req.body;
  const updated = await prisma.recruitmentCandidate.update({
    where: { id: req.params.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(email !== undefined ? { email } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(currentRole !== undefined ? { currentRole } : {}),
      ...(currentCompany !== undefined ? { currentCompany } : {}),
      ...(experienceYears !== undefined ? { experienceYears: Number(experienceYears) } : {}),
      ...(skills !== undefined ? { skillsJson: JSON.stringify(Array.isArray(skills) ? skills : String(skills).split(',').map(s => s.trim()).filter(Boolean)) } : {}),
      ...(stage !== undefined ? { stage } : {}),
      ...(statusNote !== undefined ? { statusNote } : {}),
      ...(resumeSummary !== undefined ? { resumeSummary } : {})
    }
  });
  res.json(formatCandidate(updated));
});

router.delete('/sourcing/candidates/:id', async (req, res) => {
  await prisma.recruitmentCandidate.deleteMany({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Candidate deleted' });
});

// Campaigns CRUD
router.put('/sourcing/campaigns/:id', async (req, res) => {
  const existing = await prisma.sourcingCampaign.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Campaign not found' });
  const { name, status, budget, spent, leadsGenerated, qualifiedLeads, channels } = req.body;
  const updated = await prisma.sourcingCampaign.update({
    where: { id: req.params.id },
    data: {
      ...(name !== undefined ? { name } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(budget !== undefined ? { budget: Number(budget) } : {}),
      ...(spent !== undefined ? { spent: Number(spent) } : {}),
      ...(leadsGenerated !== undefined ? { leadsGenerated: Number(leadsGenerated) } : {}),
      ...(qualifiedLeads !== undefined ? { qualifiedLeads: Number(qualifiedLeads) } : {}),
      ...(channels !== undefined ? { channelsJson: JSON.stringify(channels) } : {})
    }
  });
  res.json(formatCampaign(updated));
});

router.delete('/sourcing/campaigns/:id', async (req, res) => {
  await prisma.sourcingCampaign.deleteMany({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Campaign deleted' });
});

// Offers CRUD
router.put('/offers/:id', async (req, res) => {
  const existing = await prisma.offerLetter.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Offer not found' });
  const { positionTitle, department, baseSalary, signOnBonus, equityShares, startDate, expirationDate, status, benefitsSummary } = req.body;
  const updated = await prisma.offerLetter.update({
    where: { id: req.params.id },
    data: {
      ...(positionTitle !== undefined ? { positionTitle } : {}),
      ...(department !== undefined ? { department } : {}),
      ...(baseSalary !== undefined ? { baseSalary: Number(baseSalary) } : {}),
      ...(signOnBonus !== undefined ? { signOnBonus: Number(signOnBonus) } : {}),
      ...(equityShares !== undefined ? { equityShares: Number(equityShares) } : {}),
      ...(startDate !== undefined ? { startDate } : {}),
      ...(expirationDate !== undefined ? { expirationDate } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(benefitsSummary !== undefined ? { benefitsSummary } : {})
    }
  });
  res.json(updated);
});

router.delete('/offers/:id', async (req, res) => {
  await prisma.offerLetter.deleteMany({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Offer deleted' });
});

// Communication Templates CRUD
router.post('/communications/templates', async (req, res) => {
  const count = await prisma.communicationTemplate.count();
  const { title, type, subject, body } = req.body;
  const created = await prisma.communicationTemplate.create({
    data: {
      id: `TPL-${count + 1}-${Date.now().toString().slice(-3)}`,
      title: title || 'New Custom Template',
      type: type || 'Interview Invitation',
      subject: subject || '',
      body: body || ''
    }
  });
  res.status(201).json(created);
});

router.put('/communications/templates/:id', async (req, res) => {
  const existing = await prisma.communicationTemplate.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Template not found' });
  const { title, type, subject, body } = req.body;
  const updated = await prisma.communicationTemplate.update({
    where: { id: req.params.id },
    data: {
      ...(title !== undefined ? { title } : {}),
      ...(type !== undefined ? { type } : {}),
      ...(subject !== undefined ? { subject } : {}),
      ...(body !== undefined ? { body } : {})
    }
  });
  res.json(updated);
});

router.delete('/communications/templates/:id', async (req, res) => {
  await prisma.communicationTemplate.deleteMany({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Template deleted' });
});

router.delete('/communications/:id', async (req, res) => {
  await prisma.candidateCommunication.deleteMany({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Communication deleted' });
});

// Background Screening CRUD
router.put('/screening/:id', async (req, res) => {
  const existing = await prisma.backgroundScreening.findUnique({ where: { id: req.params.id } });
  if (!existing) return res.status(404).json({ error: 'Screening not found' });
  const { status, notes, packageType, provider, checks } = req.body;
  const updated = await prisma.backgroundScreening.update({
    where: { id: req.params.id },
    data: {
      ...(status !== undefined ? { status } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(packageType !== undefined ? { packageType } : {}),
      ...(provider !== undefined ? { provider } : {}),
      ...(checks !== undefined ? { checksJson: JSON.stringify(checks) } : {})
    }
  });
  res.json(formatScreening(updated));
});

router.delete('/screening/:id', async (req, res) => {
  await prisma.backgroundScreening.deleteMany({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Screening record deleted' });
});

export default router;
