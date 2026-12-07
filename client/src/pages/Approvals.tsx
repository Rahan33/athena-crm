import { useState, useEffect } from 'react';
import { Check, X, Clock, ShieldAlert, CheckCircle2, ArrowRight, UserCheck, Shield } from 'lucide-react';

interface ApprovalStep {
  id: string;
  stepOrder: number;
  approverRole: string;
  approverName?: string;
  decision: string;
  comment?: string;
  decidedAt?: string;
}

interface ApprovalRequestItem {
  id: string;
  entityType: string;
  entityId: string;
  title: string;
  summary?: string;
  amount?: number | null;
  requesterId: string;
  requesterName: string;
  department?: string;
  currentStep: number;
  totalSteps: number;
  status: string;
  createdAt: string;
  steps: ApprovalStep[];
}

interface PendingUser {
  id: string;
  username: string;
  email: string;
  name: string;
  department: string;
  createdAt: string;
}

export default function Approvals() {
  const [activeTab, setActiveTab] = useState<'workflows' | 'registrations'>('workflows');
  const [requests, setRequests] = useState<ApprovalRequestItem[]>([]);
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const userStr = localStorage.getItem('user');
  const currentUser = userStr ? JSON.parse(userStr) : null;

  const loadData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [reqRes, userRes] = await Promise.all([
        fetch('/api/approvals'),
        fetch('/api/admin/pending')
      ]);
      if (reqRes.ok) {
        const data = await reqRes.json();
        if (Array.isArray(data)) setRequests(data);
      }
      if (userRes.ok) {
        const users = await userRes.json();
        if (Array.isArray(users)) setPendingUsers(users);
      }
    } catch (err) {
      console.error('Failed to load approvals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleDecision = async (id: string, decision: 'Approved' | 'Rejected') => {
    setErrorMsg('');
    try {
      const res = await fetch(`/api/approvals/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || `Failed to mark as ${decision}`);
        return;
      }
      await loadData();
    } catch {
      setErrorMsg('Network error submitting decision');
    }
  };

  const handleUserAction = async (userId: string, action: 'approve' | 'reject') => {
    setErrorMsg('');
    try {
      const res = await fetch(`/api/admin/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
      if (res.ok) {
        setPendingUsers(prev => prev.filter(u => u.id !== userId));
        await loadData();
      } else {
        const data = await res.json();
        setErrorMsg(data.error || `Failed to ${action} user`);
      }
    } catch {
      setErrorMsg('Failed updating user status');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-indigo-600" />
            Unified Approvals Inbox
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Multi-step approval chains (Employee → Manager → HR/Finance) with enforced separation of duties.
          </p>
        </div>
        <div className="flex bg-gray-100 p-1 rounded-xl gap-1 w-fit">
          <button
            onClick={() => setActiveTab('workflows')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'workflows' ? 'bg-white text-indigo-700 shadow-xs' : 'text-gray-600'}`}
          >
            Approval Chains ({requests.length})
          </button>
          <button
            onClick={() => setActiveTab('registrations')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'registrations' ? 'bg-white text-indigo-700 shadow-xs' : 'text-gray-600'}`}
          >
            Staff Registrations ({pendingUsers.length})
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="text-rose-500 hover:text-rose-700 font-bold">✕</button>
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-gray-500 bg-white rounded-2xl border border-gray-200">
          Loading approval workflows...
        </div>
      ) : activeTab === 'workflows' ? (
        <div className="space-y-4">
          {requests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-gray-500">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="font-semibold text-sm">No approval requests in queue</p>
              <p className="text-xs text-gray-400 mt-1">Leave, Overtime, Expense Claims, Quotes, Invoices & Registrations appear here automatically.</p>
            </div>
          ) : (
            requests.map((req) => {
              const isOwnRequest = currentUser?.id && currentUser.id === req.requesterId;
              const activeStep = req.steps.find(s => s.stepOrder === req.currentStep);
              return (
                <div key={req.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {req.entityType}
                        </span>
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          req.status === 'Approved' ? 'bg-emerald-50 text-emerald-700' :
                          req.status === 'Rejected' ? 'bg-rose-50 text-rose-700' :
                          'bg-amber-50 text-amber-700'
                        }`}>
                          {req.status}
                        </span>
                        {req.amount !== null && req.amount !== undefined && (
                          <span className="text-xs font-bold text-gray-800">₹{req.amount.toLocaleString()}</span>
                        )}
                      </div>
                      <h3 className="font-bold text-gray-900 mt-2">{req.title}</h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Requested by <strong>{req.requesterName}</strong> ({req.department || 'General'})
                        {req.summary ? ` • ${req.summary}` : ''}
                      </p>
                    </div>

                    {req.status === 'Pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        {isOwnRequest ? (
                          <span className="text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-lg flex items-center gap-1">
                            <Shield className="w-3.5 h-3.5" /> Separation of Duties (Self-Approval Blocked)
                          </span>
                        ) : (
                          <>
                            <button
                              onClick={() => handleDecision(req.id, 'Approved')}
                              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" /> Approve ({activeStep?.approverRole})
                            </button>
                            <button
                              onClick={() => handleDecision(req.id, 'Rejected')}
                              className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" /> Reject
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Step Chain */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100 text-xs">
                    {req.steps.map((step, i) => (
                      <div key={step.id} className="flex items-center gap-2">
                        <div className={`px-3 py-1 rounded-lg border font-semibold ${
                          step.decision === 'Approved' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                          step.decision === 'Rejected' ? 'bg-rose-50 border-rose-200 text-rose-700' :
                          step.stepOrder === req.currentStep && req.status === 'Pending' ? 'bg-indigo-50 border-indigo-300 text-indigo-700' :
                          'bg-gray-50 border-gray-200 text-gray-500'
                        }`}>
                          Step {step.stepOrder}: {step.approverRole} ({step.decision})
                          {step.approverName ? ` • ${step.approverName}` : ''}
                        </div>
                        {i < req.steps.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-gray-400" />}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs">
          {pendingUsers.length === 0 ? (
            <div className="p-10 text-center text-sm text-gray-500">
              <UserCheck className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              All staff registrations have been reviewed.
            </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Applicant</th>
                  <th className="px-5 py-3 text-left font-semibold">Department</th>
                  <th className="px-5 py-3 text-left font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pendingUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3">
                      <p className="font-bold text-gray-900">{u.name} (@{u.username})</p>
                      <p className="text-xs text-gray-500">{u.email}</p>
                    </td>
                    <td className="px-5 py-3 text-xs font-medium text-gray-700">{u.department}</td>
                    <td className="px-5 py-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                        <Clock className="w-3 h-3" /> Pending
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right space-x-2">
                      <button
                        onClick={() => handleUserAction(u.id, 'approve')}
                        className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleUserAction(u.id, 'reject')}
                        className="px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold hover:bg-rose-100"
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
