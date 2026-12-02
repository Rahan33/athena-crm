import { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Building2, Users } from 'lucide-react';

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialMode = new URLSearchParams(location.search).get('mode') === 'company' ? 'company' : 'staff';
  const [mode, setMode] = useState<'staff' | 'company'>(initialMode);

  useEffect(() => {
    const qMode = new URLSearchParams(location.search).get('mode');
    if (qMode === 'company' || qMode === 'staff') setMode(qMode);
  }, [location.search]);

  const [staffData, setStaffData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    department: 'Engineering'
  });

  const [companyData, setCompanyData] = useState({
    companyName: '',
    email: '',
    password: ''
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const endpoint = mode === 'staff' ? '/api/auth/register' : '/api/auth/company-register';
      const payload = mode === 'staff' ? staffData : companyData;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed');
        return;
      }

      setSuccess(
        mode === 'staff'
          ? 'Registration successful! Pending admin approval. Redirecting to login...'
          : 'Company registered successfully! Redirecting to login...'
      );
      setTimeout(() => navigate('/login'), 2000);
    } catch {
      setError('Network error or server is down');
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-6">
          {mode === 'staff' ? (
            <Users className="w-10 h-10 text-blue-600 mx-auto mb-3" />
          ) : (
            <Building2 className="w-10 h-10 text-purple-600 mx-auto mb-3" />
          )}
          <h1 className={`text-2xl font-black ${mode === 'staff' ? 'text-blue-600' : 'text-purple-600'}`}>
            {mode === 'staff' ? 'Athena Staff Registration' : 'Company Portal Registration'}
          </h1>
          <p className="text-gray-500 mt-1 text-sm">
            {mode === 'staff' ? 'Request employee access to Athena Workspace' : 'Create your secure client & sub-user portal'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl mb-6 text-xs font-bold">
          <button
            type="button"
            onClick={() => { setMode('staff'); setError(''); setSuccess(''); }}
            className={`py-2 rounded-lg transition-all ${mode === 'staff' ? 'bg-white text-blue-600 shadow-xs' : 'text-gray-500'}`}
          >
            Staff Account
          </button>
          <button
            type="button"
            onClick={() => { setMode('company'); setError(''); setSuccess(''); }}
            className={`py-2 rounded-lg transition-all ${mode === 'company' ? 'bg-white text-purple-600 shadow-xs' : 'text-gray-500'}`}
          >
            Company Portal
          </button>
        </div>

        {error && <div className="bg-red-50 text-red-600 p-3 rounded-xl text-sm mb-4 font-semibold text-center">{error}</div>}
        {success && <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl text-sm mb-4 font-semibold text-center border border-emerald-200">{success}</div>}

        {mode === 'staff' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700">Full Name</label>
              <input type="text" required value={staffData.name} onChange={(e) => setStaffData({ ...staffData, name: e.target.value })} className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Username</label>
              <input type="text" required value={staffData.username} onChange={(e) => setStaffData({ ...staffData, username: e.target.value })} className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Email Address</label>
              <input type="email" required value={staffData.email} onChange={(e) => setStaffData({ ...staffData, email: e.target.value })} className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Department</label>
              <select value={staffData.department} onChange={(e) => setStaffData({ ...staffData, department: e.target.value })} className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="Engineering">Engineering</option>
                <option value="Sales">Sales & CRM</option>
                <option value="Marketing">Marketing</option>
                <option value="HR">Human Resources</option>
                <option value="Finance">Finance</option>
                <option value="Support">Customer Support</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Password</label>
              <input type="password" required value={staffData.password} onChange={(e) => setStaffData({ ...staffData, password: e.target.value })} className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <button type="submit" className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition-all">
              Submit Registration
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700">Company Name</label>
              <input type="text" required value={companyData.companyName} onChange={(e) => setCompanyData({ ...companyData, companyName: e.target.value })} className="mt-1 w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="Acme Corp" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Billing Email</label>
              <input type="email" required value={companyData.email} onChange={(e) => setCompanyData({ ...companyData, email: e.target.value })} className="mt-1 w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="billing@acme.com" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Secure Password</label>
              <input type="password" required value={companyData.password} onChange={(e) => setCompanyData({ ...companyData, password: e.target.value })} className="mt-1 w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="••••••••" />
            </div>
            <button type="submit" className="w-full py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-md transition-all">
              Register Company
            </button>
          </form>
        )}

        <div className="mt-6 text-center text-sm text-gray-600">
          Already have an account?{' '}
          <Link to="/login" className="text-blue-600 font-bold hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
