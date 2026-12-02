import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  MessageCircle, Mail, Phone, Send, Pencil, Trash2, X, Megaphone, Users, Plus
} from 'lucide-react';
import CRMNavigation from '../../components/CRMNavigation';

export default function Communications() {
  const location = useLocation();
  const qTab = new URLSearchParams(location.search).get('tab') as any;
  const [activeTab, setActiveTab] = useState<'clients' | 'employees' | 'candidates'>(
    ['clients', 'employees', 'candidates'].includes(qTab) ? qTab : 'clients'
  );

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab') as any;
    if (t && ['clients', 'employees', 'candidates'].includes(t)) setActiveTab(t);
  }, [location.search]);

  // 1. CRM Client Communications State
  const [logs, setLogs] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingLog, setEditingLog] = useState<any>(null);
  const [editLogForm, setEditLogForm] = useState({ type: 'WhatsApp', direction: 'Outbound', content: '' });
  const [newLog, setNewLog] = useState({ type: 'WhatsApp', direction: 'Outbound', content: '', leadId: '' });

  // 2. Employee Bulletins (HR) State
  const [empComms, setEmpComms] = useState<any[]>([]);
  const [empForm, setEmpForm] = useState({
    title: '',
    category: 'Corporate Announcement',
    targetAudience: 'All Employees',
    priority: 'Normal',
    content: ''
  });

  // 3. Candidate Outreach & Templates (Recruitment) State
  const [candComms, setCandComms] = useState<any[]>([]);
  const [candTemplates, setCandTemplates] = useState<any[]>([]);
  const [candForm, setCandForm] = useState({
    candidateName: '',
    candidateEmail: '',
    channel: 'Email',
    subject: '',
    message: ''
  });

  const userStr = localStorage.getItem('user');
  const currentUser = userStr ? JSON.parse(userStr) : null;

  const fetchData = async () => {
    try {
      const [logsRes, leadsRes, empRes, candRes, tplRes] = await Promise.all([
        axios.get('/api/crm/communications').catch(() => ({ data: [] })),
        axios.get('/api/crm/leads').catch(() => ({ data: [] })),
        axios.get('/api/hr/communications').catch(() => ({ data: [] })),
        axios.get('/api/recruitment/communications').catch(() => ({ data: [] })),
        axios.get('/api/recruitment/communications/templates').catch(() => ({ data: [] }))
      ]);
      setLogs(logsRes.data || []);
      setLeads(leadsRes.data || []);
      if (leadsRes.data?.length > 0 && !newLog.leadId) {
        setNewLog(prev => ({ ...prev, leadId: leadsRes.data[0].id }));
      }
      setEmpComms(empRes.data || []);
      setCandComms(candRes.data || []);
      setCandTemplates(tplRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateClientLog = async (e: React.FormEvent) => {
    e.preventDefault();
    await axios.post('/api/crm/communications', { ...newLog, createdById: currentUser?.id });
    setShowModal(false);
    setNewLog(prev => ({ ...prev, content: '' }));
    fetchData();
  };

  const handleUpdateClientLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLog) return;
    await axios.put(`/api/crm/communications/${editingLog.id}`, editLogForm);
    setShowEditModal(false);
    fetchData();
  };

  const handleDeleteClientLog = async (id: string) => {
    if (!window.confirm('Delete this communication log?')) return;
    await axios.delete(`/api/crm/communications/${id}`);
    fetchData();
  };

  const handleCreateEmpBulletin = async (e: React.FormEvent) => {
    e.preventDefault();
    await axios.post('/api/hr/communications', { ...empForm, authorName: currentUser?.name || 'HR Leadership' });
    setEmpForm({ title: '', category: 'Corporate Announcement', targetAudience: 'All Employees', priority: 'Normal', content: '' });
    fetchData();
  };

  const handleDeleteEmpBulletin = async (id: string) => {
    await axios.delete(`/api/hr/communications/${id}`);
    fetchData();
  };

  const handleSendCandOutreach = async (e: React.FormEvent) => {
    e.preventDefault();
    await axios.post('/api/recruitment/communications', candForm);
    setCandForm({ candidateName: '', candidateEmail: '', channel: 'Email', subject: '', message: '' });
    fetchData();
  };

  const handleDeleteCandOutreach = async (id: string) => {
    await axios.delete(`/api/recruitment/communications/${id}`);
    fetchData();
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'WhatsApp': return <MessageCircle className="w-4 h-4 text-green-600" />;
      case 'Email': return <Mail className="w-4 h-4 text-blue-600" />;
      default: return <Phone className="w-4 h-4 text-purple-600" />;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <CRMNavigation />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Unified Communications Hub</h2>
          <p className="text-gray-500 text-sm">Omnichannel CRM client logs, HR employee circulars, and recruitment candidate outreach in one place.</p>
        </div>
        {activeTab === 'clients' && (
          <button onClick={() => setShowModal(true)} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-xl flex items-center text-xs font-bold shadow-xs">
            <Send className="w-4 h-4 mr-2" /> Log / Send Client Message
          </button>
        )}
      </div>

      {/* Unified Tabs */}
      <div className="bg-white p-1.5 rounded-2xl border border-gray-200 inline-flex gap-1 shadow-xs">
        <button onClick={() => setActiveTab('clients')} className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${activeTab === 'clients' ? 'bg-purple-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
          <MessageCircle className="w-4 h-4" /> Client & Lead Logs ({logs.length})
        </button>
        <button onClick={() => setActiveTab('employees')} className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${activeTab === 'employees' ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
          <Megaphone className="w-4 h-4" /> Employee Bulletins ({empComms.length})
        </button>
        <button onClick={() => setActiveTab('candidates')} className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${activeTab === 'candidates' ? 'bg-emerald-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>
          <Users className="w-4 h-4" /> Candidate Outreach ({candComms.length})
        </button>
      </div>

      {/* TAB 1: CLIENT LOGS */}
      {activeTab === 'clients' && (
        <div className="bg-white rounded-2xl shadow-xs border border-gray-200 divide-y divide-gray-100">
          {!loading && logs.length === 0 ? (
            <div className="p-12 text-center text-gray-400 text-sm">No client communication logs recorded yet.</div>
          ) : logs.map(log => (
            <div key={log.id} className="p-4 flex items-start justify-between gap-4 hover:bg-gray-50">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-gray-100 rounded-lg">{getIcon(log.type)}</div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-gray-900">{log.lead?.name || log.customer?.name || 'Direct Client'}</span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{log.type} • {log.direction}</span>
                  </div>
                  <p className="text-sm text-gray-700 mt-1">{log.content}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => { setEditingLog(log); setEditLogForm({ type: log.type, direction: log.direction, content: log.content }); setShowEditModal(true); }} className="p-1.5 text-gray-400 hover:text-blue-600"><Pencil className="w-4 h-4" /></button>
                <button onClick={() => handleDeleteClientLog(log.id)} className="p-1.5 text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: EMPLOYEE BULLETINS (HR) */}
      {activeTab === 'employees' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <h3 className="font-bold text-gray-800 text-sm flex items-center gap-2"><Plus className="w-4 h-4 text-blue-600" /> Broadcast Employee Circular</h3>
            <form onSubmit={handleCreateEmpBulletin} className="space-y-3 text-xs">
              <input required placeholder="Bulletin Title" value={empForm.title} onChange={e => setEmpForm({ ...empForm, title: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <select value={empForm.category} onChange={e => setEmpForm({ ...empForm, category: e.target.value })} className="w-full border rounded-xl p-2.5 bg-white">
                <option>Corporate Announcement</option>
                <option>Policy Circular</option>
                <option>Executive Townhall</option>
                <option>Urgent Notice</option>
              </select>
              <input placeholder="Target Audience" value={empForm.targetAudience} onChange={e => setEmpForm({ ...empForm, targetAudience: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <textarea required rows={3} placeholder="Circular message..." value={empForm.content} onChange={e => setEmpForm({ ...empForm, content: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl">Publish Bulletin</button>
            </form>
          </div>
          <div className="lg:col-span-2 space-y-3">
            {empComms.length === 0 ? (
              <div className="bg-white p-12 rounded-2xl border border-gray-200 text-center text-gray-400 text-sm">No employee bulletins published yet.</div>
            ) : empComms.map(b => (
              <div key={b.id} className="bg-white p-5 rounded-2xl border border-gray-200 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">{b.category}</span>
                    <h4 className="font-bold text-gray-900 mt-1">{b.title}</h4>
                  </div>
                  <button onClick={() => handleDeleteEmpBulletin(b.id)} className="text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                </div>
                <p className="text-xs text-gray-600">{b.content}</p>
                <div className="text-[11px] text-gray-400">Audience: {b.targetAudience} • {b.publishDate}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: CANDIDATE OUTREACH (RECRUITMENT) */}
      {activeTab === 'candidates' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
            <h3 className="font-bold text-gray-800 text-sm">Send Candidate Message</h3>
            <form onSubmit={handleSendCandOutreach} className="space-y-3 text-xs">
              <input required placeholder="Candidate Name" value={candForm.candidateName} onChange={e => setCandForm({ ...candForm, candidateName: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <input required type="email" placeholder="Candidate Email" value={candForm.candidateEmail} onChange={e => setCandForm({ ...candForm, candidateEmail: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <input required placeholder="Subject" value={candForm.subject} onChange={e => setCandForm({ ...candForm, subject: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <textarea required rows={3} placeholder="Interview invite or update..." value={candForm.message} onChange={e => setCandForm({ ...candForm, message: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <button type="submit" className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl">Send Outreach</button>
            </form>
            {candTemplates.length > 0 && (
              <div className="pt-3 border-t space-y-2">
                <p className="text-[11px] font-bold text-gray-500 uppercase">Quick Templates</p>
                {candTemplates.slice(0, 3).map((tpl: any) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setCandForm(prev => ({ ...prev, subject: tpl.subject || tpl.title, message: tpl.body || '' }))}
                    className="w-full text-left text-xs p-2 rounded-lg bg-gray-50 hover:bg-emerald-50 font-medium text-gray-700"
                  >
                    {tpl.title}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
            {candComms.length === 0 ? (
              <div className="p-12 text-center text-gray-400 text-sm">No candidate outreach messages sent yet.</div>
            ) : candComms.map(c => (
              <div key={c.id} className="p-4 flex justify-between items-start gap-4">
                <div>
                  <h4 className="font-bold text-sm text-gray-900">{c.candidateName} ({c.candidateEmail})</h4>
                  <p className="text-xs font-semibold text-emerald-700 mt-0.5">{c.subject}</p>
                  <p className="text-xs text-gray-600 mt-1">{c.message}</p>
                </div>
                <button onClick={() => handleDeleteCandOutreach(c.id)} className="text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Client Modals */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-900">Log Client Communication</h3>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleCreateClientLog} className="space-y-3 text-xs">
              <select value={newLog.type} onChange={e => setNewLog({ ...newLog, type: e.target.value })} className="w-full border rounded-xl p-2.5 bg-white">
                <option>WhatsApp</option><option>Email</option><option>SMS</option><option>Call</option>
              </select>
              <select value={newLog.leadId} onChange={e => setNewLog({ ...newLog, leadId: e.target.value })} className="w-full border rounded-xl p-2.5 bg-white">
                <option value="">General / Unlinked</option>
                {leads.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <textarea required rows={3} placeholder="Message content..." value={newLog.content} onChange={e => setNewLog({ ...newLog, content: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-600">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded-xl font-bold">Save Log</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditModal && editingLog && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-900">Edit Communication Log</h3>
              <button onClick={() => setShowEditModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleUpdateClientLog} className="space-y-3 text-xs">
              <select value={editLogForm.type} onChange={e => setEditLogForm({ ...editLogForm, type: e.target.value })} className="w-full border rounded-xl p-2.5 bg-white">
                <option>WhatsApp</option><option>Email</option><option>SMS</option><option>Call</option>
              </select>
              <textarea required rows={3} value={editLogForm.content} onChange={e => setEditLogForm({ ...editLogForm, content: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 text-gray-600">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
