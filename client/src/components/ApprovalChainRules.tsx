import { useEffect, useState } from 'react';
import axios from 'axios';
import { GitBranch, Plus, Trash2, Save } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || '';

interface ChainRule {
  id: string;
  tenantId: string | null;
  entityType: string;
  minAmount: number;
  steps: string[];
  isActive: boolean;
}

interface RulesResponse {
  entityTypes: string[];
  defaults: Record<string, string[]>;
  canEditGlobal: boolean;
  rules: ChainRule[];
}

const APPROVER_ROLES = ['Manager', 'HR', 'Finance', 'Sales', 'Module Admin', 'Super Admin'];

/**
 * Admin editor for approval chains (/api/admin/approval-rules).
 * Each rule: requests of a type with amount >= minAmount go through these roles, in order.
 */
export default function ApprovalChainRules() {
  const [data, setData] = useState<RulesResponse | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { minAmount: number; steps: string[]; isActive: boolean }>>({});
  const [form, setForm] = useState({ entityType: 'Expense', minAmount: 0, steps: ['Manager', 'Finance'], scope: 'tenant' });
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = async () => {
    try {
      const res = await axios.get<RulesResponse>(`${API_BASE}/api/admin/approval-rules`);
      setData(res.data);
      setDrafts(Object.fromEntries(res.data.rules.map(r => [r.id, { minAmount: r.minAmount, steps: r.steps, isActive: r.isActive }])));
    } catch (err: any) {
      setMessage({ kind: 'error', text: err?.response?.data?.error || 'Could not load approval rules.' });
    }
  };

  useEffect(() => {
    load();
  }, []);

  const flash = (kind: 'ok' | 'error', text: string) => {
    setMessage({ kind, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const errorText = (err: any) => err?.response?.data?.error || err?.response?.data?.message || 'Request failed.';

  const saveRule = async (rule: ChainRule) => {
    const draft = drafts[rule.id];
    try {
      await axios.put(`${API_BASE}/api/admin/approval-rules/${rule.id}`, { entityType: rule.entityType, ...draft });
      flash('ok', `${rule.entityType} rule saved.`);
      load();
    } catch (err) {
      flash('error', errorText(err));
    }
  };

  const deleteRule = async (rule: ChainRule) => {
    if (!window.confirm(`Delete the ${rule.entityType} rule for amounts from ${rule.minAmount}?`)) return;
    try {
      await axios.delete(`${API_BASE}/api/admin/approval-rules/${rule.id}`);
      flash('ok', 'Rule deleted. The built-in default applies if no other rule matches.');
      load();
    } catch (err) {
      flash('error', errorText(err));
    }
  };

  const createRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE}/api/admin/approval-rules`, form);
      flash('ok', 'Rule added.');
      load();
    } catch (err) {
      flash('error', errorText(err));
    }
  };

  const canEdit = (rule: ChainRule) => rule.tenantId !== null || !!data?.canEditGlobal;

  const StepsEditor = ({ steps, onChange, disabled }: { steps: string[]; onChange: (s: string[]) => void; disabled?: boolean }) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {steps.map((step, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <span className="text-gray-400">→</span>}
          <select
            disabled={disabled}
            value={step}
            onChange={e => onChange(steps.map((s, j) => (j === i ? e.target.value : s)))}
            className="border border-gray-200 rounded-md px-1.5 py-1 text-xs bg-white disabled:bg-gray-50"
          >
            {APPROVER_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          {!disabled && steps.length > 1 && (
            <button type="button" aria-label="Remove step" onClick={() => onChange(steps.filter((_, j) => j !== i))} className="text-gray-400 hover:text-red-600 text-xs px-1">×</button>
          )}
        </span>
      ))}
      {!disabled && steps.length < 10 && (
        <button type="button" onClick={() => onChange([...steps, 'Super Admin'])} className="text-xs font-bold text-blue-600 hover:underline ml-1">+ step</button>
      )}
    </div>
  );

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
      <div className="p-5 border-b border-gray-100">
        <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-blue-600" /> Approval Chains
        </h3>
        <p className="text-xs text-gray-500 mt-0.5">
          Who approves each kind of request, in order. For a request, the rule with the highest "from amount" at or below its amount applies;
          your company's rules take priority over global ones. Without a matching rule, the built-in default is used.
        </p>
        {message && (
          <p role="status" className={`mt-2 text-xs font-bold ${message.kind === 'ok' ? 'text-emerald-700' : 'text-red-600'}`}>{message.text}</p>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-black uppercase text-gray-500">
              <th className="py-3 px-4">Request type</th>
              <th className="py-3 px-3">From amount (₹)</th>
              <th className="py-3 px-3">Approvers, in order</th>
              <th className="py-3 px-3">Applies to</th>
              <th className="py-3 px-3">Active</th>
              <th className="py-3 px-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data?.rules.map(rule => {
              const draft = drafts[rule.id] ?? { minAmount: rule.minAmount, steps: rule.steps, isActive: rule.isActive };
              const editable = canEdit(rule);
              const setDraft = (patch: Partial<typeof draft>) => setDrafts(d => ({ ...d, [rule.id]: { ...draft, ...patch } }));
              return (
                <tr key={rule.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-bold text-gray-900">{rule.entityType}</td>
                  <td className="py-3 px-3">
                    <input
                      type="number" min={0} disabled={!editable} value={draft.minAmount}
                      onChange={e => setDraft({ minAmount: Number(e.target.value) })}
                      className="w-28 border border-gray-200 rounded-md px-2 py-1 disabled:bg-gray-50"
                    />
                  </td>
                  <td className="py-3 px-3"><StepsEditor steps={draft.steps} disabled={!editable} onChange={steps => setDraft({ steps })} /></td>
                  <td className="py-3 px-3 text-gray-600">{rule.tenantId ? 'This company' : 'All companies'}</td>
                  <td className="py-3 px-3">
                    <input type="checkbox" disabled={!editable} checked={draft.isActive} onChange={e => setDraft({ isActive: e.target.checked })} aria-label="Active" />
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {editable ? (
                      <div className="flex gap-2">
                        <button onClick={() => saveRule(rule)} className="flex items-center gap-1 px-2 py-1 bg-blue-600 text-white rounded-md font-bold hover:bg-blue-700"><Save className="w-3 h-3" /> Save</button>
                        <button onClick={() => deleteRule(rule)} aria-label="Delete rule" className="p-1 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <span className="text-gray-400">Platform admin only</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {data && data.rules.length === 0 && (
              <tr><td colSpan={6} className="py-6 px-4 text-center text-gray-500">No rules yet. Built-in defaults apply.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={createRule} className="p-5 border-t border-gray-100 bg-gray-50/60 flex flex-wrap items-end gap-3 text-xs">
        <label className="flex flex-col gap-1 font-bold text-gray-600">
          Request type
          <select value={form.entityType} onChange={e => setForm({ ...form, entityType: e.target.value })} className="border border-gray-200 rounded-md px-2 py-1.5 bg-white font-normal">
            {(data?.entityTypes ?? []).filter(t => t !== 'UserRegistration').map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 font-bold text-gray-600">
          From amount (₹)
          <input type="number" min={0} value={form.minAmount} onChange={e => setForm({ ...form, minAmount: Number(e.target.value) })} className="w-28 border border-gray-200 rounded-md px-2 py-1.5 font-normal" />
        </label>
        <div className="flex flex-col gap-1 font-bold text-gray-600">
          Approvers
          <StepsEditor steps={form.steps} onChange={steps => setForm({ ...form, steps })} />
        </div>
        {data?.canEditGlobal && (
          <label className="flex flex-col gap-1 font-bold text-gray-600">
            Applies to
            <select value={form.scope} onChange={e => setForm({ ...form, scope: e.target.value })} className="border border-gray-200 rounded-md px-2 py-1.5 bg-white font-normal">
              <option value="tenant">This company</option>
              <option value="global">All companies</option>
            </select>
          </label>
        )}
        <button type="submit" className="flex items-center gap-1 px-3 py-2 bg-gray-900 text-white rounded-lg font-bold hover:bg-black">
          <Plus className="w-3.5 h-3.5" /> Add rule
        </button>
      </form>
    </div>
  );
}
