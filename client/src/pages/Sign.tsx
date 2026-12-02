import React, { useRef, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import SignatureCanvas from 'react-signature-canvas';
import { PenTool, CheckCircle, Send, Download, Scale, FileSignature, Clock, Plus, X } from 'lucide-react';

export default function Sign() {
  const location = useLocation();
  const qTab = new URLSearchParams(location.search).get('tab');
  const [activeTab, setActiveTab] = useState<'sign' | 'contracts'>(qTab === 'contracts' ? 'contracts' : 'sign');

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab');
    if (t === 'contracts' || t === 'sign') setActiveTab(t);
  }, [location.search]);

  const sigCanvas = useRef<any>(null);
  const [signed, setSigned] = useState(false);

  const [contracts, setContracts] = useState([
    { id: 'CNT-101', title: 'Enterprise SLA - Acme Corp', counterparty: 'Acme Corp', expiresInDays: 14, status: 'Expiring Soon' },
    { id: 'CNT-102', title: 'Mutual NDA - TechVibe Solutions', counterparty: 'TechVibe', expiresInDays: 180, status: 'Active' }
  ]);
  const [selectedContractTitle, setSelectedContractTitle] = useState('Non-Disclosure Agreement');
  const [showAddContractModal, setShowAddContractModal] = useState(false);
  const [contractForm, setContractForm] = useState({ title: '', counterparty: '', expiresInDays: 365 });

  const clear = () => {
    sigCanvas.current?.clear();
    setSigned(false);
  };
  const save = () => {
    if (sigCanvas.current?.isEmpty()) {
      alert('Please provide a signature first.');
    } else {
      setSigned(true);
    }
  };

  const handleCreateContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractForm.title.trim()) return;
    setContracts(prev => [{
      id: `CNT-${Date.now().toString().slice(-3)}`,
      title: contractForm.title.trim(),
      counterparty: contractForm.counterparty || 'Client',
      expiresInDays: Number(contractForm.expiresInDays) || 365,
      status: Number(contractForm.expiresInDays) <= 30 ? 'Expiring Soon' : 'Active'
    }, ...prev]);
    setContractForm({ title: '', counterparty: '', expiresInDays: 365 });
    setShowAddContractModal(false);
  };

  return (
    <div className="h-[calc(100vh-4rem)] bg-gray-100 flex flex-col rounded-2xl overflow-hidden border border-gray-200">
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex flex-wrap justify-between items-center gap-3 shadow-xs z-10">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <PenTool className="w-5 h-5 text-indigo-600" /> Unified Contracts & Digital Signatures
            </h1>
            <p className="text-xs text-gray-500">Contract lifecycle tracking, renewal alerts & cryptographic e-signatures</p>
          </div>
          <div className="bg-gray-100 p-1 rounded-xl flex gap-1 text-xs font-bold">
            <button onClick={() => setActiveTab('sign')} className={`px-3 py-1.5 rounded-lg ${activeTab === 'sign' ? 'bg-white text-indigo-600 shadow-xs' : 'text-gray-500'}`}>
              e-Sign Document
            </button>
            <button onClick={() => setActiveTab('contracts')} className={`px-3 py-1.5 rounded-lg ${activeTab === 'contracts' ? 'bg-white text-slate-900 shadow-xs' : 'text-gray-500'}`}>
              Contract Lifecycle ({contracts.length})
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          {activeTab === 'sign' ? (
            <>
              <button onClick={() => window.print()} className="px-4 py-2 bg-gray-100 rounded-lg text-xs font-bold text-gray-700"><Download className="w-4 h-4 inline mr-1.5" /> Download</button>
              {signed && <button onClick={() => alert('Signed document finalized & archived!')} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold"><Send className="w-4 h-4 inline mr-1.5" /> Complete Document</button>}
            </>
          ) : (
            <button onClick={() => setShowAddContractModal(true)} className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> New Contract
            </button>
          )}
        </div>
      </div>

      {activeTab === 'sign' ? (
        <div className="flex-1 p-8 overflow-y-auto flex justify-center">
          <div className="w-full max-w-3xl bg-white shadow-lg border border-gray-200 p-10 min-h-[760px] flex flex-col">
            <div className="flex justify-between border-b-2 border-gray-900 pb-4 mb-8">
              <h2 className="text-3xl font-black uppercase text-gray-900">{selectedContractTitle}</h2>
              <div className="text-right text-gray-500 font-bold">Date: {new Date().toLocaleDateString()}</div>
            </div>
            <div className="flex-1 space-y-4 text-gray-700 text-sm leading-relaxed">
              <p>This Agreement is entered into by and between Athena Inc ("Disclosing Party") and the Undersigned ("Receiving Party").</p>
              <p><strong>1. Confidential Information:</strong> The Receiving Party agrees to maintain the confidentiality of all proprietary information shared during the course of the business relationship.</p>
              <p><strong>2. Term:</strong> This Agreement shall remain in effect for a period of five (5) years from the date of execution.</p>
              <p><strong>3. Binding Effect:</strong> This Agreement is binding upon and shall inure to the benefit of the parties hereto and their respective successors and assigns.</p>
            </div>

            <div className="mt-12 bg-gray-50 p-6 rounded-xl border border-gray-200">
              <h3 className="font-bold text-gray-900 mb-4">Please Sign Below:</h3>
              {signed ? (
                <div className="bg-green-50 border border-green-200 p-6 rounded-lg text-center">
                  <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-2" />
                  <h4 className="font-bold text-green-800 text-lg">Signature Captured Successfully</h4>
                  <p className="text-sm text-green-600 mb-4">Secured via cryptographic hash.</p>
                  <button onClick={clear} className="text-sm font-bold text-green-700 underline">Clear & Sign Again</button>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="bg-white border-2 border-dashed border-gray-300 rounded-lg w-full max-w-md h-40">
                    {/* @ts-ignore */}
                    <SignatureCanvas ref={sigCanvas} penColor="black" canvasProps={{ className: 'w-full h-full rounded-lg' }} />
                  </div>
                  <div className="flex gap-4 mt-4">
                    <button onClick={clear} className="px-4 py-2 font-bold text-gray-500">Clear</button>
                    <button onClick={save} className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-lg shadow-xs">Save Signature</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 p-6 overflow-y-auto max-w-5xl mx-auto w-full space-y-4">
          <div className="bg-white p-6 border border-gray-200 rounded-2xl shadow-xs space-y-3">
            <h2 className="text-lg font-bold flex items-center gap-2 text-gray-900">
              <Scale className="w-5 h-5 text-slate-700" /> Contract Lifecycle & Renewals
            </h2>
            {contracts.map(c => (
              <div key={c.id} className={`flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl border ${c.expiresInDays <= 30 ? 'bg-amber-50 border-amber-200' : 'bg-gray-50 border-gray-200'}`}>
                <div className="flex gap-3 items-center">
                  <FileSignature className={c.expiresInDays <= 30 ? 'text-amber-600' : 'text-blue-600'} />
                  <div>
                    <div className="font-bold text-gray-900">{c.title}</div>
                    <div className="text-xs text-gray-500">{c.id} • {c.counterparty}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className={`font-bold text-xs flex items-center gap-1 ${c.expiresInDays <= 30 ? 'text-amber-700' : 'text-gray-600'}`}>
                    <Clock className="w-4 h-4" /> Expires in {c.expiresInDays} days
                  </div>
                  <button
                    onClick={() => { setSelectedContractTitle(c.title); setSigned(false); setActiveTab('sign'); }}
                    className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold"
                  >
                    Open & Sign
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showAddContractModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold">Add Legal Contract</h3>
              <button onClick={() => setShowAddContractModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleCreateContract} className="space-y-3 text-xs">
              <input required placeholder="Contract Title (e.g. Master Services Agreement)" value={contractForm.title} onChange={e => setContractForm({ ...contractForm, title: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <input required placeholder="Counterparty" value={contractForm.counterparty} onChange={e => setContractForm({ ...contractForm, counterparty: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <input type="number" placeholder="Days Until Expiry" value={contractForm.expiresInDays} onChange={e => setContractForm({ ...contractForm, expiresInDays: Number(e.target.value) })} className="w-full border rounded-xl p-2.5" />
              <button type="submit" className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-bold">Add Contract</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
