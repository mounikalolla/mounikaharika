import React, { useState } from 'react';
import { CitizenProfile } from '../types';
import SachivalayamLogo from './SachivalayamLogo';
import { 
  Languages, 
  User, 
  LogOut, 
  ChevronDown, 
  Menu, 
  X,
  LayoutDashboard,
  Home,
  Layers,
  ShieldAlert,
  Sparkles,
  Activity,
  ShieldCheck
} from 'lucide-react';

interface HeaderProps {
  profile: CitizenProfile | null;
  lang: 'EN' | 'TE';
  setLang: (l: 'EN' | 'TE') => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
  fontSize: 'sm' | 'md' | 'lg';
  setFontSize: (v: 'sm' | 'md' | 'lg') => void;
  activeTab: string;
  setActiveTab: (t: string) => void;
  notifications: string[];
  clearNotifications: () => void;
  isLoggedIn: boolean;
  onLogout: () => void;
  onNavigateHome?: () => void;
  onNavigateSchemes?: () => void;
  onNavigateTracking?: () => void;
  onNavigateAdmin?: () => void;
}

export default function Header({
  profile,
  lang,
  setLang,
  activeTab,
  setActiveTab,
  isLoggedIn,
  onLogout,
  onNavigateHome,
  onNavigateSchemes,
  onNavigateTracking,
  onNavigateAdmin
}: HeaderProps) {
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Translations
  const t = {
    EN: {
      portalName: "Digital Sachivalayam",
      tagline: "Grama & Ward e-Governance",
      dashboard: "My Dashboard",
      home: "Home",
      schemes: "Services",
      tracking: "Tracking",
      report: "Report",
      admin: "Admin",
      uidVerified: "Aadhaar Verified",
      district: "District",
      ward: "Ward No",
      signIn: "Sign In",
      signOut: "Sign Out",
      viewProfile: "View My Citizen Profile"
    },
    TE: {
      portalName: "డిజిటల్ సచివాలయం",
      tagline: "గ్రామ & వార్డు ఇ-గవర్నెన్స్",
      dashboard: "నా డ్యాష్‌బోర్డ్",
      home: "హోమ్",
      schemes: "సేవలు",
      tracking: "ట్రాకింగ్",
      report: "రిపోర్ట్",
      admin: "అడ్మిన్",
      uidVerified: "ఆధార్ ధృవీకరించబడింది",
      district: "జిల్లా",
      ward: "వార్డు నెంబర్",
      signIn: "లాగిన్",
      signOut: "లాగ్ అవుట్",
      viewProfile: "నా పౌర వివరాలు"
    }
  }[lang];

  const handleSchemesClick = () => {
    setMobileMenuOpen(false);
    if (onNavigateSchemes) {
      onNavigateSchemes();
    } else {
      setActiveTab('home');
      setTimeout(() => {
        const el = document.getElementById('schemes-grid-section');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 80);
    }
  };

  const handleHomeClick = () => {
    setMobileMenuOpen(false);
    if (onNavigateHome) {
      onNavigateHome();
    } else {
      setActiveTab('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleDashboardClick = () => {
    setActiveTab('dashboard');
    setMobileMenuOpen(false);
  };

  const handleTrackingClick = () => {
    setMobileMenuOpen(false);
    if (onNavigateTracking) {
      onNavigateTracking();
    } else {
      setActiveTab('dashboard');
    }
  };

  const handleReportClick = () => {
    setActiveTab('transparency');
    setMobileMenuOpen(false);
  };

  const handleAdminClick = () => {
    setMobileMenuOpen(false);
    if (onNavigateAdmin) {
      onNavigateAdmin();
    } else {
      setActiveTab('admin');
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-blue-800 text-white shadow-md border-b border-blue-700/80" id="portal-header">
      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 md:gap-4" id="header-main-bar">
        
        {/* 1. LEFT SIDE: ☰ My Dashboard | Digital Sachivalayam Logo */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0" id="header-left-section">
          <button
            type="button"
            onClick={handleDashboardClick}
            className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition duration-150 cursor-pointer border ${
              activeTab === 'dashboard'
                ? 'bg-blue-900 border-sky-400/50 text-white shadow-inner ring-1 ring-sky-400/40'
                : 'bg-blue-900/50 hover:bg-blue-900 border-blue-700/60 text-sky-100 hover:text-white'
            }`}
            id="nav-left-dashboard-btn"
            title="My Dashboard"
          >
            <Menu className="w-4 h-4 text-sky-300 shrink-0" aria-label="Menu" />
            <span className="font-extrabold tracking-tight whitespace-nowrap">
              {t.dashboard}
            </span>
          </button>

          <span className="text-blue-400/60 font-light select-none text-base">|</span>

          {/* Clickable Digital Sachivalayam Logo & Brand -> Home */}
          <button
            type="button"
            onClick={handleHomeClick}
            className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group text-left bg-transparent border-0 p-0"
            id="header-brand-logo"
            title="Digital Sachivalayam Home"
          >
            <div className="w-8 h-8 rounded-full bg-white/10 p-0.5 border border-sky-300/40 group-hover:scale-105 transition-transform shrink-0 flex items-center justify-center">
              <SachivalayamLogo size="sm" className="w-7 h-7" />
            </div>
            <div className="hidden sm:block text-left">
              <h1 className="text-sm md:text-base font-black tracking-tight text-white leading-tight group-hover:text-sky-200 transition-colors">
                {t.portalName}
              </h1>
              <p className="text-[9px] uppercase font-bold tracking-wider text-sky-200/80 leading-none">
                {t.tagline}
              </p>
            </div>
            <span className="sm:hidden text-xs font-black tracking-tight text-white group-hover:text-sky-200">
              {lang === 'EN' ? 'Sachivalayam' : 'సచివాలయం'}
            </span>
          </button>
        </div>

        {/* 2. MIDDLE SECTION: Home | Services | Tracking | Report | Admin */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-1.5 text-xs lg:text-sm font-semibold" id="desktop-middle-nav">
          <button
            type="button"
            onClick={handleHomeClick}
            className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition ${
              activeTab === 'home'
                ? 'bg-blue-900/90 text-white font-extrabold border border-blue-600/50 shadow-xs'
                : 'text-blue-100 hover:text-white hover:bg-blue-900/40'
            }`}
            id="nav-middle-home-btn"
          >
            {t.home}
          </button>

          <span className="text-blue-400/50 select-none text-xs">|</span>

          <button
            type="button"
            onClick={handleSchemesClick}
            className="px-2.5 py-1.5 rounded-lg cursor-pointer transition text-blue-100 hover:text-white hover:bg-blue-900/40 font-semibold"
            id="nav-middle-schemes-btn"
          >
            {t.schemes}
          </button>

          <span className="text-blue-400/50 select-none text-xs">|</span>

          <button
            type="button"
            onClick={handleTrackingClick}
            className="px-2.5 py-1.5 rounded-lg cursor-pointer transition flex items-center gap-1 text-blue-100 hover:text-white hover:bg-blue-900/40 font-semibold"
            id="nav-middle-tracking-btn"
          >
            <Activity className="w-3.5 h-3.5 text-sky-300" />
            <span>{t.tracking}</span>
          </button>

          <span className="text-blue-400/50 select-none text-xs">|</span>

          <button
            type="button"
            onClick={handleReportClick}
            className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition flex items-center gap-1 ${
              activeTab === 'transparency'
                ? 'bg-amber-500/20 text-amber-300 font-extrabold border border-amber-400/40 shadow-xs'
                : 'text-blue-100 hover:text-white hover:bg-blue-900/40'
            }`}
            id="nav-middle-report-btn"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            <span>{t.report}</span>
          </button>

          <span className="text-blue-400/50 select-none text-xs">|</span>

          <button
            type="button"
            onClick={handleAdminClick}
            className={`px-2.5 py-1.5 rounded-lg cursor-pointer transition flex items-center gap-1 ${
              activeTab === 'admin'
                ? 'bg-amber-500 text-blue-950 font-extrabold shadow-xs'
                : 'text-blue-100 hover:text-white hover:bg-blue-900/40'
            }`}
            id="nav-middle-admin-btn"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
            <span>{t.admin}</span>
          </button>
        </nav>

        {/* 3. RIGHT SIDE: Language selection | Sign In */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0" id="header-right-section">
          <button 
            type="button"
            onClick={() => setLang(lang === 'EN' ? 'TE' : 'EN')}
            className="flex items-center gap-1.5 hover:text-white transition cursor-pointer text-xs font-bold bg-blue-900 hover:bg-blue-950 px-2.5 sm:px-3 py-1.5 rounded-full text-sky-200 border border-blue-700/70 shadow-xs"
            id="lang-toggle-btn"
            title="Switch Language"
          >
            <Languages className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span>{lang === 'EN' ? 'తెలుగు' : 'English'}</span>
          </button>

          {isLoggedIn && profile ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 bg-blue-900/80 border border-blue-700/80 hover:bg-blue-900 rounded-full transition duration-150 cursor-pointer text-xs shadow-xs"
                id="user-profile-menu"
              >
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-amber-400 border border-white text-blue-950 flex items-center justify-center font-black text-xs shadow-xs shrink-0">
                  {profile.name ? profile.name.charAt(0) : 'C'}
                </div>
                <div className="hidden lg:block text-left">
                  <p className="font-bold text-white truncate max-w-[90px] leading-tight text-xs">{profile.name}</p>
                </div>
                <ChevronDown className="w-3 h-3 text-sky-200" />
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white text-slate-800 border border-slate-200 rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-in text-left">
                  <div className="p-4 bg-gradient-to-br from-blue-800 to-blue-950 text-white">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-full bg-amber-400 text-blue-950 font-black text-lg flex items-center justify-center border-2 border-white/40 shadow-xs">
                        {profile.name ? profile.name.charAt(0) : 'C'}
                      </div>
                      <div className="overflow-hidden">
                        <h4 className="font-black truncate text-sm">{profile.name}</h4>
                        <p className="text-[11px] text-blue-200 truncate">{profile.email || `+91 ${profile.mobile}`}</p>
                      </div>
                    </div>
                    
                    <div className="mt-2.5 pt-2 border-t border-blue-700/60 flex items-center justify-between text-[10px] font-mono">
                      <span className="flex items-center gap-1 text-emerald-300 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                        {t.uidVerified}
                      </span>
                      <span>UID: {profile.uid}</span>
                    </div>
                  </div>

                  <div className="p-2.5 text-xs text-slate-600 bg-slate-50 border-b border-slate-150 flex justify-between px-4">
                    <span>{t.district}: <strong className="text-slate-900">{profile.district}</strong></span>
                    <span>{t.ward}: <strong className="text-slate-900">{profile.wardNo}</strong></span>
                  </div>

                  <div className="p-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('dashboard');
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-900 rounded-xl flex items-center gap-2 cursor-pointer font-bold transition"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5 text-blue-700" />
                      {t.viewProfile}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleAdminClick();
                        setProfileDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-amber-800 hover:bg-amber-50 rounded-xl flex items-center gap-2 cursor-pointer font-bold transition"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>Admin Management Portal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        onLogout();
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 rounded-xl flex items-center gap-2 cursor-pointer font-bold transition"
                    >
                      <LogOut className="w-3.5 h-3.5 text-rose-600" />
                      {t.signOut}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setActiveTab('login');
              }}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 border border-amber-400 text-white rounded-full transition duration-150 cursor-pointer text-xs font-extrabold shadow-sm hover:shadow-md uppercase tracking-wider"
              id="header-login-btn"
            >
              <User className="w-3.5 h-3.5" />
              <span>{t.signIn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 rounded-lg bg-blue-900/60 border border-blue-700/60 text-sky-200 hover:text-white cursor-pointer"
            aria-label="Toggle navigation options"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Drawer / Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-blue-900 border-t border-blue-700/80 px-4 py-3 space-y-2 animate-fade-in text-left">
          <div className="grid grid-cols-3 gap-2 pb-2 border-b border-blue-800">
            <button
              type="button"
              onClick={handleHomeClick}
              className={`py-2 px-3 text-center rounded-xl text-xs font-bold transition flex flex-col items-center gap-1 ${
                activeTab === 'home' ? 'bg-blue-800 text-white border border-sky-400/40' : 'bg-blue-950/40 text-blue-200'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>{t.home}</span>
            </button>

            <button
              type="button"
              onClick={handleSchemesClick}
              className="py-2 px-3 text-center rounded-xl text-xs font-bold transition flex flex-col items-center gap-1 bg-blue-950/40 text-blue-200 hover:text-white"
            >
              <Layers className="w-4 h-4" />
              <span>{t.schemes}</span>
            </button>

            <button
              type="button"
              onClick={handleTrackingClick}
              className="py-2 px-3 text-center rounded-xl text-xs font-bold transition flex flex-col items-center gap-1 bg-blue-950/40 text-sky-200 hover:text-white"
            >
              <Activity className="w-4 h-4" />
              <span>{t.tracking}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pb-2 border-b border-blue-800">
            <button
              type="button"
              onClick={handleReportClick}
              className={`py-2 px-3 text-center rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                activeTab === 'transparency' ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40' : 'bg-blue-950/40 text-amber-300'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              <span>{t.report}</span>
            </button>

            <button
              type="button"
              onClick={handleAdminClick}
              className={`py-2 px-3 text-center rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                activeTab === 'admin' ? 'bg-amber-500 text-blue-950' : 'bg-blue-950/40 text-blue-200'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t.admin}</span>
            </button>
          </div>

          <div className="pt-1 flex items-center justify-between text-xs text-sky-200">
            <button
              type="button"
              onClick={handleDashboardClick}
              className="flex items-center gap-2 font-bold hover:text-white py-1"
            >
              <LayoutDashboard className="w-4 h-4 text-sky-300" />
              <span>{t.dashboard}</span>
            </button>
            <span className="text-[10px] uppercase font-mono text-blue-300/80">AP DIGITAL PORTAL</span>
          </div>
        </div>
      )}

      {/* Tablet / Mobile persistent tab bar for fast access */}
      <div className="md:hidden flex border-t border-blue-700/80 bg-blue-900/95 font-bold text-xs" id="mobile-bottom-tabs">
        <button
          type="button"
          onClick={handleDashboardClick}
          className={`flex-1 py-2.5 text-center transition flex items-center justify-center gap-1 ${
            activeTab === 'dashboard' ? 'bg-blue-950 text-white border-b-2 border-sky-400' : 'text-blue-200 hover:bg-blue-850'
          }`}
        >
          <Menu className="w-3.5 h-3.5 text-sky-300" />
          <span>{t.dashboard}</span>
        </button>

        <button
          type="button"
          onClick={handleHomeClick}
          className={`flex-1 py-2.5 text-center transition ${
            activeTab === 'home' ? 'bg-blue-950 text-white border-b-2 border-sky-400' : 'text-blue-200 hover:bg-blue-850'
          }`}
        >
          {t.home}
        </button>

        <button
          type="button"
          onClick={handleTrackingClick}
          className="flex-1 py-2.5 text-center transition text-blue-200 hover:bg-blue-850"
        >
          {t.tracking}
        </button>

        <button
          type="button"
          onClick={handleAdminClick}
          className={`flex-1 py-2.5 text-center transition flex items-center justify-center gap-1 ${
            activeTab === 'admin' ? 'bg-blue-950 text-amber-300 border-b-2 border-amber-400' : 'text-amber-300/90 hover:bg-blue-850'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{t.admin}</span>
        </button>
      </div>
    </header>
  );
}
