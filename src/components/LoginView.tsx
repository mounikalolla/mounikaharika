import React, { useState, useEffect } from 'react';
import { User, Mail, Smartphone, ArrowRight, Lock, CheckCircle2, AlertCircle, RefreshCw, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import SachivalayamLogo from './SachivalayamLogo';
import { AP_DISTRICTS } from '../data/andhraLocations';
import { CitizenProfile } from '../types';

interface LoginViewProps {
  onLogin: (profile: CitizenProfile, token: string) => void;
  lang: 'EN' | 'TE';
  initialTab?: 'signin' | 'register' | 'admin';
  redirectNotice?: string | null;
}

export default function LoginView({ onLogin, lang, initialTab = 'signin', redirectNotice }: LoginViewProps) {
  // Tabs: 'signin' | 'register' | 'admin'
  const [tab, setTab] = useState<'signin' | 'register' | 'admin'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Form states - Registration
  const [regName, setRegName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regDistrict, setRegDistrict] = useState('Visakhapatnam');
  const [regMandal, setRegMandal] = useState('Visakhapatnam Urban');
  const [regWard, setRegWard] = useState('Ward 12');
  const [regEmail, setRegEmail] = useState(''); // OPTIONAL
  const [regPassword, setRegPassword] = useState('');

  // Form states - Sign In
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Form states - Admin (Strictly empty, no autofill)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Password visibility toggles
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // Selected district mandal list
  const currentDistrictObj = AP_DISTRICTS.find(d => d.district === regDistrict) || AP_DISTRICTS[0];
  const mandalsList = currentDistrictObj.mandals;
  const currentMandalObj = mandalsList.find(m => m.name === regMandal) || mandalsList[0];
  const wardsList = currentMandalObj?.wards || ["Ward 1", "Ward 2", "Main Village"];

  const handleDistrictChange = (dName: string) => {
    setRegDistrict(dName);
    const dObj = AP_DISTRICTS.find(d => d.district === dName);
    if (dObj && dObj.mandals.length > 0) {
      setRegMandal(dObj.mandals[0].name);
      setRegWard(dObj.mandals[0].wards[0] || 'Ward 1');
    }
  };

  const handleMandalChange = (mName: string) => {
    setRegMandal(mName);
    const mObj = mandalsList.find(m => m.name === mName);
    if (mObj && mObj.wards.length > 0) {
      setRegWard(mObj.wards[0]);
    }
  };

  // Register Citizen (Direct submission without OTP)
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!regName.trim()) {
      setError(lang === 'EN' ? "Full Name is required." : "పూర్తి పేరు తప్పనిసరి.");
      return;
    }
    const cleanMobile = regMobile.replace(/[^0-9]/g, '');
    const mobile10 = cleanMobile.length === 12 && cleanMobile.startsWith('91') ? cleanMobile.slice(2) : cleanMobile;
    if (mobile10.length !== 10) {
      setError(lang === 'EN' ? "Please enter a valid 10-digit mobile number." : "సరైన 10 అంకెల మొబైల్ నెంబర్ నమోదు చేయండి.");
      return;
    }
    if (!regPassword || regPassword.length < 6) {
      setError(lang === 'EN' ? "Password must be at least 6 characters long." : "పాస్‌వర్డ్ కనీసం 6 అక్షరాలు ఉండాలి.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          name: regName.trim(),
          mobile: mobile10,
          district: regDistrict,
          mandal: regMandal,
          wardNo: regWard,
          email: regEmail.trim() || undefined,
          password: regPassword
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
      } else {
        setSuccess(lang === 'EN' ? "Registration successful! Signing in..." : "నమోదు విజయవంతమైంది! లాగిన్ అవుతోంది...");
        setTimeout(() => {
          onLogin(data.user, data.token);
        }, 400);
      }
    } catch {
      setError("Registration service unavailable. Please check connection.");
    } finally {
      setLoading(false);
    }
  };

  // Sign In Citizen (Direct login with Mobile/Email and Password, no OTP)
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!loginIdentifier.trim() || !loginPassword.trim()) {
      setError(lang === 'EN' ? "Please enter your Mobile/Email and Password." : "మొబైల్/ఈమెయిల్ మరియు పాస్‌వర్డ్ నమోదు చేయండి.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          identifier: loginIdentifier.trim(),
          password: loginPassword
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid login credentials.");
      } else {
        onLogin(data.user, data.token);
      }
    } catch {
      setError("Login service unavailable.");
    } finally {
      setLoading(false);
    }
  };

  // Admin Sign In
  const handleAdminSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!adminEmail.trim() || !adminPassword.trim()) {
      setError("Please enter your Admin Email and Password.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          email: adminEmail.trim(),
          password: adminPassword
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid admin credentials.");
      } else {
        onLogin(data.user, data.token);
      }
    } catch {
      setError("Admin authentication service unavailable.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto my-8 animate-fade-in" id="login-view-root">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
        {/* Card Header styling with AP Emblem */}
        <div className="bg-gradient-to-br from-blue-900 via-blue-950 to-indigo-950 p-6 text-white text-center relative">
          <div className="flex justify-center mb-3">
            <SachivalayamLogo size="md" className="w-16 h-16" />
          </div>
          <h2 className="text-xl font-extrabold tracking-tight">
            {tab === 'admin' 
              ? "Sachivalayam Officer / Admin Portal" 
              : tab === 'register' 
                ? "New Citizen Registration" 
                : "Citizen Authentication Portal"}
          </h2>
          <p className="text-xs text-blue-200/90 leading-relaxed mt-1 px-2">
            Government of Andhra Pradesh • Grama / Ward Sachivalayam Portal
          </p>

          {/* Tab Buttons */}
          <div className="grid grid-cols-3 gap-1 bg-black/30 p-1 rounded-xl mt-4 text-xs font-bold">
            <button
              type="button"
              onClick={() => { setTab('signin'); setError(null); }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${tab === 'signin' ? 'bg-blue-600 text-white shadow-sm' : 'text-blue-200 hover:text-white'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setTab('register'); setError(null); }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${tab === 'register' ? 'bg-blue-600 text-white shadow-sm' : 'text-blue-200 hover:text-white'}`}
            >
              New Citizen
            </button>
            <button
              type="button"
              onClick={() => { setTab('admin'); setError(null); }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${tab === 'admin' ? 'bg-amber-600 text-white shadow-sm' : 'text-blue-200 hover:text-white'}`}
            >
              Admin Portal
            </button>
          </div>
        </div>

        {/* Feedback & Redirect Notice messages */}
        {redirectNotice && tab !== 'admin' && (
          <div className="mx-6 mt-4 p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 font-bold flex items-center gap-2" id="login-redirect-notice">
            <ShieldCheck className="w-4 h-4 shrink-0 text-blue-700" />
            <span>{redirectNotice}</span>
          </div>
        )}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Tab 1: Citizen Sign In */}
        {tab === 'signin' && (
          <form onSubmit={handleSignIn} className="p-6 md:p-8 space-y-4 text-left">
            <div className="space-y-1">
              <label className="text-slate-700 font-extrabold text-xs block">
                Mobile Number or Email <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  placeholder="E.g. 9876543210 or email"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 pl-10 pr-4 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 font-extrabold text-xs block">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 pl-10 pr-10 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  id="login-password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(prev => !prev)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  title={showLoginPassword ? 'Hide password' : 'Show password'}
                  id="toggle-login-password-btn"
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-lg hover:shadow-xl transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider mt-4 disabled:opacity-50"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              Sign In
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setTab('register')}
                className="text-xs text-blue-700 font-bold hover:underline cursor-pointer"
              >
                New user? Register
              </button>
            </div>
          </form>
        )}

        {/* Tab 2: New Citizen Registration */}
        {tab === 'register' && (
          <form onSubmit={handleRegister} className="p-6 md:p-8 space-y-4 text-left">
            {/* Full Name */}
            <div className="space-y-1">
              <label className="text-slate-700 font-extrabold text-xs block">
                Full Name (as per Aadhaar) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  placeholder="E.g. Venkatesh Rao"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 pl-10 pr-4 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>
            </div>

            {/* Mobile Number (clean, no OTP button) */}
            <div className="space-y-1">
              <label className="text-slate-700 font-extrabold text-xs block">
                Mobile Number (Indian 10-digit) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Smartphone className="w-4 h-4" />
                </span>
                <input
                  type="tel"
                  placeholder="9876543210"
                  maxLength={10}
                  value={regMobile}
                  onChange={(e) => setRegMobile(e.target.value.replace(/[^0-9]/g, ''))}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 pl-10 pr-4 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>
            </div>

            {/* Location: District Dropdown (26 AP Districts) */}
            <div className="space-y-1">
              <label className="text-slate-700 font-extrabold text-xs block">
                Andhra Pradesh District <span className="text-red-500">*</span>
              </label>
              <select
                value={regDistrict}
                onChange={(e) => handleDistrictChange(e.target.value)}
                required
                className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white cursor-pointer"
              >
                {AP_DISTRICTS.map(d => (
                  <option key={d.district} value={d.district}>
                    {d.district} ({d.districtTe})
                  </option>
                ))}
              </select>
            </div>

            {/* Location: Dynamic Mandal Dropdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-slate-700 font-extrabold text-xs block">
                  Mandal <span className="text-red-500">*</span>
                </label>
                <select
                  value={regMandal}
                  onChange={(e) => handleMandalChange(e.target.value)}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white cursor-pointer"
                >
                  {mandalsList.map(m => (
                    <option key={m.name} value={m.name}>
                      {m.name} ({m.nameTe})
                    </option>
                  ))}
                </select>
              </div>

              {/* Location: Dynamic Ward / Village */}
              <div className="space-y-1">
                <label className="text-slate-700 font-extrabold text-xs block">
                  Ward / Village <span className="text-red-500">*</span>
                </label>
                <select
                  value={regWard}
                  onChange={(e) => setRegWard(e.target.value)}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white cursor-pointer"
                >
                  {wardsList.map(w => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Email Address - Label "Email Address" + green Optional badge, clean placeholder */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-slate-700 font-extrabold text-xs block">
                  Email Address
                </label>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-bold uppercase">
                  Optional
                </span>
              </div>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  placeholder="citizen@example.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 pl-10 pr-4 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1">
              <label className="text-slate-700 font-extrabold text-xs block">
                Create Account Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type={showRegPassword ? 'text' : 'password'}
                  placeholder="Minimum 6 characters"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 pl-10 pr-10 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  id="register-password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword(prev => !prev)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                  title={showRegPassword ? 'Hide password' : 'Show password'}
                  id="toggle-register-password-btn"
                >
                  {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-lg hover:shadow-xl transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider mt-4 disabled:opacity-50"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Complete Registration
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setTab('signin')}
                className="text-xs text-blue-700 font-bold hover:underline cursor-pointer"
              >
                Already registered? Sign In here
              </button>
            </div>
          </form>
        )}

        {/* Tab 3: Admin Portal (Strictly empty input fields, no autofill, no exposed credentials) */}
        {tab === 'admin' && (
          <form onSubmit={handleAdminSignIn} className="p-6 md:p-8 space-y-4 text-left">
            <div className="space-y-1">
              <label className="text-slate-700 font-extrabold text-xs block">
                Admin Email <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  placeholder="Enter admin email address"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  required
                  autoComplete="off"
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 pl-10 pr-4 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-600 focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-slate-700 font-extrabold text-xs block">
                Admin Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type={showAdminPassword ? 'text' : 'password'}
                  placeholder="Enter admin password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  required
                  autoComplete="off"
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 pl-10 pr-10 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-600 focus:bg-white"
                  id="admin-login-password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPassword(prev => !prev)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showAdminPassword ? 'Hide admin password' : 'Show admin password'}
                  title={showAdminPassword ? 'Hide admin password' : 'Show admin password'}
                  id="toggle-admin-password-btn"
                >
                  {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-amber-700 hover:bg-amber-800 text-white font-extrabold text-xs rounded-xl shadow-lg hover:shadow-xl transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider mt-4 disabled:opacity-50"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
              Authenticate as Administrator
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
