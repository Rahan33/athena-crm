import { Router } from 'express';
import { prisma } from './db';
import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { Ollama } from 'ollama';

const router = Router();

export type AIProviderId = 'auto' | 'gemini' | 'openai' | 'claude' | 'ollama';

export interface AIChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AICompletionOptions {
  prompt: string;
  systemPrompt?: string;
  history?: AIChatMessage[];
  provider?: AIProviderId;
  model?: string;
  apiKey?: string;
  ollamaHost?: string;
  jsonMode?: boolean;
}

export interface AICompletionResult {
  text: string;
  provider: string;
  model: string;
  live: boolean;
  warning?: string;
}

const DEFAULT_MODELS: Record<'gemini' | 'openai' | 'claude' | 'ollama', string> = {
  gemini: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  openai: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  claude: process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-latest',
  ollama: process.env.OLLAMA_MODEL || 'llama3.2'
};

const DEFAULT_OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';

function originOf(raw: string): string | null {
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

// Ollama hosts the server may call: OLLAMA_HOST plus the comma-separated AI_ALLOWED_OLLAMA_HOSTS.
const ALLOWED_OLLAMA_ORIGINS = new Set(
  [DEFAULT_OLLAMA_HOST, ...(process.env.AI_ALLOWED_OLLAMA_HOSTS || '').split(',')]
    .map(h => h.trim())
    .filter(Boolean)
    .map(originOf)
    .filter((o): o is string => Boolean(o))
);

/**
 * A host sent by the browser is only used when it is on the server's allowlist.
 * Otherwise the server would make requests to any address a user typed in (SSRF).
 */
export function resolveOllamaHost(requested?: string): string {
  if (!requested) return DEFAULT_OLLAMA_HOST;
  const origin = originOf(requested);
  return origin && ALLOWED_OLLAMA_ORIGINS.has(origin) ? origin : DEFAULT_OLLAMA_HOST;
}

async function listOllamaModels(host?: string): Promise<string[]> {
  const targetHost = resolveOllamaHost(host);
  try {
    const client = new Ollama({ host: targetHost });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 900);
    try {
      const list = await Promise.race([
        client.list(),
        new Promise<null>((_, reject) => {
          controller.signal.addEventListener('abort', () => reject(new Error('Ollama timeout')));
        })
      ]);
      clearTimeout(timer);
      return (list?.models || []).map((m: any) => m.name);
    } catch {
      clearTimeout(timer);
      return [];
    }
  } catch {
    return [];
  }
}

export async function getAIStatus(ollamaHost?: string) {
  const ollamaModels = await listOllamaModels(ollamaHost);
  return {
    defaultProvider: (process.env.AI_PROVIDER as AIProviderId) || 'auto',
    providers: {
      gemini: {
        label: 'Google Gemini (@google/genai)',
        configured: Boolean(process.env.GEMINI_API_KEY),
        defaultModel: DEFAULT_MODELS.gemini,
        models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash']
      },
      openai: {
        label: 'OpenAI (openai)',
        configured: Boolean(process.env.OPENAI_API_KEY),
        defaultModel: DEFAULT_MODELS.openai,
        models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini']
      },
      claude: {
        label: 'Anthropic Claude (@anthropic-ai/sdk)',
        configured: Boolean(process.env.ANTHROPIC_API_KEY),
        defaultModel: DEFAULT_MODELS.claude,
        models: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest', 'claude-sonnet-4-20250514']
      },
      ollama: {
        label: 'Local Ollama (ollama)',
        configured: ollamaModels.length > 0,
        host: resolveOllamaHost(ollamaHost),
        defaultModel: ollamaModels[0] || DEFAULT_MODELS.ollama,
        models: ollamaModels.length > 0 ? ollamaModels : ['llama3.2', 'qwen2.5:7b', 'mistral']
      }
    }
  };
}

