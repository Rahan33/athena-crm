import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Building2, Ticket, FileText, Users, Lock, CreditCard, ShieldAlert, Check, Plus, X, FolderOpen } from 'lucide-react';

export default function ClientPortal() {
  const navigate = useNavigate();
  const user = useMemo(() => {
    try {
      const userStr = localStorage.getItem('user');
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  }, []);

  const isCustomerRole = user?.role === 'Customer' || user?.role === 'Customer/External';
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tickets' | 'invoices' | 'documents' | 'team'>('dashboard');
  const [showPaywall, setShowPaywall] = useState(false);

  // Customer Portal Live Data (/api/portal/me)
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalCustomer, setPortalCustomer] = useState<any>(null);
  const [portalTickets, setPortalTickets] = useState<any[]>([]);
  const [portalInvoices, setPortalInvoices] = useState<any[]>([]);
  const [portalDocuments, setPortalDocuments] = useState<any[]>([]);
  const [showNewTicket, setShowNewTicket] = useState(false);
  const [ticketForm, setTicketForm] = useState({ subject: '', description: '', priority: 'Medium', category: 'General' });
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  
  // Team Management State
  const [subUsers, setSubUsers] = useState<any[]>([]);
  const [newSubUser, setNewSubUser] = useState({ username: '', password: '', permissions: [] as string[] });

  const loadPortalData = async () => {
    setPortalLoading(true);
    try {
      const res = await fetch('/api/portal/me');
      if (res.ok) {
        const data = await res.json();
        setPortalCustomer(data.customer || null);
        setPortalTickets(Array.isArray(data.tickets) ? data.tickets : []);
        setPortalInvoices(Array.isArray(data.invoices) ? data.invoices : []);
        setPortalDocuments(Array.isArray(data.documents) ? data.documents : []);
      }
    } catch (err) {
      console.error('Failed to load portal data', err);
    } finally {
      setPortalLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    if (isCustomerRole) {
      loadPortalData();
    } else if (user.role === 'CompanyAdmin') {
      fetch('/api/auth/company-details')
        .then(res => res.json())
        .then(data => {
          if (data.company) setSubUsers(data.company.subUsers || []);
        })
        .catch(() => {});
    }
  }, [user?.email, user?.role, isCustomerRole]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const hasPermission = (module: string) => {
    if (user?.role === 'CompanyAdmin' || isCustomerRole) return true;
    if (user?.permissions?.includes('all')) return true;
    return user?.permissions?.includes(module);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketForm.subject.trim()) return;
    setTicketSubmitting(true);
    try {
      const res = await fetch('/api/portal/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ticketForm)
      });
      const data = await res.json();
      if (res.ok) {
        setPortalTickets(prev => [data, ...prev]);
        setTicketForm({ subject: '', description: '', priority: 'Medium', category: 'General' });
        setShowNewTicket(false);
      } else {
        alert(data.error || 'Unable to raise support ticket');
      }
    } catch {
      alert('Network error while creating ticket');
    } finally {
      setTicketSubmitting(false);
    }
  };

  const handleAddSubUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (subUsers.length >= 4) {
      setShowPaywall(true);
      return;
    }

    try {
      const res = await fetch('/api/auth/add-subuser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subUsername: newSubUser.username,
          subPassword: newSubUser.password,
          permissions: newSubUser.permissions
        })
      });
      const data = await res.json();
      if (res.ok) {
        setSubUsers(data.subUsers);
        setNewSubUser({ username: '', password: '', permissions: [] });
      } else if (res.status === 403) {
        setShowPaywall(true);
      } else {
        alert(data.error);
      }
    } catch (err) {
      alert('Error adding user');
    }
  };

  const togglePermission = (perm: string) => {
    setNewSubUser(prev => {
      if (prev.permissions.includes(perm)) {
        return { ...prev, permissions: prev.permissions.filter(p => p !== perm) };
      } else {
        return { ...prev, permissions: [...prev.permissions, perm] };
      }
    });
  };

  const allowedPortalRoles = ['CompanyAdmin', 'CompanyMember', 'Customer', 'Customer/External'];
  if (!user || !allowedPortalRoles.includes(user.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <ShieldAlert className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-800">Unauthorized Access</h2>
          <button onClick={() => navigate('/login')} className="mt-4 px-6 py-2 bg-blue-600 text-white font-bold rounded-lg shadow-md">Go to Login</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-2 bg-purple-100 rounded-lg">
            <Building2 className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <h1 className="text-xl font-black text-gray-800">{portalCustomer?.company || portalCustomer?.name || user.companyName || 'Customer'} Portal</h1>
            <p className="text-sm text-gray-500 font-medium">Logged in as: <span className="text-purple-600">{user.role === 'CompanyAdmin' ? 'Admin' : (user.name || user.username || user.email)}</span> ({user.role})</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {isCustomerRole && (
            <div className="flex bg-gray-100 p-1 rounded-lg">
              <button onClick={() => setActiveTab('dashboard')} className={`px-3 py-1.5 text-sm font-bold rounded-md transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-purple-700' : 'text-gray-500'}`}>Overview</button>
              <button onClick={() => setActiveTab('tickets')} className={`px-3 py-1.5 text-sm font-bold rounded-md transition-all ${activeTab === 'tickets' ? 'bg-white shadow-sm text-purple-700' : 'text-gray-500'}`}>Tickets ({portalTickets.length})</button>
              <button onClick={() => setActiveTab('invoices')} className={`px-3 py-1.5 text-sm font-bold rounded-md transition-all ${activeTab === 'invoices' ? 'bg-white shadow-sm text-purple-700' : 'text-gray-500'}`}>Invoices ({portalInvoices.length})</button>
              <button onClick={() => setActiveTab('documents')} className={`px-3 py-1.5 text-sm font-bold rounded-md transition-all ${activeTab === 'documents' ? 'bg-white shadow-sm text-purple-700' : 'text-gray-500'}`}>Documents ({portalDocuments.length})</button>
            </div>
          )}
          {user.role === 'CompanyAdmin' && (
            <div className="flex bg-gray-100 p-1 rounded-lg">
              <button onClick={() => setActiveTab('dashboard')} className={`px-4 py-1.5 text-sm font-bold rounded-md transition-all ${activeTab === 'dashboard' ? 'bg-white shadow-sm text-purple-700' : 'text-gray-500'}`}>Dashboard</button>
              <button onClick={() => setActiveTab('team')} className={`px-4 py-1.5 text-sm font-bold rounded-md transition-all ${activeTab === 'team' ? 'bg-white shadow-sm text-purple-700' : 'text-gray-500'}`}>Team Access</button>
            </div>
          )}
          <button onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50 rounded-lg transition-colors">
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 mt-8">
        
        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {hasPermission('tickets') ? (
              <div onClick={() => isCustomerRole && setActiveTab('tickets')} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow cursor-pointer">
                <Ticket className="w-8 h-8 text-blue-500 mb-4" />
                <h3 className="text-lg font-bold text-gray-800">Support Tickets</h3>
                <p className="text-sm text-gray-500 mb-4">
                  {isCustomerRole ? `${portalTickets.length} support request(s) scoped to your account.` : 'View and track your active support requests.'}
                </p>
                <button type="button" onClick={() => isCustomerRole && setActiveTab('tickets')} className="text-sm font-bold text-blue-600 hover:underline">View Tickets &rarr;</button>
              </div>
            ) : (
              <div className="bg-gray-100 p-6 rounded-2xl border border-gray-200 opacity-60 flex flex-col items-center justify-center text-center">
                <Lock className="w-8 h-8 text-gray-400 mb-2" />
                <h3 className="text-sm font-bold text-gray-500">Access Restricted</h3>
                <p className="text-xs text-gray-400">You do not have permission to view Tickets.</p>
              </div>
            )}
            
            {hasPermission('invoices') ? (
              <div onClick={() => isCustomerRole && setActiveTab('invoices')} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow cursor-pointer">
                <FileText className="w-8 h-8 text-emerald-500 mb-4" />
                <h3 className="text-lg font-bold text-gray-800">Invoices & Billing</h3>
                <p className="text-sm text-gray-500 mb-4">
                  {isCustomerRole ? `${portalInvoices.length} invoice(s) available for your organization.` : 'Download past invoices and check payment status.'}
                </p>
                <button type="button" onClick={() => isCustomerRole && setActiveTab('invoices')} className="text-sm font-bold text-emerald-600 hover:underline">View Invoices &rarr;</button>
              </div>
            ) : (
              <div className="bg-gray-100 p-6 rounded-2xl border border-gray-200 opacity-60 flex flex-col items-center justify-center text-center">
                <Lock className="w-8 h-8 text-gray-400 mb-2" />
                <h3 className="text-sm font-bold text-gray-500">Access Restricted</h3>
                <p className="text-xs text-gray-400">You do not have permission to view Invoices.</p>
              </div>
            )}

            {isCustomerRole ? (
              <div onClick={() => setActiveTab('documents')} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow cursor-pointer">
                <FolderOpen className="w-8 h-8 text-purple-500 mb-4" />
                <h3 className="text-lg font-bold text-gray-800">Shared Documents</h3>
                <p className="text-sm text-gray-500 mb-4">{portalDocuments.length} document(s) shared with your account.</p>
                <button type="button" onClick={() => setActiveTab('documents')} className="text-sm font-bold text-purple-600 hover:underline">View Documents &rarr;</button>
              </div>
            ) : hasPermission('offers') ? (
              <div className="bg-gradient-to-br from-purple-600 to-indigo-600 p-6 rounded-2xl shadow-md text-white hover:shadow-lg transition-shadow cursor-pointer">
                <h3 className="text-lg font-bold mb-2">Special Offers</h3>
                <p className="text-sm text-purple-100 mb-4">Because your email is verified, you are eligible for an exclusive 20% discount on your next renewal!</p>
                <button className="px-4 py-2 bg-white text-purple-700 text-sm font-black rounded-lg shadow-sm">Claim Offer</button>
              </div>
            ) : (
               <div className="bg-gray-100 p-6 rounded-2xl border border-gray-200 opacity-60 flex flex-col items-center justify-center text-center">
                <Lock className="w-8 h-8 text-gray-400 mb-2" />
                <h3 className="text-sm font-bold text-gray-500">Access Restricted</h3>
              </div>
            )}
          </div>
        )}

        {activeTab === 'tickets' && isCustomerRole && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-gray-800">My Support Tickets</h2>
                <p className="text-xs text-gray-500">Only tickets belonging to {portalCustomer?.name || portalCustomer?.company || user.email} are visible.</p>
              </div>
              <button onClick={() => setShowNewTicket(true)} className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold rounded-lg">
                <Plus className="w-4 h-4" /> Raise Ticket
              </button>
            </div>
            {portalLoading ? (
              <p className="text-sm text-gray-500">Loading tickets...</p>
            ) : portalTickets.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">No support tickets found for your account.</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {portalTickets.map((t: any) => (
                  <div key={t.id} className="py-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-purple-600 font-bold">{t.ticketNumber || t.ticketNo}</span>
                        <span className="font-bold text-gray-900">{t.subject}</span>
                      </div>
                      <p className="text-xs text-gray-600 mt-1">{t.description || 'No description provided'}</p>
                      <p className="text-[11px] text-gray-400 mt-1">Category: {t.category} • Priority: {t.priority}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">{t.status}</span>
                  </div>
                ))}
              </div>
            )}

            {showNewTicket && (
              <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-black text-gray-800">New Support Ticket</h3>
                    <button onClick={() => setShowNewTicket(false)} className="p-1 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
                  </div>
                  <form onSubmit={handleCreateTicket} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Subject *</label>
                      <input required value={ticketForm.subject} onChange={e => setTicketForm({ ...ticketForm, subject: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" placeholder="Brief summary of the issue" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Category</label>
                        <select value={ticketForm.category} onChange={e => setTicketForm({ ...ticketForm, category: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white">
                          <option value="General">General</option>
                          <option value="Billing">Billing</option>
                          <option value="Technical">Technical</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">Priority</label>
                        <select value={ticketForm.priority} onChange={e => setTicketForm({ ...ticketForm, priority: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white">
                          <option value="Low">Low</option>
                          <option value="Medium">Medium</option>
                          <option value="High">High</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Description</label>
                      <textarea rows={3} value={ticketForm.description} onChange={e => setTicketForm({ ...ticketForm, description: e.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" placeholder="Describe what happened..." />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button type="button" onClick={() => setShowNewTicket(false)} className="px-4 py-2 text-sm font-bold text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
                      <button type="submit" disabled={ticketSubmitting} className="px-4 py-2 text-sm font-bold bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50">
                        {ticketSubmitting ? 'Submitting...' : 'Submit Ticket'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'invoices' && isCustomerRole && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-black text-gray-800 mb-1">My Invoices</h2>
            <p className="text-xs text-gray-500 mb-4">Invoices issued to {portalCustomer?.company || portalCustomer?.name || user.email}</p>
            {portalInvoices.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">No invoices found for your account.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                      <th className="py-2 px-3">Invoice #</th>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Amount</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {portalInvoices.map((inv: any) => (
                      <tr key={inv.id}>
                        <td className="py-3 px-3 font-mono font-bold text-purple-700">{inv.docNumber || `INV-${String(inv.id).slice(0, 8).toUpperCase()}`}</td>
                        <td className="py-3 px-3 text-gray-600">{(inv.date || inv.createdAt) ? new Date(inv.date || inv.createdAt).toLocaleDateString() : '—'}</td>
                        <td className="py-3 px-3 font-bold">₹{Number(inv.grandTotal || inv.totalAmount || inv.total || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-3"><span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">{inv.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'documents' && isCustomerRole && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-black text-gray-800 mb-1">My Documents</h2>
            <p className="text-xs text-gray-500 mb-4">Contracts and files shared exclusively with your account.</p>
            {portalDocuments.length === 0 ? (
              <p className="text-sm text-gray-500 py-8 text-center">No documents shared with your account yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {portalDocuments.map((doc: any) => (
                  <div key={doc.id} className="p-4 border border-gray-200 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="font-bold text-gray-800 text-sm">{doc.title}</p>
                      <p className="text-xs text-gray-500">{doc.category} • {doc.status}</p>
                    </div>
                    {doc.fileUrl && <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-xs font-bold text-purple-600 hover:underline">Open</a>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'team' && user.role === 'CompanyAdmin' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-black text-gray-800 flex items-center gap-2"><Users className="w-6 h-6 text-purple-600"/> Team Access Management</h2>
                <p className="text-gray-500 text-sm mt-1">Strictly control which modules your staff can access.</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-gray-700">Licenses Used</p>
                <p className="text-2xl font-black text-purple-600">{subUsers.length} <span className="text-lg text-gray-400">/ 4</span></p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
              <div>
                <h3 className="text-lg font-bold text-gray-800 mb-4">Add Sub-User</h3>
                <form onSubmit={handleAddSubUser} className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Sub-Username</label>
                    <input type="text" required value={newSubUser.username} onChange={(e) => setNewSubUser({...newSubUser, username: e.target.value})} className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="jane.doe" />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Password</label>
                    <input type="password" required value={newSubUser.password} onChange={(e) => setNewSubUser({...newSubUser, password: e.target.value})} className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="••••••••" />
                  </div>
                  
                  <div className="pt-2">
                    <label className="block text-sm font-bold text-gray-700 mb-3">Strict Module Access</label>
                    <div className="space-y-2">
                      <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                        <input type="checkbox" checked={newSubUser.permissions.includes('tickets')} onChange={() => togglePermission('tickets')} className="w-4 h-4 text-purple-600 focus:ring-purple-500 rounded" />
                        <span className="text-sm font-semibold text-gray-700">Support Tickets</span>
                      </label>
                      <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                        <input type="checkbox" checked={newSubUser.permissions.includes('invoices')} onChange={() => togglePermission('invoices')} className="w-4 h-4 text-purple-600 focus:ring-purple-500 rounded" />
                        <span className="text-sm font-semibold text-gray-700">Invoices & Billing</span>
                      </label>
                      <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                        <input type="checkbox" checked={newSubUser.permissions.includes('offers')} onChange={() => togglePermission('offers')} className="w-4 h-4 text-purple-600 focus:ring-purple-500 rounded" />
                        <span className="text-sm font-semibold text-gray-700">Special Offers & Marketing</span>
                      </label>
                    </div>
                  </div>

                  <button type="submit" className="w-full py-3 mt-4 bg-gray-900 hover:bg-black text-white font-bold rounded-lg shadow-md transition-all">
                    Create Sub-User
                  </button>
                </form>
              </div>

              <div>
                <h3 className="text-lg font-bold text-gray-800 mb-4">Active Staff Members</h3>
                {subUsers.length === 0 ? (
                  <div className="p-8 text-center bg-gray-50 rounded-xl border border-dashed border-gray-300">
                    <p className="text-sm text-gray-500 font-medium">No sub-users created yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {subUsers.map((su, idx) => (
                      <div key={idx} className="p-4 border border-gray-200 rounded-xl flex items-center justify-between bg-gray-50 hover:bg-white transition-colors">
                        <div>
                          <p className="font-bold text-gray-800">{su.username}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            Access: {su.permissions.length > 0 ? su.permissions.join(', ') : 'None'}
                          </p>
                        </div>
                        <span className="px-3 py-1 bg-purple-100 text-purple-700 text-xs font-bold rounded-full">Active</span>
                      </div>
                    ))}
                  </div>
                )}
                
                <button onClick={() => setShowPaywall(true)} className="w-full mt-6 py-4 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-amber-950 font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-2">
                  <Lock className="w-4 h-4" />
                  Unlock Premium Modules ($49/mo)
                </button>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Paywall Modal Simulator */}
      {showPaywall && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="bg-gray-900 p-6 text-center">
              <Lock className="w-12 h-12 text-amber-400 mx-auto mb-3" />
              <h3 className="text-2xl font-black text-white">Upgrade Required</h3>
              <p className="text-gray-400 text-sm mt-2">You have reached a limit or tried to access a Premium feature.</p>
            </div>
            
            <div className="p-8">
              <div className="mb-6 space-y-3">
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-green-500" />
                  <span className="text-gray-700 font-medium">Unlimited Sub-Users</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-green-500" />
                  <span className="text-gray-700 font-medium">Advanced API Access</span>
                </div>
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-green-500" />
                  <span className="text-gray-700 font-medium">Dedicated Account Manager</span>
                </div>
              </div>

              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-6">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold text-gray-700">Enterprise License</span>
                  <span className="font-black text-xl text-gray-900">$49<span className="text-sm font-medium text-gray-500">/mo</span></span>
                </div>
                <p className="text-xs text-gray-500">Billed monthly. Cancel anytime.</p>
              </div>

              <button className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl shadow-md transition-all flex items-center justify-center gap-2 mb-3">
                <CreditCard className="w-5 h-5" /> Pay with Stripe
              </button>
              <button onClick={() => setShowPaywall(false)} className="w-full py-2 text-gray-500 font-bold hover:text-gray-800">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
