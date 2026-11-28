import React, { useState, useEffect } from 'react';
import { 
  CitizenProfile, 
  ApplicationRequest, 
  PaymentRecord, 
  SchemeObj, 
  SupportingDocument 
} from '../types';
import SachivalayamLogo from './SachivalayamLogo';
import { 
  LayoutDashboard, 
  Layers, 
  FileText, 
  CreditCard, 
  Activity, 
  User, 
  LogOut, 
  Search, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Download, 
  ShieldCheck, 
  LogIn, 
  UserPlus, 
  Menu, 
  X, 
  ChevronRight,
  Receipt,
  FileCheck2,
  XCircle,
  ArrowRight,
  Calendar,
  Eye,
  Filter,
  Check,
  Send,
  Building,
  RefreshCw
} from 'lucide-react';

export type DashboardSection = 'dashboard' | 'services' | 'applications' | 'payments' | 'tracking' | 'profile';

interface DashboardViewProps {
  profile: CitizenProfile | null;
  applications: ApplicationRequest[];
  payments: PaymentRecord[];
  services?: SchemeObj[];
  lang: 'EN' | 'TE';
  isLoggedIn: boolean;
  isAuthLoading?: boolean;
  authToken?: string | null;
  initialSection?: DashboardSection;
  initialTrackingSubmissionId?: string | null;
  selectedSchemeId?: string | null;
  onHighlightScheme?: (schemeId: string) => void;
  onNavigateHome?: () => void;
  onRefreshApplications?: () => void;
  onNavigateSignIn: () => void;
  onNavigateRegister: () => void;
  onLogout: () => void;
  onSelectService?: (service: SchemeObj, mode: 'view' | 'apply') => void;
  onResolveCorrection?: (applicationId: string, updatedDocs: SupportingDocument[]) => void;
}