export async function buildLiveBusinessContext() {
  const [
    usersCount,
    leadsCount,
    customersCount,
    openTicketsCount,
    productsCount,
    dealsCount,
    candidatesCount,
    requisitionsCount,
    recentLeads,
    recentTickets
  ] = await Promise.all([
    prisma.user.count().catch(() => 0),
    prisma.lead.count().catch(() => 0),
    prisma.customer.count().catch(() => 0),
    prisma.supportTicket.count({ where: { status: { notIn: ['Resolved', 'Closed'] } } }).catch(() => 0),
    prisma.product.count().catch(() => 0),
    prisma.crmDeal.count().catch(() => 0),
    prisma.recruitmentCandidate.count().catch(() => 0),
    prisma.recruitmentRequisition.count().catch(() => 0),
    prisma.lead.findMany({ take: 5, orderBy: { createdAt: 'desc' }, select: { name: true, company: true, status: true } }).catch(() => []),
    prisma.supportTicket.findMany({ take: 5, orderBy: { createdAt: 'desc' }, select: { ticketNumber: true, subject: true, priority: true, status: true } }).catch(() => [])
  ]);

  return {
    metrics: {
      employees: usersCount,
      leads: leadsCount,
      customers: customersCount,
      openTickets: openTicketsCount,
      productsInCatalog: productsCount,
      activeDeals: dealsCount,
      candidatesInPipeline: candidatesCount,
      jobRequisitions: requisitionsCount
    },
    recentLeads,
    recentTickets
  };
}

async function resolveTargetProvider(requested?: AIProviderId, apiKey?: string, ollamaHost?: string): Promise<'gemini' | 'openai' | 'claude' | 'ollama' | null> {
  if (requested && requested !== 'auto') return requested;
  const envPref = process.env.AI_PROVIDER as AIProviderId | undefined;
  if (envPref && envPref !== 'auto') return envPref;
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.OPENAI_API_KEY) return 'openai';
  if (process.env.ANTHROPIC_API_KEY) return 'claude';
  if (apiKey) return 'gemini';
  const ollamaModels = await listOllamaModels(ollamaHost);
  if (ollamaModels.length > 0) return 'ollama';
  return null;
}

