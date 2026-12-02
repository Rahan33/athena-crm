import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  Upload, FileText, Download, Hash, User as UserIcon, Calendar, RefreshCw,
  Pencil, Trash2, X, FolderLock, Plus, CheckCircle2, AlertCircle, ShieldCheck, Search
} from 'lucide-react';

interface SharedFile {
  id: string;
  fileUrl: string;
  content: string;
  createdAt: string;
  user: { name: string; email: string };
  channel: { name: string };
}

interface DocumentRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  category: string;
  title: string;
  documentNumber: string;
  uploadDate: string;
  expiryDate: string;
  fileUrl: string;
  verified: boolean;
  verifiedBy: string | null;
  verifiedAt: string | null;
  notes: string;
}

export default function Files() {
  const location = useLocation();
  const initialTab = new URLSearchParams(location.search).get('tab') === 'vault' ? 'vault' : 'workspace';
  const [activeTab, setActiveTab] = useState<'workspace' | 'vault'>(initialTab);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab');
    if (t === 'vault' || t === 'workspace') setActiveTab(t);
  }, [location.search]);

  // Workspace Shared Files State
  const [files, setFiles] = useState<SharedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingFile, setEditingFile] = useState<SharedFile | null>(null);
  const [editContent, setEditContent] = useState('');

  // HR & Compliance Document Vault State
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [vaultCategory, setVaultCategory] = useState('All');
  const [vaultSearch, setVaultSearch] = useState('');
  const [showVaultUploadModal, setShowVaultUploadModal] = useState(false);
  const [vaultForm, setVaultForm] = useState({
    employeeName: '',
    category: 'Identification & KYC',
    title: '',
    documentNumber: '',
    expiryDate: '',
    notes: ''
  });

  const vaultCategories = [
    'All',
    'Identification & KYC',
    'Educational Credentials',
    'Employment Contract',
    'Visa & Work Permit',
    'Medical & Insurance',
    'Appraisal & Increment'
  ];

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const [filesRes, docsRes] = await Promise.all([
        axios.get('/api/files').catch(() => ({ data: [] })),
        axios.get('/api/hr/documents').catch(() => ({ data: [] }))
      ]);
      setFiles(filesRes.data || []);
      setDocuments(docsRes.data || []);
    } catch (err) {
      console.error('Failed to fetch files', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const handleOpenEdit = (file: SharedFile) => {
    setEditingFile(file);
    setEditContent(file.content || '');
    setShowEditModal(true);
  };

  const handleUpdateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFile) return;
    try {
      await axios.put(`/api/files/${editingFile.id}`, { content: editContent });
      setShowEditModal(false);
      setEditingFile(null);
      fetchFiles();
    } catch (err) {
      alert('Failed to update file details');
    }
  };

  const handleDeleteFile = async (id: string) => {
    if (!window.confirm('Permanently delete this shared file?')) return;
    try {
      await axios.delete(`/api/files/${id}`);
      fetchFiles();
    } catch (err) {
      alert('Failed to delete file');
    }
  };

  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const uploadRes = await axios.post('/api/upload', formData);

      const [channelsRes, usersRes] = await Promise.all([
        axios.get('/api/channels'),
        axios.get('/api/hem/employees')
      ]);

      const channelId = channelsRes.data[0]?.id;
      const userId = usersRes.data[0]?.id;

      if (channelId && userId) {
        await axios.post(`/api/channels/${channelId}/messages`, {
          content: `Uploaded file: ${file.name}`,
          channelId,
          userId,
          fileUrl: uploadRes.data.url
        }).catch(() => {});
      }

      fetchFiles();
    } catch (err) {
      console.error('File upload failed', err);
    } finally {
      setUploading(false);
    }
  };

  const handleVaultUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('/api/hr/documents', vaultForm);
      setShowVaultUploadModal(false);
      setVaultForm({
        employeeName: '',
        category: 'Identification & KYC',
        title: '',
        documentNumber: '',
        expiryDate: '',
        notes: ''
      });
      fetchFiles();
    } catch (err) {
      alert('Failed to upload compliance document');
    }
  };

  const handleVerifyDoc = async (id: string) => {
    await axios.put(`/api/hr/documents/${id}/verify`, { verifiedBy: 'HR Compliance Officer' });
    fetchFiles();
  };

  const handleDeleteVaultDoc = async (id: string) => {
    if (!window.confirm('Delete this compliance document?')) return;
    await axios.delete(`/api/hr/documents/${id}`);
    fetchFiles();
  };

  const getFileNameFromUrl = (url: string) => {
    try {
      const parts = url.split('/');
      const fullName = parts[parts.length - 1];
      const subParts = fullName.split('-');
      if (subParts.length > 1 && !isNaN(Number(subParts[0]))) {
        return subParts.slice(1).join('-');
      }
      return fullName;
    } catch {
      return 'Attachment';
    }
  };

  const filteredVaultDocs = documents.filter(d => {
    const matchesCat = vaultCategory === 'All' || d.category === vaultCategory;
    const matchesSearch =
      d.title?.toLowerCase().includes(vaultSearch.toLowerCase()) ||
      d.employeeName?.toLowerCase().includes(vaultSearch.toLowerCase()) ||
      d.documentNumber?.toLowerCase().includes(vaultSearch.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div>
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <FolderLock className="w-5 h-5 text-blue-600" />
            <span>Unified Files & Compliance Document Vault</span>
          </h2>
          <p className="text-sm text-gray-500">Shared channel attachments and verified HR KYC/contract documents in one place.</p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={fetchFiles}
            className="p-2 text-gray-600 hover:text-blue-600 hover:bg-gray-100 rounded-md transition-colors"
            title="Refresh Files"
          >
            <RefreshCw className="w-5 h-5" />
          </button>

          {activeTab === 'workspace' ? (
            <label className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-4 rounded-xl transition-colors cursor-pointer flex items-center space-x-2">
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
              <input type="file" className="hidden" onChange={handleDirectUpload} disabled={uploading} />
            </label>
          ) : (
            <button
              onClick={() => setShowVaultUploadModal(true)}
              className="bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium py-2 px-4 rounded-xl transition-colors flex items-center space-x-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add Compliance Doc</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified Tabs */}
      <div className="bg-gray-100 p-1 rounded-xl inline-flex gap-1 text-xs font-bold">
        <button
          onClick={() => setActiveTab('workspace')}
          className={`px-4 py-2 rounded-lg transition-all ${activeTab === 'workspace' ? 'bg-white text-blue-600 shadow-xs' : 'text-gray-600'}`}
        >
          Workspace Shared Files ({files.length})
        </button>
        <button
          onClick={() => setActiveTab('vault')}
          className={`px-4 py-2 rounded-lg transition-all ${activeTab === 'vault' ? 'bg-white text-teal-700 shadow-xs' : 'text-gray-600'}`}
        >
          Verified HR & Compliance Vault ({documents.length})
        </button>
      </div>

      {activeTab === 'workspace' ? (
        loading ? (
          <div className="py-12 text-center text-gray-500">Loading workspace files...</div>
        ) : files.length === 0 ? (
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-12 text-center bg-gray-50/50">
            <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-700 font-medium mb-1">No files shared yet</p>
            <p className="text-xs text-gray-400 mb-4">Attach files in chat messages or click Upload File above.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {files.map(file => {
              const fileName = getFileNameFromUrl(file.fileUrl);
              return (
                <div key={file.id} className="border border-gray-200 rounded-xl p-4 hover:shadow-md transition-shadow bg-white flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-start space-x-3 min-w-0">
                        <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                          <FileText className="w-6 h-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-gray-900 text-sm truncate" title={fileName}>
                            {fileName}
                          </h4>
                          <p className="text-xs text-gray-500 truncate">{file.content || 'Shared in chat'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleOpenEdit(file)} className="p-1 text-gray-400 hover:text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDeleteFile(file.id)} className="p-1 text-gray-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-gray-500 mb-4">
                      <div className="flex items-center space-x-1.5">
                        <Hash className="w-3.5 h-3.5 text-gray-400" />
                        <span>{file.channel?.name || 'General'}</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <UserIcon className="w-3.5 h-3.5 text-gray-400" />
                        <span>{file.user?.name || 'Unknown User'}</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        <span>{new Date(file.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  <a
                    href={file.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2 px-3 bg-gray-50 hover:bg-blue-50 hover:text-blue-600 text-gray-700 text-xs font-medium rounded-md transition-colors flex items-center justify-center space-x-2 border border-gray-200"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download / Open</span>
                  </a>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex flex-wrap gap-2">
              {vaultCategories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setVaultCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${vaultCategory === cat ? 'bg-teal-600 text-white border-teal-600' : 'bg-gray-50 text-gray-600 border-gray-200'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                value={vaultSearch}
                onChange={(e) => setVaultSearch(e.target.value)}
                placeholder="Search vault documents..."
                className="w-full pl-9 pr-3 py-2 border rounded-xl text-xs bg-gray-50"
              />
            </div>
          </div>

          {filteredVaultDocs.length === 0 ? (
            <div className="border-2 border-dashed border-gray-200 rounded-xl p-12 text-center text-gray-400 text-sm">
              No HR compliance documents recorded yet. Click "Add Compliance Doc" to store KYC, contracts, or visas.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredVaultDocs.map(doc => (
                <div key={doc.id} className="border border-gray-200 rounded-xl p-4 bg-white space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">{doc.category}</span>
                      <h4 className="font-bold text-gray-900 mt-1.5">{doc.title}</h4>
                      <p className="text-xs text-gray-500">{doc.employeeName} • {doc.documentNumber || 'No Ref'}</p>
                    </div>
                    <button onClick={() => handleDeleteVaultDoc(doc.id)} className="text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                    {doc.verified ? (
                      <span className="text-emerald-600 font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Verified</span>
                    ) : (
                      <button onClick={() => handleVerifyDoc(doc.id)} className="text-amber-600 font-bold flex items-center gap-1 hover:underline">
                        <AlertCircle className="w-3.5 h-3.5" /> Verify Document
                      </button>
                    )}
                    <span className="text-gray-400">Exp: {doc.expiryDate || 'N/A'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Shared File Modal */}
      {showEditModal && editingFile && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-900">Edit File Description</h3>
              <button onClick={() => setShowEditModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleUpdateFile} className="space-y-4">
              <input value={editContent} onChange={(e) => setEditContent(e.target.value)} className="w-full border rounded-xl p-2.5 text-sm" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 text-gray-600 text-sm">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Vault Document Modal */}
      {showVaultUploadModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-gray-900 flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-teal-600" /> Add Compliance Document</h3>
              <button onClick={() => setShowVaultUploadModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleVaultUpload} className="space-y-3 text-xs">
              <input required placeholder="Employee Name" value={vaultForm.employeeName} onChange={e => setVaultForm({ ...vaultForm, employeeName: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <select value={vaultForm.category} onChange={e => setVaultForm({ ...vaultForm, category: e.target.value })} className="w-full border rounded-xl p-2.5 bg-white">
                {vaultCategories.filter(c => c !== 'All').map(c => <option key={c}>{c}</option>)}
              </select>
              <input required placeholder="Document Title (e.g. Signed Employment Contract)" value={vaultForm.title} onChange={e => setVaultForm({ ...vaultForm, title: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <input placeholder="Document / ID Number" value={vaultForm.documentNumber} onChange={e => setVaultForm({ ...vaultForm, documentNumber: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <input type="date" value={vaultForm.expiryDate} onChange={e => setVaultForm({ ...vaultForm, expiryDate: e.target.value })} className="w-full border rounded-xl p-2.5" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowVaultUploadModal(false)} className="px-4 py-2 text-gray-600">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-teal-600 text-white rounded-xl font-bold">Store in Vault</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