export default function DashboardView({ 
  profile, 
  applications = [], 
  payments = [], 
  services = [],
  lang,
  isLoggedIn,
  isAuthLoading = false,
  authToken = null,
  initialSection = 'dashboard',
  initialTrackingSubmissionId = null,
  onHighlightScheme,
  onNavigateHome,
  onRefreshApplications,
  onNavigateSignIn,
  onNavigateRegister,
  onLogout,
  onSelectService,
  onResolveCorrection
}: DashboardViewProps) {
  // Selected Sidebar Tab
  const [activeSection, setActiveSection] = useState<DashboardSection>(initialSection);
  
  // Mobile sidebar drawer state
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Search filter inside My Services
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceCategory, setServiceCategory] = useState<string>('All');
  
  // Tracking search term & active selection
  const [trackingIdInput, setTrackingIdInput] = useState(initialTrackingSubmissionId || '');
  const [selectedTrackingAppId, setSelectedTrackingAppId] = useState<string | null>(
    applications.length > 0 ? applications[0].id : null
  );
  const [liveTrackedApp, setLiveTrackedApp] = useState<ApplicationRequest | null>(null);
  const [trackingLookupError, setTrackingLookupError] = useState<string | null>(null);
  const [isTrackingLoading, setIsTrackingLoading] = useState(false);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (initialTrackingSubmissionId) {
      setTrackingIdInput(initialTrackingSubmissionId);
      const found = applications.find(
        a => a.submissionId.toLowerCase() === initialTrackingSubmissionId.toLowerCase()
      );
      if (found) {
        setSelectedTrackingAppId(found.id);
        setLiveTrackedApp(found);
      }
    }
  }, [initialTrackingSubmissionId, applications]);

  // Expanded application details inside My Applications
  const [expandedAppId, setExpandedAppId] = useState<string | null>(null);
  const [appFilter, setAppFilter] = useState<'All' | 'Pending' | 'Approved' | 'Action-Required' | 'Rejected'>('All');

  // Document remediation upload states
  const [resolvingDocId, setResolvingDocId] = useState<string | null>(null);
  const [resolvedFile, setResolvedFile] = useState<string | null>(null);

  // Receipt modal state
  const [viewingReceipt, setViewingReceipt] = useState<PaymentRecord | null>(null);

  if (isAuthLoading) {
    return (
      <div className="max-w-xl mx-auto my-12 animate-fade-in text-center px-4" id="dashboard-auth-loading">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-10 space-y-4">
          <RefreshCw className="w-10 h-10 text-blue-700 animate-spin mx-auto" />
          <h2 className="text-lg font-black text-slate-900">
            {lang === 'EN' ? 'Verifying Citizen Session...' : 'పౌర సెషన్ తనిఖీ చేస్తోంది...'}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'EN' ? 'Please wait while we restore your Digital Sachivalayam dashboard.' : 'దయచేసి వేచి ఉండండి, మీ డ్యాష్‌బోర్డ్ లోడ్ అవుతోంది.'}
          </p>
        </div>
      </div>
    );
  }

  // =========================================================================
  // REQUIREMENT 5: IF NOT LOGGED IN -> CLEAN WELCOME SCREEN
  // =========================================================================
  if (!isLoggedIn || !profile) {
    return (
      <div className="max-w-xl mx-auto my-12 animate-fade-in text-center px-4" id="dashboard-logged-out-gate">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-8 sm:p-12 space-y-6">
          <div className="flex justify-center">
            <div className="w-20 h-20 rounded-full bg-slate-50 p-2 border-2 border-blue-800/20 flex items-center justify-center shadow-inner">
              <SachivalayamLogo size="lg" className="w-16 h-16" />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Welcome to Digital Sachivalayam
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
              Please sign in to access your personal dashboard and government service applications.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={onNavigateSignIn}
              className="px-6 py-3.5 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider"
              id="dashboard-gate-signin-btn"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>

            <button
              onClick={onNavigateRegister}
              className="px-6 py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider"
              id="dashboard-gate-register-btn"
            >
              <UserPlus className="w-4 h-4" />
              <span>New Citizen Registration</span>
            </button>
          </div>

          <div className="pt-6 border-t border-slate-150 text-[11px] text-slate-400 font-medium flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Government of Andhra Pradesh • Official Grama/Ward e-Governance Portal</span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // DYNAMIC COMPUTED VALUES (FROM ACTUAL DATABASE RECORDS)
  // =========================================================================
  const appliedSchemeIds = new Set(applications.map(a => a.schemeId));

  // Actual summary numbers
  const pendingStatuses = new Set(['Submitted', 'Under Verification', 'Processing', 'Under Processing', 'In-Review', 'Action-Required']);
  const totalApplicationsCount = applications.length;
  const pendingApplicationsCount = applications.filter(a => pendingStatuses.has(a.status)).length;
  const completedApplicationsCount = applications.filter(a => a.status === 'Approved').length;
  const totalPaymentsAmount = payments.reduce((acc, p) => acc + (p.amount || 0), 0);

  // Filtered services
  const filteredServices = services.filter(s => {
    const term = serviceSearch.toLowerCase().trim();
    const matchesSearch = !term || (
      s.nameEN.toLowerCase().includes(term) ||
      s.nameTE.toLowerCase().includes(term) ||
      s.category.toLowerCase().includes(term) ||
      s.departmentEN.toLowerCase().includes(term) ||
      s.descEN.toLowerCase().includes(term)
    );
    const matchesCategory = serviceCategory === 'All' || s.category === serviceCategory;
    return matchesSearch && matchesCategory;
  });

  // Filtered applications
  const filteredApplications = applications.filter(app => {
    if (appFilter === 'All') return true;
    if (appFilter === 'Pending') {
      return app.status === 'Submitted' || app.status === 'Under Verification' || app.status === 'Processing' || app.status === 'Under Processing' || app.status === 'In-Review';
    }
    return app.status === appFilter;
  });

  // Tracked application selection (prefer live fetched record if ID matches)
  const localTrackedMatch = applications.find(a => 
    a.id === selectedTrackingAppId || 
    (trackingIdInput && a.submissionId.toLowerCase() === trackingIdInput.toLowerCase().trim())
  ) || (applications.length > 0 ? applications[0] : null);

  const trackedApp =
    liveTrackedApp && (!localTrackedMatch || liveTrackedApp.id === localTrackedMatch.id)
      ? liveTrackedApp
      : localTrackedMatch;

  const handleTrackApplicationLookup = async (idOverride?: string) => {
    const query = (idOverride || trackingIdInput).trim();
    setTrackingLookupError(null);
    if (!query) {
      setTrackingLookupError('Please enter an Application ID to track.');
      return;
    }

    setIsTrackingLoading(true);
    try {
      const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
      if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
      const res = await fetch(`/api/applications/track/${encodeURIComponent(query)}`, {
        credentials: 'include',
        headers
      });
      const data = await res.json();
      if (res.ok && data.application) {
        setLiveTrackedApp(data.application);
        setSelectedTrackingAppId(data.application.id);
        if (onRefreshApplications) onRefreshApplications();
      } else {
        const fallback = applications.find(
          a => a.submissionId.toLowerCase() === query.toLowerCase() || a.id.toLowerCase() === query.toLowerCase()
        );
        if (fallback) {
          setLiveTrackedApp(fallback);
          setSelectedTrackingAppId(fallback.id);
        } else {
          setTrackingLookupError(data.error || 'No application found with that Application ID.');
        }
      }
    } catch {
      const fallback = applications.find(
        a => a.submissionId.toLowerCase() === query.toLowerCase() || a.id.toLowerCase() === query.toLowerCase()
      );
      if (fallback) {
        setLiveTrackedApp(fallback);
        setSelectedTrackingAppId(fallback.id);
      } else {
        setTrackingLookupError('Unable to reach tracking server. Please try again.');
      }
    } finally {
      setIsTrackingLoading(false);
    }
  };

  // Document remediation trigger
  const handleDocRemediation = (appId: string, docId: string) => {
    if (!resolvedFile) {
      alert("Please enter or attach a valid document file name.");
      return;
    }
    const appToRemediate = applications.find(a => a.id === appId);
    if (!appToRemediate) return;

    const updatedDocs = appToRemediate.documents.map(doc => {
      if (doc.id === docId) {
        return {
          ...doc,
          uploadedFile: resolvedFile,
          status: 'Pending' as const,
          remarks: "Re-submitted by citizen. Awaiting automated VRO recheck."
        };
      }
      return doc;
    });

    if (onResolveCorrection) {
      onResolveCorrection(appId, updatedDocs);
    }
    setResolvingDocId(null);
    setResolvedFile(null);
    alert("Updated document re-submitted successfully for verification!");
  };

  // Sidebar navigation menu item configuration (7 items)
  const sidebarItems: { id: DashboardSection; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'dashboard', label: 'My Dashboard', icon: LayoutDashboard },
    { id: 'services', label: 'My Services', icon: Layers },
    { id: 'applications', label: 'My Applications', icon: FileText, badge: totalApplicationsCount },
    { id: 'payments', label: 'My Payments', icon: CreditCard, badge: payments.length },
    { id: 'tracking', label: 'Application Tracking', icon: Activity },
    { id: 'profile', label: 'My Profile', icon: User }
  ];

  const handleSelectSection = (section: DashboardSection) => {
    setActiveSection(section);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const getSectionTitle = () => {
    switch (activeSection) {
      case 'dashboard': return 'My Dashboard Overview';
      case 'services': return 'Available & Registered Government Services';
      case 'applications': return 'My Submitted Applications';
      case 'payments': return 'My Treasury & Payment History';
      case 'tracking': return 'Live Application Progress Tracking';
      case 'profile': return 'My Citizen Profile & Credentials';
      default: return 'My Dashboard';
    }
  };

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden flex flex-col lg:flex-row min-h-[820px] animate-fade-in text-left" id="citizen-dashboard-root">
      
      {/* =================================================================== */}
      {/* REQUIREMENT 1 & 2: LEFT SIDE – VERTICAL SIDEBAR (DARK NAVY BLUE)    */}
      {/* Width: 240px fixed on desktop. Deep dark navy blue background.     */}
      {/* =================================================================== */}
      <aside
        className={`w-full lg:w-[245px] shrink-0 bg-[#0B1728] text-white flex flex-col justify-between border-r border-slate-800 transition-all duration-200 z-20 ${
          mobileSidebarOpen ? 'block' : 'hidden lg:flex'
        }`}
        id="dashboard-left-sidebar"
      >
        {/* Top Header & Vertical Navigation List */}
        <div className="p-4 sm:p-5">
          {/* Clickable Brand & Portal Identity -> Homepage */}
          <button
            type="button"
            onClick={() => onNavigateHome && onNavigateHome()}
            className="w-full flex items-center gap-3 pb-5 border-b border-slate-800/80 mb-5 text-left cursor-pointer group bg-transparent border-x-0 border-t-0"
            title="Go to Homepage"
            id="sidebar-brand-home-btn"
          >
            <div className="w-10 h-10 rounded-full bg-white/10 p-1.5 flex items-center justify-center shrink-0 border border-white/20 group-hover:scale-105 transition-transform">
              <SachivalayamLogo size="sm" className="w-7 h-7" />
            </div>
            <div className="overflow-hidden">
              <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-amber-400 block leading-tight">
                Govt. of AP
              </span>
              <h2 className="font-black text-sm text-white truncate leading-tight group-hover:text-sky-300 transition-colors">
                Digital Sachivalayam
              </h2>
              <span className="text-[10px] text-slate-400 block">
                Citizen Portal
              </span>
            </div>
          </button>

          {/* Vertical Menu Items (1 to 6) */}
          <div className="space-y-1" id="sidebar-vertical-nav">
            <span className="text-[10px] font-mono font-bold uppercase text-slate-400 px-3 pb-1 block tracking-wider">
              Navigation Menu
            </span>

            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectSection(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer text-left ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md border border-blue-500'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                  id={`sidebar-item-${item.id}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </div>

                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Item 7: Logout Option */}
            <div className="pt-2 mt-2 border-t border-slate-800/80">
              <button
                onClick={onLogout}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-300 hover:text-white hover:bg-rose-950/50 transition-all duration-150 cursor-pointer text-left"
                id="sidebar-logout-btn"
              >
                <LogOut className="w-4 h-4 shrink-0 text-rose-400" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Citizen Info Strip */}
        <div className="p-4 bg-[#070F1B] border-t border-slate-800/90 m-3 rounded-2xl space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-400 text-blue-950 font-black text-xs flex items-center justify-center shrink-0 border border-white/30">
              {profile.name ? profile.name.charAt(0) : "C"}
            </div>
            <div className="overflow-hidden min-w-0 flex-1">
              <p className="font-extrabold text-xs text-white truncate" title={profile.name}>
                {profile.name}
              </p>
              <p className="text-[10px] text-slate-400 truncate font-mono">
                +91 {profile.mobile}
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800">
            <span className="truncate text-slate-300">{profile.wardNo}</span>
            <span className="flex items-center gap-1 text-emerald-400 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              Verified
            </span>
          </div>
        </div>
      </aside>

      {/* =================================================================== */}
      {/* REQUIREMENT 1 & 3: RIGHT SIDE – MAIN DASHBOARD AREA                 */}
      {/* Clean white/light grey background with top navbar & dynamic content */}
      {/* =================================================================== */}
      <div className="flex-1 bg-[#F8FAFC] flex flex-col min-w-0" id="dashboard-right-main">
        
        {/* Top Navigation Bar inside Right Area */}
        <header className="bg-white border-b border-slate-200/90 px-6 py-4 flex items-center justify-between shadow-xs sticky top-0 z-10">
          <div className="flex items-center gap-3">
            {/* Mobile Hamburger Toggle */}
            <button
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Toggle Menu"
            >
              {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div>
              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                <span>Citizen Portal</span>
                <span>/</span>
                <span className="text-blue-700 font-bold">{activeSection}</span>
              </div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
                {getSectionTitle()}
              </h1>
            </div>
          </div>

          {/* Right Header Badges */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-medium text-slate-600">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>{new Date().toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            </div>

            <div className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-full text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>{profile.district}</span>
            </div>

            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-blue-800 text-white font-black text-xs flex items-center justify-center shadow-xs">
                {profile.name ? profile.name.charAt(0) : "C"}
              </div>
              <span className="hidden lg:block text-xs font-bold text-slate-800 max-w-[120px] truncate">
                {profile.name}
              </span>
            </div>
          </div>
        </header>

        {/* Dynamic Content Frame */}
        <main className="p-6 lg:p-8 flex-1 space-y-6 overflow-y-auto" id="dashboard-content-frame">
          
          {/* =============================================================== */}
          {/* 1. SECTION: MY DASHBOARD (OVERVIEW)                             */}
          {/* =============================================================== */}
          {activeSection === 'dashboard' && (
            <div className="space-y-6 animate-fade-in" id="content-overview-dashboard">
              
              {/* Welcome Section */}
              <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-blue-950 text-white rounded-3xl p-6 sm:p-8 shadow-md border-b-4 border-emerald-500 relative overflow-hidden">
                <div className="relative z-10 space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-amber-300 text-[10px] font-mono font-bold uppercase tracking-wider border border-white/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    Grama / Ward Sachivalayam Citizen Account
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight" id="dashboard-welcome-heading">
                    Welcome back, {profile.name}! 👋
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed font-medium">
                    Citizen Account connected to <strong className="text-white">{profile.wardNo}</strong>, <strong className="text-white">{profile.mandal}</strong>, <strong className="text-white">{profile.district}</strong>. Track your government scheme applications, fee payments, and certificates in real-time.
                  </p>
                </div>
              </div>

              {/* Four Clean Summary Cards (Actual Database Values) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="dashboard-summary-cards">
                
                {/* 1. Total Applications */}
                <div 
                  onClick={() => setActiveSection('applications')}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-150 cursor-pointer space-y-3 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                      Total Applications
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <FileText className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-3xl font-black text-slate-900 font-mono">
                      {totalApplicationsCount}
                    </span>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Submitted by citizen
                    </p>
                  </div>
                </div>

                {/* 2. Pending Applications */}
                <div 
                  onClick={() => setActiveSection('applications')}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-150 cursor-pointer space-y-3 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                      Pending Applications
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Clock className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-3xl font-black text-amber-600 font-mono">
                      {pendingApplicationsCount}
                    </span>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Awaiting scrutiny & VRO
                    </p>
                  </div>
                </div>

                {/* 3. Completed Applications */}
                <div 
                  onClick={() => setActiveSection('applications')}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-150 cursor-pointer space-y-3 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                      Completed Applications
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-3xl font-black text-emerald-700 font-mono">
                      {completedApplicationsCount}
                    </span>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Sanctioned & certificate ready
                    </p>
                  </div>
                </div>

                {/* 4. Total Payments */}
                <div 
                  onClick={() => setActiveSection('payments')}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-all duration-150 cursor-pointer space-y-3 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                      Total Payments
                    </span>
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <CreditCard className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-3xl font-black text-indigo-900 font-mono">
                      ₹{totalPaymentsAmount.toFixed(2)}
                    </span>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {payments.length} verified CFMS receipts
                    </p>
                  </div>
                </div>

              </div>

              {/* Quick Access Shortcuts */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-150 pb-3">
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider font-mono flex items-center gap-2">
                    <Send className="w-4 h-4 text-blue-700" />
                    <span>Quick Access</span>
                  </h3>
                  <span className="text-xs text-slate-400">Direct portal actions</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <button
                    onClick={() => setActiveSection('services')}
                    className="p-4 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-2xl transition-all duration-150 cursor-pointer text-left space-y-2 group"
                  >
                    <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs text-slate-900 group-hover:text-blue-900">
                        Apply for a Service
                      </h4>
                      <p className="text-[11px] text-slate-500">Explore catalog</p>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveSection('tracking')}
                    className="p-4 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-2xl transition-all duration-150 cursor-pointer text-left space-y-2 group"
                  >
                    <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Activity className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs text-slate-900 group-hover:text-indigo-900">
                        Track Application
                      </h4>
                      <p className="text-[11px] text-slate-500">Live progress</p>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveSection('payments')}
                    className="p-4 bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-2xl transition-all duration-150 cursor-pointer text-left space-y-2 group"
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Receipt className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs text-slate-900 group-hover:text-emerald-900">
                        View Payments
                      </h4>
                      <p className="text-[11px] text-slate-500">Treasury receipts</p>
                    </div>
                  </button>

                  <button
                    onClick={() => setActiveSection('profile')}
                    className="p-4 bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 rounded-2xl transition-all duration-150 cursor-pointer text-left space-y-2 group"
                  >
                    <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-xs text-slate-900 group-hover:text-amber-900">
                        Update Profile
                      </h4>
                      <p className="text-[11px] text-slate-500">e-KYC & details</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Recent Applications Table */}
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-150 pb-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-blue-700" />
                      <span>Recent Applications</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Applications submitted from your citizen account.
                    </p>
                  </div>
                  {applications.length > 0 && (
                    <button
                      onClick={() => setActiveSection('applications')}
                      className="text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
                    >
                      <span>View All ({applications.length})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {applications.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <Clock className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-xs font-bold text-slate-700">No applications submitted yet.</p>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      Choose from Andhra Pradesh identity, certificate, civil supplies, or municipal services to get started.
                    </p>
                    <button
                      onClick={() => setActiveSection('services')}
                      className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-xs transition cursor-pointer"
                    >
                      Apply for a Service
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-400 uppercase font-mono text-[10px]">
                          <th className="py-3 px-3">Application ID</th>
                          <th className="py-3 px-3">Service Name</th>
                          <th className="py-3 px-3">Application Date</th>
                          <th className="py-3 px-3">Application Status</th>
                          <th className="py-3 px-3 text-right">View Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {applications.slice(0, 5).map((app) => (
                          <tr key={app.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-3 font-mono font-bold text-slate-900">
                              {app.submissionId}
                            </td>
                            <td className="py-3.5 px-3 font-bold text-slate-800">
                              {app.schemeName}
                            </td>
                            <td className="py-3.5 px-3 text-slate-500 font-mono">
                              {app.dateApplied}
                            </td>
                            <td className="py-3.5 px-3">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                app.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                                app.status === 'Rejected' ? 'bg-red-100 text-red-800' :
                                app.status === 'Action-Required' ? 'bg-amber-100 text-amber-800' :
                                'bg-blue-100 text-blue-800'
                              }`}>
                                {app.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-right">
                              <button
                                onClick={() => {
                                  setSelectedTrackingAppId(app.id);
                                  setActiveSection('tracking');
                                }}
                                className="px-3 py-1.5 bg-slate-100 hover:bg-blue-50 hover:text-blue-800 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition cursor-pointer inline-flex items-center gap-1"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Details</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* =============================================================== */}
          {/* 2. SECTION: MY SERVICES                                         */}
          {/* =============================================================== */}
          {activeSection === 'services' && (
            <div className="space-y-4 animate-fade-in" id="content-my-services">
              {/* Service Search & Filter Header */}
              <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-lg">
                    <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search services (e.g. Income, Aadhaar, Rice Card, Land Records)..."
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-250 rounded-xl pl-10 pr-4 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                    />
                  </div>
                  <div className="text-xs text-slate-500 font-bold self-center">
                    Showing {filteredServices.length} Government Services
                  </div>
                </div>

                {/* Category Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-bold text-slate-400 uppercase font-mono">Category:</span>
                  {['All', 'AadhaarIdentity', 'RevenueCertificates', 'CivilSupplies', 'LandRecords'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setServiceCategory(cat)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        serviceCategory === cat
                          ? 'bg-blue-800 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {cat === 'All' ? 'All Services' : cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Service Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredServices.map((service) => {
                  const isApplied = appliedSchemeIds.has(service.id);
                  const appliedRecord = applications.find(a => a.schemeId === service.id);

                  return (
                    <div
                      key={service.id}
                      onClick={() => onHighlightScheme && onHighlightScheme(service.id)}
                      className="bg-white border border-slate-200 rounded-3xl p-5 shadow-xs transition-all duration-200 ease-out flex flex-col justify-between cursor-pointer group hover:bg-blue-50/75 hover:border-blue-600 hover:shadow-xl hover:scale-[1.02]"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono font-bold uppercase text-slate-400 tracking-wider">
                            {service.category}
                          </span>
                          {isApplied ? (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Applied</span>
                            </span>
                          ) : (
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase font-mono ${
                              service.isFree ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}>
                              {service.isFree ? 'FREE – ₹0' : `₹${service.officialFee.toFixed(2)}`}
                            </span>
                          )}
                        </div>

                        <h3 className="font-black text-sm leading-snug text-slate-900 group-hover:text-blue-800 transition-colors">
                          {lang === 'EN' ? service.nameEN : service.nameTE}
                        </h3>
                        
                        <p className="text-xs text-slate-500 line-clamp-2">
                          {lang === 'EN' ? service.descEN : service.descTE}
                        </p>

                        <div className="pt-2 text-[11px] text-slate-400 font-medium">
                          <span>Department: <strong className="text-slate-700">{lang === 'EN' ? service.departmentEN : service.departmentTE}</strong></span>
                          {service.slaDays && (
                            <span className="block mt-0.5">SLA: <strong className="text-slate-700">{service.slaDays} Working Days</strong></span>
                          )}
                        </div>

                        {isApplied && appliedRecord && (
                          <div className="mt-2 p-2 bg-emerald-50/70 border border-emerald-200 rounded-xl text-[11px] text-emerald-900 flex items-center justify-between">
                            <span>Status: <strong>{appliedRecord.status}</strong></span>
                            <span className="font-mono text-[10px] text-emerald-700 font-bold">ID: {appliedRecord.submissionId}</span>
                          </div>
                        )}
                      </div>

                      <div className="pt-4 mt-3 border-t border-slate-100 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onHighlightScheme && onHighlightScheme(service.id);
                            onSelectService && onSelectService(service, 'view');
                          }}
                          className="flex-1 py-2 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-all duration-200 hover:scale-[1.02] cursor-pointer text-center"
                        >
                          View Eligibility
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onHighlightScheme && onHighlightScheme(service.id);
                            onSelectService && onSelectService(service, 'apply');
                          }}
                          className="flex-1 py-2 px-2.5 bg-blue-800 hover:bg-blue-900 text-white font-extrabold rounded-xl text-xs transition-all duration-200 hover:scale-[1.02] cursor-pointer text-center shadow-xs hover:shadow-md"
                        >
                          Apply Now
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* 3. SECTION: MY APPLICATIONS                                     */}
          {/* =============================================================== */}
          {activeSection === 'applications' && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-4 animate-fade-in" id="content-my-applications">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-150 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-blue-700" />
                    <span>My Applications ({applications.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Official applications submitted from your registered citizen account.
                  </p>
                </div>

                {/* Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['All', 'Pending', 'Approved', 'Action-Required', 'Rejected'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setAppFilter(filter)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        appFilter === filter
                          ? 'bg-blue-800 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>

              {filteredApplications.length === 0 ? (
                <div className="py-14 text-center space-y-3">
                  <Clock className="w-12 h-12 text-slate-300 mx-auto" />
                  <h4 className="font-bold text-slate-800 text-sm">No applications found in this filter.</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Submit applications for income certificates, caste certificates, rice cards, or land records to track them here.
                  </p>
                  <button
                    onClick={() => setActiveSection('services')}
                    className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-xs transition cursor-pointer"
                  >
                    Browse Government Services
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredApplications.map((app) => {
                    const isExpanded = expandedAppId === app.id;

                    return (
                      <div
                        key={app.id}
                        className={`rounded-2xl border transition overflow-hidden shadow-xs ${
                          isExpanded ? 'border-blue-700 ring-2 ring-blue-700/10' : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="p-5 bg-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                app.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                                app.status === 'Rejected' ? 'bg-red-100 text-red-800' :
                                app.status === 'Action-Required' ? 'bg-amber-100 text-amber-800' :
                                'bg-blue-100 text-blue-800'
                              }`}>
                                {app.status}
                              </span>
                              <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md">
                                {app.submissionId}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                Applied: <strong className="text-slate-700">{app.dateApplied}</strong>
                              </span>
                            </div>

                            <h4 className="font-extrabold text-slate-900 text-base">
                              {app.schemeName}
                            </h4>

                            <div className="text-xs text-slate-500 flex flex-wrap gap-4">
                              <span>Fee: <strong className="font-mono text-slate-800">₹{app.officialFee.toFixed(2)}</strong> ({app.paymentStatus})</span>
                              {app.department && <span>Dept: <strong>{app.department}</strong></span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => {
                                setSelectedTrackingAppId(app.id);
                                setActiveSection('tracking');
                              }}
                              className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-xs rounded-xl border border-indigo-200 transition flex items-center gap-1.5 cursor-pointer"
                            >
                              <Activity className="w-3.5 h-3.5" />
                              <span>Track Status</span>
                            </button>

                            <button
                              onClick={() => setExpandedAppId(isExpanded ? null : app.id)}
                              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                            >
                              {isExpanded ? 'Hide Details' : 'View Details'}
                            </button>

                            {app.status === 'Approved' && (
                              <button
                                onClick={() => alert(`Downloading signed certificate for ${app.schemeName}. File: AP_CERT_${app.submissionId}.pdf`)}
                                className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Get Certificate</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Expanded details */}
                        {isExpanded && (
                          <div className="p-5 bg-slate-50/70 border-t border-slate-200 space-y-4 animate-fade-in text-xs">
                            {app.rejectionReason && (
                              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-900 space-y-1">
                                <span className="font-bold flex items-center gap-1.5 text-xs text-red-800">
                                  <XCircle className="w-4 h-4 text-red-600" />
                                  Rejection Reason Noted by Officer:
                                </span>
                                <p className="text-xs text-red-700 font-medium">{app.rejectionReason}</p>
                              </div>
                            )}

                            {/* Documents list */}
                            <div className="space-y-2">
                              <h5 className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                                Submitted Verification Documents
                              </h5>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {app.documents.map((doc) => (
                                  <div key={doc.id} className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                                    <div>
                                      <div className="flex items-center gap-1.5 font-bold text-slate-900">
                                        {doc.status === 'Verified' ? (
                                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                        ) : doc.status === 'NeedsCorrection' ? (
                                          <AlertTriangle className="w-4 h-4 text-amber-600" />
                                        ) : (
                                          <Clock className="w-4 h-4 text-blue-600" />
                                        )}
                                        <span>{doc.name}</span>
                                      </div>
                                      <span className="text-[10px] text-slate-400 block mt-0.5">
                                        Status: {doc.status}
                                      </span>
                                    </div>

                                    {doc.status === 'NeedsCorrection' && (
                                      <div className="shrink-0">
                                        {resolvingDocId !== doc.id ? (
                                          <button
                                            onClick={() => setResolvingDocId(doc.id)}
                                            className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                                          >
                                            Re-upload
                                          </button>
                                        ) : (
                                          <div className="flex items-center gap-1">
                                            <input
                                              type="text"
                                              placeholder="new_doc.pdf"
                                              value={resolvedFile || ''}
                                              onChange={(e) => setResolvedFile(e.target.value)}
                                              className="border rounded p-1 text-xs w-28 bg-slate-50"
                                            />
                                            <button
                                              onClick={() => handleDocRemediation(app.id, doc.id)}
                                              className="px-2 py-1 bg-emerald-600 text-white rounded text-xs font-bold"
                                            >
                                              Save
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Verification logs */}
                            <div className="space-y-2">
                              <h5 className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                                System Audit Trail & Officer Logs
                              </h5>
                              <div className="border-l-2 border-slate-200 pl-4 space-y-3 ml-2">
                                {app.statusLogs.map((log, i) => (
                                  <div key={i} className="relative">
                                    <div className="absolute -left-[21px] top-1 w-2 h-2 rounded-full bg-blue-600 border border-white"></div>
                                    <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                                      <span>{log.date}</span>
                                      <span>By: {log.actor}</span>
                                    </div>
                                    <p className="text-slate-800 font-medium mt-0.5">{log.message}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* 4. SECTION: MY PAYMENTS                                         */}
          {/* =============================================================== */}
          {activeSection === 'payments' && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-4 animate-fade-in" id="content-my-payments">
              <div className="flex items-center justify-between border-b border-slate-150 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-emerald-700" />
                    <span>My Payments ({payments.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Official payment receipts settled through the Andhra Pradesh State Treasury (CFMS).
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-mono block font-bold">Total Paid</span>
                  <span className="text-lg font-black font-mono text-emerald-700">
                    ₹{totalPaymentsAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              {payments.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <Receipt className="w-12 h-12 text-slate-300 mx-auto" />
                  <h4 className="font-bold text-slate-800 text-sm">No payment records found.</h4>
                  <p className="text-xs text-slate-500">
                    When you pay official statutory fees for government certificates, your verified CFMS receipts appear here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400 uppercase font-mono text-[10px]">
                        <th className="py-3 px-3">Service Name</th>
                        <th className="py-3 px-3">Transaction ID</th>
                        <th className="py-3 px-3">Receipt Number</th>
                        <th className="py-3 px-3">Date</th>
                        <th className="py-3 px-3">Payment Mode</th>
                        <th className="py-3 px-3">Amount</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payments.map((pay) => (
                        <tr key={pay.id} className="hover:bg-slate-50 transition">
                          <td className="py-3.5 px-3 font-bold text-slate-900">{pay.schemeName}</td>
                          <td className="py-3.5 px-3 font-mono text-slate-700 font-semibold">{pay.transactionId}</td>
                          <td className="py-3.5 px-3 font-mono text-slate-500">{pay.receiptNumber || `AP-REC-${pay.id}`}</td>
                          <td className="py-3.5 px-3 text-slate-600">{pay.date}</td>
                          <td className="py-3.5 px-3 text-slate-600">{pay.paymentMode || 'NetBanking / UPI'}</td>
                          <td className="py-3.5 px-3 font-mono font-extrabold text-slate-900">₹{pay.amount.toFixed(2)}</td>
                          <td className="py-3.5 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                              {pay.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            <button
                              onClick={() => setViewingReceipt(pay)}
                              className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-[11px] rounded-lg border border-blue-200 transition cursor-pointer"
                            >
                              View Receipt
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* 5. SECTION: APPLICATION TRACKING                                */}
          {/* =============================================================== */}
          {activeSection === 'tracking' && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6 animate-fade-in" id="content-application-tracking">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-indigo-700" />
                    <span>Application Tracking</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Track the real-time processing status of your submitted applications across Grama/Ward Sachivalayam levels.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (trackedApp) {
                      handleTrackApplicationLookup(trackedApp.submissionId);
                    } else if (onRefreshApplications) {
                      onRefreshApplications();
                    }
                  }}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer self-start"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTrackingLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh Live Status</span>
                </button>
              </div>

              {/* Reference Search Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleTrackApplicationLookup();
                }}
                className="flex flex-col sm:flex-row gap-2 max-w-xl"
              >
                <input
                  type="text"
                  placeholder="Enter Application ID (e.g. AP-SVA-INC-2026-123456)..."
                  value={trackingIdInput}
                  onChange={(e) => {
                    setTrackingIdInput(e.target.value);
                    setTrackingLookupError(null);
                  }}
                  className="flex-1 bg-slate-50 border border-slate-250 rounded-xl px-4 py-2.5 text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  id="tracking-id-search-input"
                />
                <button
                  type="submit"
                  disabled={isTrackingLoading}
                  className="px-5 py-2.5 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl transition cursor-pointer shadow-xs disabled:opacity-50"
                  id="tracking-search-submit-btn"
                >
                  {isTrackingLoading ? 'Searching...' : 'Track Application'}
                </button>
              </form>

              {trackingLookupError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-bold flex items-center gap-2 max-w-xl">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{trackingLookupError}</span>
                </div>
              )}

              {/* Quick Select among citizen's applications */}
              {applications.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-150">
                  <span className="text-[11px] font-bold text-slate-400">Your Applications:</span>
                  {applications.map((app) => (
                    <button
                      type="button"
                      key={app.id}
                      onClick={() => {
                        setSelectedTrackingAppId(app.id);
                        setTrackingIdInput(app.submissionId);
                        handleTrackApplicationLookup(app.submissionId);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition cursor-pointer border ${
                        trackedApp?.id === app.id
                          ? 'bg-blue-800 text-white border-blue-900 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {app.submissionId} ({app.status})
                    </button>
                  ))}
                </div>
              )}

              {/* Tracked Application Card */}
              {trackedApp ? (() => {
                const statusOrder: Record<string, number> = {
                  'Submitted': 1,
                  'Under Verification': 2,
                  'In-Review': 2,
                  'Action-Required': 2,
                  'Processing': 3,
                  'Under Processing': 3,
                  'Approved': 4,
                  'Completed': 4,
                  'Rejected': 4
                };
                const currentStep = statusOrder[trackedApp.status] || 1;
                const isRejected = trackedApp.status === 'Rejected';
                const isActionRequired = trackedApp.status === 'Action-Required';

                return (
                  <div className="bg-slate-50/80 rounded-2xl border border-slate-200 p-6 space-y-6" id="tracked-application-details">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono font-bold text-indigo-700 uppercase tracking-wider block">
                          Application Reference Details
                        </span>
                        <h4 className="text-base font-black text-slate-900">{trackedApp.schemeName}</h4>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                          <span className="font-mono font-bold text-slate-800">Reference No: {trackedApp.submissionId}</span>
                          <span>•</span>
                          <span>Applicant: <strong>{trackedApp.applicantName}</strong></span>
                          <span>•</span>
                          <span>Submitted: <strong className="font-mono">{trackedApp.dateApplied}</strong></span>
                        </div>
                      </div>
                      <div className="sm:text-right shrink-0">
                        <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider inline-block ${
                          trackedApp.status === 'Approved' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' :
                          isRejected ? 'bg-red-100 text-red-800 border border-red-300' :
                          isActionRequired ? 'bg-amber-100 text-amber-800 border border-amber-300' :
                          'bg-blue-100 text-blue-800 border border-blue-300'
                        }`} id="tracked-application-status-badge">
                          {trackedApp.status}
                        </span>
                        <span className="block text-[11px] text-slate-500 mt-1 font-mono">
                          {trackedApp.officialFee === 0 ? 'Fee: FREE (₹0)' : `Fee: ₹${trackedApp.officialFee.toFixed(2)} (${trackedApp.paymentStatus})`}
                        </span>
                      </div>
                    </div>

                    {isRejected && trackedApp.rejectionReason && (
                      <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 space-y-1">
                        <span className="font-extrabold flex items-center gap-1.5">
                          <XCircle className="w-4 h-4 text-red-600" />
                          Rejection Reason:
                        </span>
                        <p className="font-medium">{trackedApp.rejectionReason}</p>
                      </div>
                    )}

                    {/* Dynamic 5-Status Progress Stepper */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4" id="tracking-status-stepper">
                      {/* 1. Submitted */}
                      <div className="p-4 bg-white rounded-xl border border-emerald-400 space-y-1 shadow-xs">
                        <div className="flex items-center gap-2 text-emerald-700 font-bold text-xs">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>1. Submitted</span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-medium">
                          Application submitted on {trackedApp.dateApplied}
                        </p>
                      </div>

                      {/* 2. Under Verification */}
                      <div className={`p-4 bg-white rounded-xl border space-y-1 ${
                        isActionRequired
                          ? 'border-amber-400 bg-amber-50/40'
                          : currentStep > 2
                            ? 'border-emerald-400'
                            : currentStep === 2
                              ? 'border-blue-500 ring-2 ring-blue-500/15'
                              : 'border-slate-200 opacity-65'
                      }`}>
                        <div className="flex items-center gap-2 font-bold text-xs">
                          {isActionRequired ? (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          ) : currentStep > 2 ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : currentStep === 2 ? (
                            <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                          ) : (
                            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className={
                            isActionRequired ? 'text-amber-800' :
                            currentStep > 2 ? 'text-emerald-700' :
                            currentStep === 2 ? 'text-blue-800' : 'text-slate-500'
                          }>
                            2. Under Verification
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-medium">
                          {isActionRequired ? 'Document correction requested' : 'Sachivalayam staff scrutiny'}
                        </p>
                      </div>

                      {/* 3. Processing */}
                      <div className={`p-4 bg-white rounded-xl border space-y-1 ${
                        currentStep > 3
                          ? 'border-emerald-400'
                          : currentStep === 3
                            ? 'border-blue-500 ring-2 ring-blue-500/15'
                            : 'border-slate-200 opacity-65'
                      }`}>
                        <div className="flex items-center gap-2 font-bold text-xs">
                          {currentStep > 3 ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : currentStep === 3 ? (
                            <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                          ) : (
                            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className={
                            currentStep > 3 ? 'text-emerald-700' :
                            currentStep === 3 ? 'text-blue-800' : 'text-slate-500'
                          }>
                            3. Processing
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-medium">Tahsildar / Department processing</p>
                      </div>

                      {/* 4. Approved / Rejected */}
                      <div className={`p-4 bg-white rounded-xl border space-y-1 ${
                        trackedApp.status === 'Approved'
                          ? 'border-emerald-500 bg-emerald-50/50'
                          : isRejected
                            ? 'border-red-400 bg-red-50/50'
                            : 'border-slate-200 opacity-65'
                      }`}>
                        <div className="flex items-center gap-2 font-bold text-xs">
                          {trackedApp.status === 'Approved' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : isRejected ? (
                            <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                          ) : (
                            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className={
                            trackedApp.status === 'Approved' ? 'text-emerald-800 font-black' :
                            isRejected ? 'text-red-700 font-black' : 'text-slate-500'
                          }>
                            4. {isRejected ? 'Rejected' : 'Approved'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-medium">
                          {trackedApp.status === 'Approved'
                            ? 'Sanctioned & ready'
                            : isRejected
                              ? 'Application rejected'
                              : 'Pending final decision'}
                        </p>
                      </div>
                    </div>

                    {/* Chronological Tracking Timeline */}
                    <div className="space-y-3 pt-3 border-t border-slate-200">
                      <h5 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">
                        Tracking Timeline & Status Updates
                      </h5>
                      <div className="border-l-2 border-blue-200 pl-4 space-y-3 ml-2">
                        {trackedApp.statusLogs.map((log, i) => (
                          <div key={i} className="relative p-3 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                            <span className="absolute -left-[22px] top-4 w-2.5 h-2.5 rounded-full bg-blue-600 border-2 border-white shadow-xs" />
                            <span className="font-semibold text-slate-800">{log.message}</span>
                            <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500 shrink-0">
                              <span>{log.actor}</span>
                              <span>•</span>
                              <span>{log.date}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })() : (
                <div className="py-8 text-center text-xs text-slate-500">
                  You have not submitted any applications to track yet.
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* 6. SECTION: MY PROFILE                                          */}
          {/* =============================================================== */}
          {activeSection === 'profile' && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6 animate-fade-in" id="content-my-profile">
              <div className="flex items-center justify-between border-b border-slate-150 pb-4">
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                    <User className="w-5 h-5 text-blue-700" />
                    <span>My Profile</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Your official citizen registration credentials in the Digital Sachivalayam database.
                  </p>
                </div>
                <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-xs font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Aadhaar e-KYC Verified</span>
                </span>
              </div>

              {/* Profile Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Full Name (as per Aadhaar)</span>
                  <span className="font-extrabold text-slate-900 text-sm">{profile.name}</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Mobile Number</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">+91 {profile.mobile}</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Andhra Pradesh District</span>
                  <span className="font-extrabold text-slate-900 text-sm">{profile.district}</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Mandal</span>
                  <span className="font-extrabold text-slate-900 text-sm">{profile.mandal}</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Ward / Village</span>
                  <span className="font-extrabold text-slate-900 text-sm">{profile.wardNo}</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Aadhaar UID</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">{profile.uid || "XXXX-XXXX-9812"}</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Rice Card / Ration Card</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">{profile.rationCard || "APRC-7721512"}</span>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block">Email Address</span>
                  <span className="font-medium text-slate-800 text-xs">
                    {profile.email ? profile.email : <em className="text-slate-400 font-normal">Not Provided (Optional)</em>}
                  </span>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* Official Treasury Receipt Modal */}
      {viewingReceipt && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-5 text-left">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <SachivalayamLogo size="sm" className="w-6 h-6" />
                <h4 className="font-black text-slate-900 text-sm">Official Cyber Treasury Receipt</h4>
              </div>
              <button
                onClick={() => setViewingReceipt(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center space-y-1">
              <span className="text-[10px] font-mono uppercase text-emerald-800 font-bold block">Payment Status</span>
              <p className="text-xl font-black text-emerald-900">₹{viewingReceipt.amount.toFixed(2)} Paid</p>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                <Check className="w-3.5 h-3.5" />
                <span>Settled to Government of AP Account</span>
              </span>
            </div>

            <div className="space-y-2 text-xs divide-y divide-slate-150">
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Service:</span>
                <strong className="text-slate-900 text-right">{viewingReceipt.schemeName}</strong>
              </div>
              <div className="flex justify-between py-1.5 font-mono">
                <span className="text-slate-500">Transaction ID:</span>
                <strong className="text-slate-900">{viewingReceipt.transactionId}</strong>
              </div>
              <div className="flex justify-between py-1.5 font-mono">
                <span className="text-slate-500">Receipt Number:</span>
                <strong className="text-slate-900">{viewingReceipt.receiptNumber || `AP-REC-${viewingReceipt.id}`}</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Date & Time:</span>
                <strong className="text-slate-900">{viewingReceipt.date}</strong>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Payment Channel:</span>
                <strong className="text-slate-900">{viewingReceipt.paymentMode || 'NetBanking / UPI'}</strong>
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              <button
                onClick={() => {
                  alert(`Downloading PDF receipt: ${viewingReceipt.receiptNumber || viewingReceipt.transactionId}.pdf`);
                  setViewingReceipt(null);
                }}
                className="flex-1 py-2.5 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-xs transition cursor-pointer text-center flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF Receipt</span>
              </button>
              <button
                onClick={() => setViewingReceipt(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