export async function generateAICompletion(opts: AICompletionOptions): Promise<AICompletionResult> {
  const provider = await resolveTargetProvider(opts.provider, opts.apiKey, opts.ollamaHost);
  const systemPrompt = opts.systemPrompt || 'You are Athena Business OS AI, a concise and practical enterprise assistant covering CRM, ERP, Finance, HR, Recruitment, and Support.';
  const history = (opts.history || []).filter(m => m.content && m.role !== 'system');

  if (!provider) {
    const ctx = await buildLiveBusinessContext();
    return {
      provider: 'athena-local-fallback',
      model: 'telemetry-rule-engine',
      live: false,
      warning: 'No LLM API key (GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY) or running Ollama daemon detected. Using live Business OS telemetry fallback.',
      text: `Live Business OS Summary (Employees: ${ctx.metrics.employees}, Leads: ${ctx.metrics.leads}, Customers: ${ctx.metrics.customers}, Deals: ${ctx.metrics.activeDeals}, Open Tickets: ${ctx.metrics.openTickets}, Products: ${ctx.metrics.productsInCatalog}). Response to "${opts.prompt.slice(0, 120)}": Connect a Gemini, OpenAI, Claude API key or start local Ollama for generative reasoning.`
    };
  }

  const targetModel = opts.model || DEFAULT_MODELS[provider];

  try {
    if (provider === 'gemini') {
      const key = opts.apiKey || process.env.GEMINI_API_KEY;
      if (!key) throw new Error('GEMINI_API_KEY is not set');
      const ai = new GoogleGenAI({ apiKey: key });
      const transcript = history.map(h => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content}`).join('\n');
      const fullPrompt = transcript ? `${transcript}\nUser: ${opts.prompt}` : opts.prompt;
      const response = await ai.models.generateContent({
        model: targetModel,
        contents: fullPrompt,
        config: {
          systemInstruction: systemPrompt,
          ...(opts.jsonMode ? { responseMimeType: 'application/json' } : {})
        }
      });
      return {
        text: response.text || '',
        provider: 'gemini',
        model: targetModel,
        live: true
      };
    }

    if (provider === 'openai') {
      const key = opts.apiKey || process.env.OPENAI_API_KEY;
      if (!key) throw new Error('OPENAI_API_KEY is not set');
      const client = new OpenAI({ apiKey: key });
      const completion = await client.chat.completions.create({
        model: targetModel,
        messages: [
          { role: 'system', content: systemPrompt },
          ...history.map(h => ({ role: h.role as 'user' | 'assistant', content: h.content })),
          { role: 'user', content: opts.prompt }
        ],
        ...(opts.jsonMode ? { response_format: { type: 'json_object' } } : {})
      });
      return {
        text: completion.choices[0]?.message?.content || '',
        provider: 'openai',
        model: targetModel,
        live: true
      };
    }

    if (provider === 'claude') {
      const key = opts.apiKey || process.env.ANTHROPIC_API_KEY;
      if (!key) throw new Error('ANTHROPIC_API_KEY is not set');
      const anthropic = new Anthropic({ apiKey: key });
      const msg = await anthropic.messages.create({
        model: targetModel,
        max_tokens: 1024,
        system: systemPrompt,
        messages: [
          ...history.map(h => ({ role: h.role as 'user' | 'assistant', content: h.content })),
          { role: 'user', content: opts.prompt }
        ]
      });
      const textBlock = msg.content.find((b: any) => b.type === 'text') as { text?: string } | undefined;
      return {
        text: textBlock?.text || '',
        provider: 'claude',
        model: targetModel,
        live: true
      };
    }

    // provider === 'ollama'
    const client = new Ollama({ host: resolveOllamaHost(opts.ollamaHost) });
    const res = await client.chat({
      model: targetModel,
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.map(h => ({ role: h.role, content: h.content })),
        { role: 'user', content: opts.prompt }
      ],
      ...(opts.jsonMode ? { format: 'json' } : {}),
      stream: false
    });
    return {
      text: res.message?.content || '',
      provider: 'ollama',
      model: targetModel,
      live: true
    };
  } catch (err: any) {
    const ctx = await buildLiveBusinessContext();
    return {
      provider,
      model: targetModel,
      live: false,
      warning: err?.message || `Failed calling ${provider}`,
      text: `[${provider} fallback — ${err?.message || 'unavailable'}] Live Business OS snapshot: ${ctx.metrics.employees} staff, ${ctx.metrics.leads} leads, ${ctx.metrics.activeDeals} deals, ${ctx.metrics.openTickets} open tickets.`
    };
  }
}

export async function parseResumeWithAI(input: {
  name?: string;
  email?: string;
  phone?: string;
  targetRole?: string;
  skills?: string[] | string;
  experienceYears?: number;
  education?: string;
  currentCompany?: string;
  summaryText?: string;
  rawResumeText?: string;
  provider?: AIProviderId;
  model?: string;
  apiKey?: string;
}) {
  const rawSkills = Array.isArray(input.skills)
    ? input.skills
    : (input.skills ? input.skills.split(',').map(s => s.trim()).filter(Boolean) : []);

  const resumeBlob = input.rawResumeText || input.summaryText || '';
  const targetRole = input.targetRole || 'Senior Full Stack Engineer';

  const result = await generateAICompletion({
    provider: input.provider || 'auto',
    model: input.model,
    apiKey: input.apiKey,
    jsonMode: true,
    systemPrompt: 'You are an expert ATS Resume Parser. Return strictly valid JSON with keys: name, email, phone, currentRole, currentCompany, experienceYears (number), education, skills (string[]), atsScore (integer 0-100), resumeSummary (string), strengths (string[]), recommendation (string).',
    prompt: `Parse and score this candidate for "${targetRole}":
Name: ${input.name || 'Unknown'}
Email: ${input.email || 'Unknown'}
Declared Experience Years: ${input.experienceYears ?? 'Unknown'}
Declared Skills: ${rawSkills.join(', ') || 'None specified'}
Resume Text / Summary:
${resumeBlob || 'Experienced technology and operations professional.'}`
  });

  if (result.live && result.text) {
    try {
      const cleaned = result.text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        parsed,
        aiMeta: { provider: result.provider, model: result.model, live: true }
      };
    } catch {
      // fall through to deterministic parser
    }
  }

  // Deterministic keyword extraction fallback when offline or unconfigured
  const knownSkillBank = [
    'React', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'GraphQL', 'Docker',
    'Kubernetes', 'PostgreSQL', 'SQL', 'Prisma', 'AWS', 'Tailwind', 'Express', 'Java', 'Go'
  ];
  const detectedFromText = knownSkillBank.filter(sk =>
    resumeBlob.toLowerCase().includes(sk.toLowerCase())
  );
  const mergedSkills = Array.from(new Set([...rawSkills, ...detectedFromText]));
  const finalSkills = mergedSkills.length > 0 ? mergedSkills : ['Communication', 'Operations', 'Problem Solving'];
  const exp = Number(input.experienceYears) || (resumeBlob.match(/(\d+)\+?\s*years?/i)?.[1] ? Number(resumeBlob.match(/(\d+)\+?\s*years?/i)![1]) : 4);
  const roleKeywords = targetRole.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const keywordHits = roleKeywords.filter(k => resumeBlob.toLowerCase().includes(k) || finalSkills.some(s => s.toLowerCase().includes(k))).length;
  const computedScore = Math.min(98, 70 + Math.min(18, finalSkills.length * 3) + Math.min(10, exp * 2) + keywordHits * 2);

  return {
    parsed: {
      name: input.name || 'Parsed Candidate',
      email: input.email || 'candidate@example.com',
      phone: input.phone || '+91 98000 00000',
      currentRole: targetRole,
      currentCompany: input.currentCompany || 'Previous Employer',
      experienceYears: exp,
      education: input.education || 'B.Tech / B.S. in Computer Science',
      skills: finalSkills,
      atsScore: computedScore,
      resumeSummary: resumeBlob || `Candidate with ${exp} years of experience aligned with ${targetRole}.`,
      strengths: finalSkills.slice(0, 3),
      recommendation: computedScore >= 85 ? 'Strong Match — Fast-track to Technical Panel' : 'Good Match — Schedule Recruiter Screen'
    },
    aiMeta: {
      provider: result.provider,
      model: result.model,
      live: false,
      warning: result.warning
    }
  };
}

router.get('/status', async (req, res) => {
  try {
    const status = await getAIStatus(typeof req.query.ollamaHost === 'string' ? req.query.ollamaHost : undefined);
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to inspect AI status' });
  }
});

router.post('/chat', async (req, res) => {
  try {
    const { message, mode = 'sales', history = [], provider = 'auto', model, apiKey, ollamaHost } = req.body;
    if (!message) return res.status(400).json({ error: 'message is required' });

    const ctx = await buildLiveBusinessContext();
    const roleGuides: Record<string, string> = {
      sales: 'You are the Athena Sales & CRM AI Copilot. Advise on lead conversion, deals pipeline, customer follow-ups, and revenue growth using the live telemetry below.',
      hr: 'You are the Athena HR & Employee Copilot. Advise on attendance, leave, statutory compliance, payroll, and people ops using the live telemetry below.',
      manager: 'You are the Athena Executive Manager AI Copilot. Advise on operational bottlenecks, open SLA tickets, workforce utilization, and inventory/ERP health using the live telemetry below.'
    };

    const systemPrompt = `${roleGuides[mode] || roleGuides.sales}\n\nLIVE DATABASE SNAPSHOT:\n${JSON.stringify(ctx, null, 2)}`;
    const completion = await generateAICompletion({
      prompt: message,
      systemPrompt,
      history,
      provider,
      model,
      apiKey,
      ollamaHost
    });

    res.json({
      reply: completion.text,
      provider: completion.provider,
      model: completion.model,
      live: completion.live,
      warning: completion.warning,
      telemetry: ctx.metrics
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'AI chat failed' });
  }
});

router.post('/agent', async (req, res) => {
  try {
    const { command, provider = 'auto', model, apiKey, ollamaHost } = req.body;
    if (!command) return res.status(400).json({ error: 'command is required' });

    const ctx = await buildLiveBusinessContext();
    const toolTrace = [
      `Tool Call: prisma.telemetry.snapshot() -> ${ctx.metrics.employees} employees, ${ctx.metrics.leads} leads, ${ctx.metrics.openTickets} open tickets`,
      `Tool Call: prisma.crm.inspect() -> ${ctx.metrics.activeDeals} deals, ${ctx.metrics.customers} customers`,
      `Tool Call: prisma.inventory.inspect() -> ${ctx.metrics.productsInCatalog} catalog SKUs`
    ];

    const completion = await generateAICompletion({
      provider,
      model,
      apiKey,
      ollamaHost,
      systemPrompt: `You are the Athena Autonomous Business OS MCP Agent. Execute operational reasoning against this live database snapshot and provide a crisp actionable response with bullet steps:\n${JSON.stringify(ctx, null, 2)}`,
      prompt: `Execute MCP Agent Command: ${command}`
    });

    res.json({
      command,
      toolTrace,
      reply: completion.text,
      provider: completion.provider,
      model: completion.model,
      live: completion.live,
      warning: completion.warning
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'MCP agent execution failed' });
  }
});

export default router;
