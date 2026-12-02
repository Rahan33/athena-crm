import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { LayoutTemplate, Monitor, Smartphone, Settings, Plus, X, CheckCircle2 } from 'lucide-react';

export default function Sites() {
  const location = useLocation();
  const qTab = new URLSearchParams(location.search).get('tab');
  const [activeTab, setActiveTab] = useState<'builder' | 'landing-pages'>(qTab === 'landing-pages' ? 'landing-pages' : 'builder');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [selectedPage, setSelectedPage] = useState('Home');
  const [heroHeadline, setHeroHeadline] = useState('Welcome to the Future');
  const [publishNotice, setPublishNotice] = useState('');

  const [landingPages, setLandingPages] = useState([
    { id: '1', name: 'Q4 E-Book Download', status: 'Published', views: '8,402', conversions: '28.4% (2,386)' },
    { id: '2', name: 'Webinar Registration (Nov)', status: 'A/B Testing', views: '5,888', conversions: '12.2% (718)' }
  ]);
  const [showCreateLPModal, setShowCreateLPModal] = useState(false);
  const [lpName, setLpName] = useState('');

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab');
    if (t === 'landing-pages' || t === 'builder') setActiveTab(t);
  }, [location.search]);

  const handlePublish = () => {
    setPublishNotice(`Published "${selectedPage}" changes live to athenastore.com`);
    setTimeout(() => setPublishNotice(''), 3000);
  };

  const handleCreateLandingPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lpName.trim()) return;
    setLandingPages(prev => [{ id: Date.now().toString(), name: lpName.trim(), status: 'Draft', views: '0', conversions: '0% (0)' }, ...prev]);
    setLpName('');
    setShowCreateLPModal(false);
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col bg-gray-50 rounded-2xl overflow-hidden border border-gray-200">
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex flex-wrap justify-between items-center gap-3 z-10">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><LayoutTemplate /></div>
            <div>
              <h1 className="font-bold text-lg text-gray-900">Unified Websites & Landing Pages</h1>
              <p className="text-xs text-gray-500">athenastore.com • Visual Site Builder & Conversion Funnels</p>
            </div>
          </div>

          <div className="bg-gray-100 p-1 rounded-xl flex gap-1 text-xs font-bold">
            <button onClick={() => setActiveTab('builder')} className={`px-3 py-1.5 rounded-lg ${activeTab === 'builder' ? 'bg-white text-blue-600 shadow-xs' : 'text-gray-500'}`}>
              Site Builder
            </button>
            <button onClick={() => setActiveTab('landing-pages')} className={`px-3 py-1.5 rounded-lg ${activeTab === 'landing-pages' ? 'bg-white text-indigo-600 shadow-xs' : 'text-gray-500'}`}>
              Landing Pages ({landingPages.length})
            </button>
          </div>
        </div>

        {activeTab === 'builder' ? (
          <div className="flex gap-2">
            <button onClick={() => setDevice('desktop')} className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${device === 'desktop' ? 'bg-slate-900 text-white' : 'bg-gray-100 text-gray-700'}`}>
              <Monitor className="w-4 h-4" /> Desktop
            </button>
            <button onClick={() => setDevice('mobile')} className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${device === 'mobile' ? 'bg-slate-900 text-white' : 'bg-gray-100 text-gray-700'}`}>
              <Smartphone className="w-4 h-4" /> Mobile
            </button>
            <button onClick={handlePublish} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold ml-2">
              Publish Changes
            </button>
          </div>
        ) : (
          <button onClick={() => setShowCreateLPModal(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Create New Page
          </button>
        )}
      </div>

      {publishNotice && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2 text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {publishNotice}
        </div>
      )}

      {activeTab === 'builder' ? (
        <div className="flex-1 flex overflow-hidden">
          <div className="w-64 bg-white border-r border-gray-200 p-4 space-y-4">
            <h3 className="text-xs font-bold text-gray-400 uppercase">Hero Headline</h3>
            <input value={heroHeadline} onChange={e => setHeroHeadline(e.target.value)} className="w-full border rounded-lg p-2 text-xs" />
            <h3 className="text-xs font-bold text-gray-400 uppercase mt-4">Pages</h3>
            <div className="space-y-1">
              {['Home', 'About Us', 'Contact'].map(p => (
                <button key={p} onClick={() => setSelectedPage(p)} className={`w-full text-left px-3 py-2 rounded-lg text-sm font-bold ${selectedPage === p ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50'}`}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 bg-gray-200 p-8 flex justify-center overflow-y-auto">
            <div className={`${device === 'mobile' ? 'max-w-sm' : 'max-w-4xl'} w-full bg-white min-h-full shadow-lg border border-gray-300 rounded-t-xl overflow-hidden transition-all`}>
              <div className="h-16 bg-slate-900 flex items-center px-8 justify-between text-white">
                <div className="font-bold text-xl">Athena Store ({selectedPage})</div>
                <div className="flex gap-4 text-sm font-semibold"><span className="opacity-70">Home</span><span className="opacity-70">About</span></div>
              </div>
              <div className="h-64 bg-blue-50 flex flex-col items-center justify-center border-b border-dashed border-blue-300 relative group p-6 text-center">
                <div className="absolute top-2 right-2 hidden group-hover:flex gap-1"><button className="p-1.5 bg-white shadow rounded"><Settings className="w-4 h-4 text-gray-600" /></button></div>
                <h1 className="text-3xl sm:text-4xl font-black text-slate-800 mb-4">{heroHeadline}</h1>
                <button className="px-6 py-3 bg-blue-600 text-white rounded-full font-bold text-sm">Shop Now</button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-200">
              <div className="text-gray-500 font-bold text-xs uppercase mb-2">Total Visitors</div>
              <div className="text-3xl font-black text-gray-900">14,290</div>
            </div>
            <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-200">
              <div className="text-gray-500 font-bold text-xs uppercase mb-2">Leads Captured</div>
              <div className="text-3xl font-black text-indigo-600">3,104</div>
            </div>
            <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-200">
              <div className="text-gray-500 font-bold text-xs uppercase mb-2">Avg Conversion Rate</div>
              <div className="text-3xl font-black text-green-600">21.7%</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-xs border border-gray-200 overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase font-black text-gray-500">
                <tr><th className="p-4">Page Name</th><th className="p-4">Status</th><th className="p-4">Views</th><th className="p-4">Conversions</th><th className="p-4">Action</th></tr>
              </thead>
              <tbody className="text-sm divide-y divide-gray-100">
                {landingPages.map(lp => (
                  <tr key={lp.id} className="hover:bg-gray-50">
                    <td className="p-4 font-bold text-gray-900">{lp.name}</td>
                    <td className="p-4"><span className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold">{lp.status}</span></td>
                    <td className="p-4 text-gray-600">{lp.views}</td>
                    <td className="p-4 font-bold text-indigo-600">{lp.conversions}</td>
                    <td className="p-4">
                      <button onClick={() => { setHeroHeadline(lp.name); setActiveTab('builder'); }} className="text-indigo-600 font-bold hover:underline">
                        Edit in Builder
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showCreateLPModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold">Create Landing Page</h3>
              <button onClick={() => setShowCreateLPModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleCreateLandingPage} className="space-y-3 text-xs">
              <input required placeholder="Landing Page Name (e.g. Black Friday Offer)" value={lpName} onChange={e => setLpName(e.target.value)} className="w-full border rounded-xl p-2.5" />
              <button type="submit" className="w-full py-2.5 bg-indigo-600 text-white rounded-xl font-bold">Create Page</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
