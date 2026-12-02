import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { Bot, Send, User, Sparkles, Building2, Briefcase, Terminal, Play, Cpu, Settings2 } from 'lucide-react';
import OSNavigation from '../../components/OSNavigation';

type ProviderId = 'auto' | 'gemini' | 'openai' | 'claude' | 'ollama';

export default function AIAssistant() {
  const location = useLocation();
  const initialTab = new URLSearchParams(location.search).get('tab') === 'agents' ? 'agents' : 'sales';
  const [activeTab, setActiveTab] = useState<'sales' | 'hr' | 'manager' | 'agents'>(initialTab);

  // Multi-provider AI Engine Config
  const [provider, setProvider] = useState<ProviderId>('auto');
  const [model, setModel] = useState<string>('');
  const [apiKeyOverride, setApiKeyOverride] = useState<string>('');
  const [ollamaHost, setOllamaHost] = useState<string>('http://127.0.0.1:11434');
  const [showSettings, setShowSettings] = useState(false);
  const [aiStatus, setAiStatus] = useState<any>(null);
  const [isSending, setIsSending] = useState(false);

  const [messages, setMessages] = useState<{ role: string; content: string; meta?: string }[]>([
    { role: 'ai', content: 'Hello! I am your Athena AI Copilot connected to Gemini, OpenAI, Claude, and Local Ollama + live Business OS telemetry. How can I help today?' }
  ]);
  const [input, setInput] = useState('');

  // MCP / Agent Console State
  const [agentCommand, setAgentCommand] = useState('');
  const [agentLogs, setAgentLogs] = useState<string[]>([
    'Initialize Multi-Provider AI Engine [Gemini / OpenAI / Claude / Local Ollama]',
    'Agent: "Codebase & Prisma ERP telemetry ready for MCP tool orchestration."'
  ]);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab');
    if (t === 'agents' || t === 'sales' || t === 'hr' || t === 'manager') setActiveTab(t);
  }, [location.search]);

  useEffect(() => {
    axios.get('/api/ai/status')
      .then(res => setAiStatus(res.data))
      .catch(() => null);
  }, []);

  const availableModels: string[] =
    provider !== 'auto' && aiStatus?.providers?.[provider]?.models
      ? aiStatus.providers[provider].models
      : [];

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;

    const userMsg = input.trim();
    const nextHistory = messages
      .filter(m => m.content)
      .slice(-8)
      .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.content }));

    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setInput('');
    setIsSending(true);

    try {
      const res = await axios.post('/api/ai/chat', {
        message: userMsg,
        mode: activeTab === 'agents' ? 'manager' : activeTab,
        history: nextHistory,
        provider,
        model: model || undefined,
        apiKey: apiKeyOverride || undefined,
        ollamaHost: ollamaHost || undefined
      });
      const badge = `${res.data.provider} • ${res.data.model}${res.data.live ? ' (Live LLM)' : ' (Telemetry Fallback)'}`;
      setMessages(prev => [...prev, { role: 'ai', content: res.data.reply, meta: badge }]);
    } catch (err: any) {
      setMessages(prev => [...prev, { role: 'ai', content: `Error reaching AI service: ${err?.message || 'Unknown error'}` }]);
    } finally {
      setIsSending(false);
    }
  };

  const handleRunAgentCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentCommand.trim() || isSending) return;
    const cmd = agentCommand.trim();
    setAgentLogs(prev => [...prev, `> ${cmd}`, `Dispatching via provider=${provider}...`]);
    setAgentCommand('');
    setIsSending(true);

    try {
      const res = await axios.post('/api/ai/agent', {
        command: cmd,
        provider,
        model: model || undefined,
        apiKey: apiKeyOverride || undefined,
        ollamaHost: ollamaHost || undefined
      });
      const trace: string[] = res.data.toolTrace || [];
      setAgentLogs(prev => [
        ...prev,
        ...trace,
        `[${res.data.provider} / ${res.data.model}] ${res.data.reply}`
      ]);
    } catch (err: any) {
      setAgentLogs(prev => [...prev, `Error: ${err?.message || 'MCP agent request failed'}`]);
    } finally {
      setIsSending(false);
    }
  };

  const switchTab = (tab: 'sales' | 'hr' | 'manager' | 'agents') => {
    setActiveTab(tab);
    if (tab !== 'agents') {
      setMessages([{
        role: 'ai',
        content: tab === 'sales'
          ? 'Hello! I am your AI Sales Assistant backed by live CRM telemetry. Ask me about leads, deals, or follow-ups.'
          : tab === 'hr'
          ? 'Hi! I am your AI HR Assistant backed by live HR metrics. Ask me about staffing, leaves, payroll, or policies.'
          : 'Welcome! I am your AI Management Copilot. Ask me to audit tickets, revenue pipeline, or operational metrics.'
      }]);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <OSNavigation />
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center">
            <Sparkles className="w-6 h-6 mr-2 text-purple-600" /> Unified AI Business Engine & MCP Agents
          </h2>
          <p className="text-gray-500 text-sm mt-1">
            TypeScript multi-provider AI engine supporting Gemini, OpenAI, Claude & Local Ollama with live Prisma telemetry.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs">
            <Cpu className="w-3.5 h-3.5 text-purple-600" />
            <select
              value={provider}
              onChange={e => { setProvider(e.target.value as ProviderId); setModel(''); }}
              className="font-bold text-gray-700 bg-transparent focus:outline-none"
              aria-label="AI Provider"
            >
              <option value="auto">Auto Provider</option>
              <option value="gemini">Google Gemini (@google/genai)</option>
              <option value="openai">OpenAI (GPT)</option>
              <option value="claude">Anthropic Claude</option>
              <option value="ollama">Local Ollama</option>
            </select>
          </div>
          {availableModels.length > 0 && (
            <select
              value={model}
              onChange={e => setModel(e.target.value)}
              className="bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-gray-700"
              aria-label="AI Model"
            >
              <option value="">Default ({aiStatus?.providers?.[provider]?.defaultModel})</option>
              {availableModels.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          )}
          <button
            type="button"
            onClick={() => setShowSettings(s => !s)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 ${showSettings ? 'bg-purple-50 border-purple-300 text-purple-700' : 'bg-white border-gray-200 text-gray-600'}`}
          >
            <Settings2 className="w-3.5 h-3.5" /> Engine Keys
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="bg-white border border-purple-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap gap-2 text-[11px]">
            {aiStatus?.providers && Object.entries(aiStatus.providers).map(([k, p]: [string, any]) => (
              <span
                key={k}
                className={`px-2.5 py-1 rounded-full font-bold border ${p.configured ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-gray-50 text-gray-500 border-gray-200'}`}
              >
                {p.label}: {p.configured ? 'Configured' : 'Not Configured'}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-gray-600 mb-1">Session API Key Override (Optional if set in .env)</label>
              <input
                type="password"
                value={apiKeyOverride}
                onChange={e => setApiKeyOverride(e.target.value)}
                placeholder="Paste Gemini / OpenAI / Anthropic key for this session..."
                className="w-full px-3 py-2 border border-gray-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-600 mb-1">Local Ollama URL</label>
              <input
                type="text"
                value={ollamaHost}
                onChange={e => setOllamaHost(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap bg-gray-100 p-1 rounded-xl gap-1 w-fit">
        <button onClick={() => switchTab('sales')} className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center ${activeTab === 'sales' ? 'bg-white shadow-xs text-blue-600' : 'text-gray-600'}`}>
          <Briefcase className="w-4 h-4 mr-1.5" /> Sales AI
        </button>
        <button onClick={() => switchTab('hr')} className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center ${activeTab === 'hr' ? 'bg-white shadow-xs text-green-600' : 'text-gray-600'}`}>
          <User className="w-4 h-4 mr-1.5" /> Employee AI
        </button>
        <button onClick={() => switchTab('manager')} className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center ${activeTab === 'manager' ? 'bg-white shadow-xs text-purple-600' : 'text-gray-600'}`}>
          <Building2 className="w-4 h-4 mr-1.5" /> Manager AI
        </button>
        <button onClick={() => switchTab('agents')} className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors flex items-center ${activeTab === 'agents' ? 'bg-slate-900 shadow-xs text-emerald-400' : 'text-gray-600'}`}>
          <Terminal className="w-4 h-4 mr-1.5" /> AI Agents & MCP
        </button>
      </div>

      {activeTab === 'agents' ? (
        <div className="bg-slate-900 text-slate-200 rounded-2xl p-6 space-y-4 shadow-lg border border-slate-800">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Bot className="w-5 h-5 text-emerald-400" /> Autonomous MCP Agent Terminal
            </div>
            <span className="text-[11px] bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full font-mono uppercase">
              {provider} ENGINE
            </span>
          </div>
          <div className="bg-slate-950 rounded-xl p-4 font-mono text-xs h-72 overflow-y-auto space-y-2 whitespace-pre-wrap">
            {agentLogs.map((log, i) => (
              <div key={i} className={log.startsWith('Tool Call') || log.startsWith('Initialize') ? 'text-emerald-400' : log.startsWith('>') ? 'text-amber-300' : 'text-slate-300'}>
                {log}
              </div>
            ))}
          </div>
          <form onSubmit={handleRunAgentCommand} className="flex gap-2">
            <input
              type="text"
              value={agentCommand}
              onChange={(e) => setAgentCommand(e.target.value)}
              placeholder="Dispatch an MCP agent task (e.g. Audit open SLA tickets & summarize leads)..."
              className="flex-1 px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button type="submit" disabled={isSending} className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold rounded-xl text-xs flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5" /> {isSending ? 'Running...' : 'Execute'}
            </button>
          </form>
        </div>
      ) : (
        <div className="min-h-[520px] bg-white rounded-2xl shadow-sm border border-gray-200 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`flex max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${msg.role === 'user' ? 'bg-blue-600 ml-3' : 'bg-purple-600 mr-3'}`}>
                    {msg.role === 'user' ? <User className="w-4 h-4 text-white" /> : <Bot className="w-5 h-5 text-white" />}
                  </div>
                  <div className={`p-4 rounded-2xl shadow-sm text-sm leading-relaxed whitespace-pre-wrap ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white text-gray-800 border border-gray-100 rounded-tl-none'}`}>
                    {msg.content}
                    {msg.meta && (
                      <div className="mt-2 pt-1.5 border-t border-gray-100 text-[10px] font-semibold text-purple-600">
                        {msg.meta}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSend} className="p-4 bg-white border-t border-gray-200 flex items-center space-x-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask ${activeTab === 'sales' ? 'Sales' : activeTab === 'hr' ? 'HR' : 'Management'} AI a question...`}
              className="flex-1 px-4 py-3 bg-gray-100 border-transparent focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-200 rounded-xl text-sm transition-all"
            />
            <button type="submit" disabled={isSending} className="p-3 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white rounded-xl shadow-sm transition-colors">
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
