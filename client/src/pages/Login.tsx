import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Check, ChevronRight, LayoutGrid, Monitor, ShieldCheck, Building2 } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState<'staff' | 'company_admin' | 'company_staff'>('staff');
  const [step, setStep] = useState<'login' | 'otp'>('login');

  // States
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [subUsername, setSubUsername] = useState('');
  const [otp, setOtp] = useState('');

  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMsg('');

    try {
      if (authMode === 'staff') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: identifier, password })
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Login failed');
          return;
        }
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        if (data.user?.role === 'Customer' || data.user?.role === 'Customer/External') {
          navigate('/client-portal');
        } else {
          navigate('/');
        }
        return;
      }

      const payload = authMode === 'company_staff'
        ? { email: identifier, subUsername, password }
        : { email: identifier, password };

      const res = await fetch('/api/auth/company-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        return;
      }

      setStep('otp');
      setMsg(data.message + (data.fallbackOtp ? ` (Test OTP: ${data.fallbackOtp})` : ''));
    } catch {
      setError('Network error');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: identifier, otp })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid OTP');
        return;
      }

      localStorage.setItem('token', data.token || 'client-token');
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate('/client-portal');
    } catch {
      setError('Network error');
    }
  };

  const switchMode = (mode: 'staff' | 'company_admin' | 'company_staff') => {
    setAuthMode(mode);
    setStep('login');
    setError('');
    setMsg('');
  };

  if (authMode === 'company_staff') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0c] font-sans p-4 relative overflow-hidden">
        <div className="absolute top-0 w-full h-[500px] bg-gradient-to-b from-purple-900/20 to-transparent pointer-events-none" />

        <div className="absolute top-8 right-8 flex gap-4">
          <button onClick={() => switchMode('staff')} className="text-sm font-semibold text-gray-400 hover:text-white transition-colors">
            Staff Workspace Login
          </button>
          <button onClick={() => switchMode('company_admin')} className="text-sm font-semibold text-purple-400 hover:text-purple-300 transition-colors">
            Company Admin Login
          </button>
        </div>

        <div className="w-full max-w-sm bg-[#111114] border border-white/10 rounded-[2rem] p-8 sm:p-10 shadow-2xl relative z-10 backdrop-blur-xl">
          <div className="flex flex-col items-center mb-8">
            <div className="w-10 h-10 bg-purple-600 rounded-xl flex items-center justify-center mb-4 shadow-lg shadow-purple-600/20">
              <LayoutGrid className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight mb-1">Company Sub-User Portal</h2>
            <p className="text-sm text-gray-400 font-medium">Sign in with company email & sub-username</p>
          </div>

          {error && <div className="text-red-400 text-sm mb-4 font-medium text-center">{error}</div>}
          {msg && <div className="text-green-400 text-sm mb-4 font-medium text-center">{msg}</div>}

          {step === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Company Email</label>
                <input type="email" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="w-full px-4 py-3 bg-transparent border border-white/10 rounded-xl focus:outline-none focus:border-purple-500 text-white text-sm placeholder-gray-600" placeholder="name@company.com" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Sub-Username</label>
                <input type="text" required value={subUsername} onChange={(e) => setSubUsername(e.target.value)} className="w-full px-4 py-3 bg-transparent border border-white/10 rounded-xl focus:outline-none focus:border-purple-500 text-white text-sm placeholder-gray-600" placeholder="jane.doe" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-400 mb-1.5">Password</label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-4 py-3 bg-transparent border border-white/10 rounded-xl focus:outline-none focus:border-purple-500 text-white text-sm placeholder-gray-600" placeholder="••••••••" />
              </div>
              <button type="submit" className="w-full py-3 mt-2 bg-[#7c3aed] hover:bg-[#6d28d9] text-white font-semibold rounded-xl transition-all shadow-lg shadow-purple-600/20">
                Request OTP & Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div className="text-center p-3 border border-purple-500/30 bg-purple-500/10 rounded-xl mb-2">
                <Mail className="w-6 h-6 text-purple-400 mx-auto mb-2" />
                <p className="text-xs text-gray-300">Enter the OTP sent to <b>{identifier}</b></p>
              </div>
              <input type="text" required value={otp} onChange={(e) => setOtp(e.target.value)} className="w-full px-4 py-4 text-center tracking-[0.5em] font-mono text-xl bg-transparent border border-white/10 rounded-xl focus:outline-none focus:border-purple-500 text-white" placeholder="000000" maxLength={6} />
              <button type="submit" className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl transition-all">
                Verify OTP
              </button>
            </form>
          )}

          <div className="mt-8 text-center text-xs text-gray-500 font-medium">
            Need an account? <Link to="/register?mode=company" className="text-purple-400 hover:text-purple-300 ml-1">Register here &rarr;</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex w-full bg-white font-sans">
      <div className="w-full lg:w-[45%] xl:w-[38%] flex flex-col p-8 sm:p-12 xl:p-14 relative">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-purple-600 rounded-md" />
            <span className="font-bold text-lg text-gray-900 tracking-tight">Athena Business OS</span>
          </div>
          <Link to="/register" className="text-xs font-semibold text-purple-600 hover:underline">
            Create account
          </Link>
        </div>

        <div className="flex-1 flex flex-col justify-center max-w-sm mx-auto w-full">
          {/* Unified Auth Mode Selector */}
          <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl mb-6 text-xs font-bold">
            <button
              type="button"
              onClick={() => switchMode('staff')}
              className={`py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all ${authMode === 'staff' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-800'}`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>Staff Workspace</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('company_admin')}
              className={`py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all ${authMode === 'company_admin' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-800'}`}
            >
              <Building2 className="w-3.5 h-3.5 text-purple-600" />
              <span>Company Portal</span>
            </button>
          </div>

          <h1 className="text-4xl font-semibold tracking-tight text-gray-900 mb-2">
            Welcome <span className="text-purple-500">back.</span>
          </h1>
          <p className="text-gray-500 text-sm mb-6">
            {authMode === 'staff'
              ? 'Sign in with your username or email to access ERP, CRM & HR.'
              : 'Sign in to your Company Client Portal with 2FA email OTP.'}
          </p>

          {error && <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs font-semibold mb-4 text-center">{error}</div>}
          {msg && <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-semibold mb-4 text-center">{msg}</div>}

          {step === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5 uppercase tracking-wide">
                  {authMode === 'staff' ? 'Username or Email' : 'Company Email'}
                </label>
                <input
                  type={authMode === 'staff' ? 'text' : 'email'}
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                  placeholder={authMode === 'staff' ? 'admin or user@company.com' : 'billing@acme.com'}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5 uppercase tracking-wide">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                  placeholder="••••••••"
                />
              </div>
              <button type="submit" className="w-full py-3.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-full shadow-lg shadow-purple-600/30 transition-all flex items-center justify-center gap-2">
                {authMode === 'staff' ? 'Sign In to Workspace' : 'Send Login OTP'} <ChevronRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5 uppercase tracking-wide">Enter 6-Digit OTP</label>
                <input type="text" required value={otp} onChange={(e) => setOtp(e.target.value)} className="w-full px-4 py-4 text-center tracking-[0.5em] font-mono text-xl bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="000000" maxLength={6} />
              </div>
              <button type="submit" className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-full shadow-lg transition-all">
                Verify & Access Portal
              </button>
            </form>
          )}

          <p className="text-center text-xs text-gray-400 mt-6">
            Don't have an account?{' '}
            <Link to={authMode === 'staff' ? '/register' : '/register?mode=company'} className="text-purple-600 font-semibold hover:underline">
              Create now
            </Link>
          </p>
        </div>

        <div className="mt-6 flex items-center gap-6 text-xs font-semibold text-gray-400">
          <button onClick={() => switchMode('company_staff')} className="hover:text-gray-900 transition-colors flex items-center gap-1">
            <Monitor className="w-3.5 h-3.5" /> Sub-User Login
          </button>
        </div>
      </div>

      <div className="hidden lg:flex flex-1 bg-[#0a0a0c] relative overflow-hidden flex-col items-center justify-center p-12">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-purple-600/20 rounded-full blur-[120px] pointer-events-none" />
        <div className="relative z-10 max-w-xl text-center flex flex-col items-center">
          <h2 className="text-5xl xl:text-6xl font-bold text-white tracking-tight mb-1 leading-tight">
            Your entire <br />business. <span className="text-purple-500">Unified.</span>
          </h2>
          <div className="mt-12 w-full max-w-sm bg-[#111114] border border-white/5 rounded-2xl p-4 shadow-2xl backdrop-blur-sm">
            <div className="flex items-center gap-3 mb-6 border-b border-white/5 pb-4">
              <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center">
                <Check className="w-4 h-4 text-white" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-white">Athena ERP Assistant</p>
                <p className="text-xs text-purple-400">Online</p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex justify-end">
                <div className="bg-purple-600 text-white text-sm px-4 py-2 rounded-2xl rounded-tr-sm inline-block">
                  Can you generate the Q3 sales report?
                </div>
              </div>
              <div className="flex justify-start">
                <div className="bg-[#1c1c21] text-gray-300 text-sm px-4 py-2 rounded-2xl rounded-tl-sm inline-block max-w-[85%] border border-white/5">
                  Absolutely. Financial ledgers, CRM pipeline, and HR operations are synced in real time.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
