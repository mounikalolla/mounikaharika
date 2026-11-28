import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import HomeView from './components/HomeView';
import SchemeDetailView from './components/SchemeDetailView';
import DashboardView, { DashboardSection } from './components/DashboardView';
import TransparencyTab from './components/TransparencyTab';
import LoginView from './components/LoginView';
import AdminView from './components/AdminView';
import Chatbot from './components/Chatbot';
import { SCHEMES_DATA } from './data/schemes';
import { 
  CitizenProfile, 
  ApplicationRequest, 
  PaymentRecord, 
  ComplaintRecord, 
  SchemeObj, 
  SupportingDocument,
  VerificationResult
} from './types';

const SESSION_TOKEN_KEY = 'sachivalayam_session_token';

function getStoredSessionToken(): string | null {
  try {
    const val = window.sessionStorage.getItem(SESSION_TOKEN_KEY);
    return val && val !== 'null' && val !== 'undefined' ? val : null;
  } catch {
    return null;
  }
}

function saveStoredSessionToken(token: string | null) {
  try {
    if (token) {
      window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export default function App() {
  // Navigation active tab: 'home' | 'dashboard' | 'transparency' | 'admin' | 'login'
  const [activeTab, setActiveTab] = useState<string>('home');
  const [selectedScheme, setSelectedScheme] = useState<SchemeObj | null>(null);
  const [initialSchemeMode, setInitialSchemeMode] = useState<'view' | 'apply'>('view');
  const [highlightedSchemeId, setHighlightedSchemeId] = useState<string | null>(null);

  // Dashboard routing & post-login redirect targets
  const [dashboardSection, setDashboardSection] = useState<DashboardSection>('dashboard');
  const [trackingSubmissionId, setTrackingSubmissionId] = useState<string | null>(null);
  const [pendingApplicationScheme, setPendingApplicationScheme] = useState<SchemeObj | null>(null);
  const [pendingRedirectTarget, setPendingRedirectTarget] = useState<'dashboard' | 'tracking' | null>(null);

  // Dynamic services list (loaded from SCHEMES_DATA & synced with backend)
  const [servicesList, setServicesList] = useState<SchemeObj[]>(SCHEMES_DATA);

  // Settings & Theme
  const [lang, setLang] = useState<'EN' | 'TE'>('EN');
  const [highContrast, setHighContrast] = useState<boolean>(false);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');

  // User Authentication State (HttpOnly server cookie + tab-scoped sessionStorage token)
  const authTokenRef = useRef<string | null>(getStoredSessionToken());
  const authEpochRef = useRef<number>(0);
  const [authToken, setAuthToken] = useState<string | null>(authTokenRef.current);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [profile, setProfile] = useState<CitizenProfile | null>(null);
  const [loginTab, setLoginTab] = useState<'signin' | 'register' | 'admin'>('signin');

  // Strict user-isolated applications and payments
  const [applications, setApplications] = useState<ApplicationRequest[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  // Notifications alerts state
  const [notifications, setNotifications] = useState<string[]>([
    "Welcome to Digital Grama/Ward Sachivalayam Portal. Transparent governance with Zero Corruption."
  ]);

  // Anti-corruption complaints
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);

  const buildAuthHeaders = useCallback((tokenOverride?: string | null): Record<string, string> => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest'
    };
    const tok = tokenOverride !== undefined ? tokenOverride : authTokenRef.current;
    if (tok) {
      headers['Authorization'] = `Bearer ${tok}`;
    }
    return headers;
  }, []);

  const clearClientSession = useCallback(() => {
    saveStoredSessionToken(null);
    authTokenRef.current = null;
    setAuthToken(null);
    setIsLoggedIn(false);
    setProfile(null);
    setApplications([]);
    setPayments([]);
  }, []);

  // Fetch isolated citizen/admin applications, payments, and complaints
  const fetchUserCollections = useCallback(async (tokenOverride?: string | null) => {
    const requestEpoch = authEpochRef.current;
    const headers = buildAuthHeaders(tokenOverride);

    try {
      const [appsRes, payRes, cmpRes] = await Promise.all([
        fetch('/api/applications', { headers, credentials: 'include' }),
        fetch('/api/payments', { headers, credentials: 'include' }),
        fetch('/api/complaints', { headers, credentials: 'include' })
      ]);

      if (authEpochRef.current !== requestEpoch) return;

      if (appsRes.ok) {
        const appsData = await appsRes.json();
        setApplications(Array.isArray(appsData) ? appsData : []);
      }
      if (payRes.ok) {
        const payData = await payRes.json();
        setPayments(Array.isArray(payData) ? payData : []);
      }
      if (cmpRes.ok) {
        const cmpData = await cmpRes.json();
        if (Array.isArray(cmpData)) setComplaints(cmpData);
      }
    } catch (err) {
      console.error("Failed to load user records:", err);
    }
  }, [buildAuthHeaders]);

  // Refresh session + collections (e.g. after application submission or admin update)
  const loadUserData = useCallback(async (tokenOverride?: string | null) => {
    const requestEpoch = authEpochRef.current;
    const effectiveToken = tokenOverride !== undefined ? tokenOverride : authTokenRef.current;
    const headers = buildAuthHeaders(effectiveToken);

    try {
      const meRes = await fetch('/api/auth/me', {
        headers,
        credentials: 'include'
      });

      if (authEpochRef.current !== requestEpoch) return;

      if (meRes.status === 401 || meRes.status === 403) {
        clearClientSession();
        return;
      }

      if (!meRes.ok) {
        return;
      }

      const meData = await meRes.json();
      if (authEpochRef.current !== requestEpoch) return;

      const userProfile = meData.user || meData;
      if (userProfile && userProfile.id) {
        setProfile(userProfile);
        setIsLoggedIn(true);
        await fetchUserCollections(effectiveToken);
      }
    } catch (err) {
      console.error("Failed to verify authenticated user data:", err);
    }
  }, [buildAuthHeaders, clearClientSession, fetchUserCollections]);

  // Run ONCE on mount: load public services and restore any active session
  useEffect(() => {
    let active = true;
    const mountEpoch = authEpochRef.current;

    fetch('/api/services')
      .then(res => res.json())
      .then(data => {
        if (active && Array.isArray(data) && data.length > 0) {
          setServicesList(data);
        }
      })
      .catch(() => {});

    const restoreSessionOnMount = async () => {
      const storedToken = getStoredSessionToken();
      authTokenRef.current = storedToken;
      const headers = buildAuthHeaders(storedToken);

      try {
        const meRes = await fetch('/api/auth/me', {
          headers,
          credentials: 'include'
        });

        if (!active || authEpochRef.current !== mountEpoch) return;

        if (meRes.ok) {
          const meData = await meRes.json();
          if (!active || authEpochRef.current !== mountEpoch) return;
          const userProfile = meData.user || meData;
          if (userProfile && userProfile.id) {
            setAuthToken(storedToken);
            setProfile(userProfile);
            setIsLoggedIn(true);
            await fetchUserCollections(storedToken);
          } else {
            clearClientSession();
          }
        } else if (meRes.status === 401 || meRes.status === 403) {
          clearClientSession();
        }
      } catch (err) {
        console.error("Initial session check failed:", err);
      } finally {
        if (active && authEpochRef.current === mountEpoch) {
          setIsAuthLoading(false);
        }
      }
    };

    restoreSessionOnMount();

    return () => {
      active = false;
    };
  }, [buildAuthHeaders, clearClientSession, fetchUserCollections]);

  // Guard: If session finishes loading and user is unauthenticated on an 'apply' form, redirect to Sign In
  useEffect(() => {
    if (!isAuthLoading && !isLoggedIn && selectedScheme && initialSchemeMode === 'apply') {
      setPendingApplicationScheme(selectedScheme);
      setSelectedScheme(null);
      setLoginTab('signin');
      setActiveTab('login');
    }
  }, [isAuthLoading, isLoggedIn, selectedScheme, initialSchemeMode]);

  // Guard: If session finishes loading and user is unauthenticated on 'tracking' deep route, redirect to Sign In
  useEffect(() => {
    if (!isAuthLoading && !isLoggedIn && activeTab === 'dashboard' && dashboardSection === 'tracking' && pendingRedirectTarget === 'tracking') {
      setLoginTab('signin');
      setActiveTab('login');
    }
  }, [isAuthLoading, isLoggedIn, activeTab, dashboardSection, pendingRedirectTarget]);

  // Guard: Never keep an already authenticated user trapped on the Sign In page
  useEffect(() => {
    if (isAuthLoading || !isLoggedIn || !profile || activeTab !== 'login') {
      return;
    }

    // Allow a logged-in citizen to open Admin Portal login tab only when explicitly requested
    if (loginTab === 'admin' && profile.role !== 'admin') {
      return;
    }

    if (profile.role === 'admin') {
      setPendingApplicationScheme(null);
      setPendingRedirectTarget(null);
      setActiveTab('admin');
      return;
    }

    if (pendingApplicationScheme) {
      const target = pendingApplicationScheme;
      setPendingApplicationScheme(null);
      setPendingRedirectTarget(null);
      setHighlightedSchemeId(target.id);
      setSelectedScheme(target);
      setInitialSchemeMode('apply');
      setActiveTab('home');
      return;
    }

    if (pendingRedirectTarget === 'tracking') {
      setPendingRedirectTarget(null);
      setDashboardSection('tracking');
      setActiveTab('dashboard');
      return;
    }

    setActiveTab('dashboard');
  }, [isAuthLoading, isLoggedIn, profile, activeTab, loginTab, pendingApplicationScheme, pendingRedirectTarget]);

  // Helper: Select / Open a service with mandatory login enforcement before Apply Now
  const handleSelectScheme = useCallback((scheme: SchemeObj, mode: 'view' | 'apply' = 'view') => {
    setHighlightedSchemeId(scheme.id);

    if (mode === 'apply') {
      if (isAuthLoading) {
        // Wait for initial session check cleanly without falsely bouncing to Sign In
        setPendingApplicationScheme(scheme);
        setSelectedScheme(scheme);
        setInitialSchemeMode('apply');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (!isLoggedIn) {
        setPendingApplicationScheme(scheme);
        setPendingRedirectTarget(null);
        setSelectedScheme(null);
        setLoginTab('signin');
        setActiveTab('login');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }

    setSelectedScheme(scheme);
    setInitialSchemeMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [isAuthLoading, isLoggedIn]);

  // Submit new application (returns created application so SchemeDetailView shows Success Page)
  const handleAddNewApplication = async (formData: {
    schemeId: string;
    schemeName: string;
    documents: SupportingDocument[];
    officialFee: number;
    paysNow: boolean;
    paymentStatus?: 'Pending' | 'Paid' | 'Not Required';
    formData?: Record<string, any>;
    verificationResult?: VerificationResult;
    clientSubmissionKey?: string;
    orderId?: string;
    transactionId?: string;
    receiptNumber?: string;
  }): Promise<ApplicationRequest | null> => {
    const isFree = formData.officialFee === 0;
    const finalPaymentStatus = isFree ? 'Not Required' : (formData.paysNow ? 'Paid' : 'Pending');

    const res = await fetch('/api/applications', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...buildAuthHeaders()
      },
      body: JSON.stringify({
        schemeId: formData.schemeId,
        schemeName: formData.schemeName,
        applicantName: formData.formData?.fullName || profile?.name || 'Citizen',
        documents: formData.documents,
        officialFee: formData.officialFee,
        paysNow: formData.paysNow,
        paymentStatus: finalPaymentStatus,
        formData: formData.formData || {},
        verificationResult: formData.verificationResult,
        clientSubmissionKey: formData.clientSubmissionKey,
        orderId: formData.orderId,
        transactionId: formData.transactionId,
        receiptNumber: formData.receiptNumber
      })
    });

    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401) {
        authEpochRef.current += 1;
        clearClientSession();
        setPendingApplicationScheme(selectedScheme);
        setSelectedScheme(null);
        setLoginTab('signin');
        setActiveTab('login');
      }
      throw new Error(data.error || 'Failed to submit application. Please sign in and retry.');
    }

    const createdApp: ApplicationRequest = data.application || data;
    if (createdApp && createdApp.id) {
      setApplications(prev => {
        const exists = prev.some(a => a.id === createdApp.id);
        return exists ? prev : [createdApp, ...prev];
      });
      setNotifications(prev => [
        `Application submitted: ${formData.schemeName}. Reference ID: ${createdApp.submissionId}.`,
        ...prev
      ]);
      await fetchUserCollections();
      return createdApp;
    }

    return null;
  };

  // Navigate to Dashboard / Application Tracking after clicking "Success" on Application Submitted page
  const handleSuccessNavigateToTracking = (submissionId?: string) => {
    setSelectedScheme(null);
    setDashboardSection('tracking');
    if (submissionId) {
      setTrackingSubmissionId(submissionId);
    }
    setActiveTab('dashboard');
    fetchUserCollections();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Resolve incorrect documents re-upload
  const handleResolveDocumentIssue = (appId: string, updatedDocs: SupportingDocument[]) => {
    setApplications(prev => prev.map(app => {
      if (app.id === appId) {
        return {
          ...app,
          status: 'Under Verification' as const,
          documents: updatedDocs,
          statusLogs: [
            ...app.statusLogs,
            { 
              date: `${new Date().toISOString().split('T')[0]} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`, 
              message: "Citizen updated flagged documents. System re-initialized automated OCR audit.", 
              actor: "System Agent" 
            }
          ]
        };
      }
      return app;
    }));
  };

  // Add vigilance complaint
  const handleAddViolationComplaint = async (newComplaint: ComplaintRecord) => {
    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...buildAuthHeaders()
        },
        body: JSON.stringify(newComplaint)
      });
      const data = await res.json();
      if (res.ok && (data.complaint || data.id)) {
        setComplaints(prev => [data.complaint || data, ...prev]);
      } else {
        setComplaints(prev => [newComplaint, ...prev]);
      }
    } catch {
      setComplaints(prev => [newComplaint, ...prev]);
    }
  };

  // Dynamic admin update service handler
  const handleUpdateService = (updatedService: SchemeObj) => {
    setServicesList(prev => prev.map(s => s.id === updatedService.id ? updatedService : s));
  };

  // Admin status update handler
  const handleAdminAppStatusUpdate = (appId: string, newStatus: string, reason?: string) => {
    setApplications(prev => prev.map(a => {
      if (a.id === appId) {
        return {
          ...a,
          status: newStatus as any,
          rejectionReason: reason || a.rejectionReason,
          statusLogs: [
            ...a.statusLogs,
            {
              date: `${new Date().toISOString().split('T')[0]} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
              message: `Application marked as ${newStatus}${reason ? `: ${reason}` : ''}`,
              actor: profile?.name || "Admin Officer"
            }
          ]
        };
      }
      return a;
    }));
  };

  // Quick navigation from chatbot
  const handleQuickNavigateToDetails = (schemeId: string) => {
    const found = servicesList.find(s => s.id === schemeId);
    if (found) {
      setHighlightedSchemeId(found.id);
      setSelectedScheme(found);
      setInitialSchemeMode('view');
    }
  };

  // Handle Login details submission with immediate global auth update & redirect to next page
  const handleLoginSubmit = (userProfile: CitizenProfile, token: string) => {
    authEpochRef.current += 1;
    saveStoredSessionToken(token);
    authTokenRef.current = token;
    setAuthToken(token);
    setProfile(userProfile);
    setIsLoggedIn(true);
    setIsAuthLoading(false);

    // Fetch applications, payments, and complaints in the background using the verified token
    fetchUserCollections(token);

    if (userProfile.role === 'admin') {
      setPendingApplicationScheme(null);
      setPendingRedirectTarget(null);
      setSelectedScheme(null);
      setActiveTab('admin');
      setNotifications(prev => [
        `Welcome, Administrator (${userProfile.email})! Portal management unlocked.`,
        ...prev
      ]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setNotifications(prev => [
      `Welcome, ${userProfile.name}! Connected to ${userProfile.wardNo}, ${userProfile.district}.`,
      ...prev
    ]);

    if (pendingApplicationScheme) {
      const target = pendingApplicationScheme;
      setPendingApplicationScheme(null);
      setPendingRedirectTarget(null);
      setHighlightedSchemeId(target.id);
      setSelectedScheme(target);
      setInitialSchemeMode('apply');
      setActiveTab('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (pendingRedirectTarget === 'tracking') {
      setPendingRedirectTarget(null);
      setSelectedScheme(null);
      setDashboardSection('tracking');
      setActiveTab('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setPendingRedirectTarget(null);
    setSelectedScheme(null);
    setDashboardSection('dashboard');
    setActiveTab('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handle Explicit Logout -> Clear session and open Sign In page
  const handleLogout = async () => {
    authEpochRef.current += 1;
    const headers = buildAuthHeaders();
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers
      });
    } catch {
      // Ignore network errors during logout cleanup
    }
    clearClientSession();
    setSelectedScheme(null);
    setPendingApplicationScheme(null);
    setPendingRedirectTarget(null);
    setLoginTab('signin');
    setActiveTab('login');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateHome = () => {
    setSelectedScheme(null);
    setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateTracking = () => {
    setSelectedScheme(null);
    if (isAuthLoading) {
      setPendingRedirectTarget('tracking');
      setDashboardSection('tracking');
      setActiveTab('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!isLoggedIn) {
      setPendingRedirectTarget('tracking');
      setPendingApplicationScheme(null);
      setLoginTab('signin');
      setActiveTab('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setDashboardSection('tracking');
    setActiveTab('dashboard');
    fetchUserCollections();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loginRedirectNotice = pendingApplicationScheme
    ? `Please sign in or register as a Citizen to continue applying for "${pendingApplicationScheme.nameEN}".`
    : pendingRedirectTarget === 'tracking'
      ? 'Please sign in to track your submitted service applications.'
      : null;

  const renderAuthLoadingPanel = (subtitle: string) => (
    <div className="max-w-xl mx-auto my-12 animate-fade-in text-center px-4" id="auth-session-loading">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-10 space-y-4">
        <div className="w-10 h-10 border-4 border-blue-700 border-t-transparent rounded-full animate-spin mx-auto" />
        <h2 className="text-lg font-black text-slate-900">
          {lang === 'EN' ? 'Verifying Session...' : 'సెషన్ తనిఖీ చేస్తోంది...'}
        </h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen pb-16 flex flex-col font-sans transition-colors duration-150 ${highContrast ? 'dark bg-black text-white high-contrast' : 'bg-slate-50 text-slate-800'}`} id="app-container">
      
      {/* Header bar */}
      <Header
        profile={profile}
        lang={lang}
        setLang={setLang}
        highContrast={highContrast}
        setHighContrast={setHighContrast}
        fontSize={fontSize}
        setFontSize={setFontSize}
        activeTab={activeTab}
        setActiveTab={(t) => {
          setSelectedScheme(null);
          if (t === 'login') {
            if (!isAuthLoading && isLoggedIn && profile) {
              setActiveTab(profile.role === 'admin' ? 'admin' : 'dashboard');
              return;
            }
            setPendingApplicationScheme(null);
            setPendingRedirectTarget(null);
            setLoginTab('signin');
          } else if (t === 'dashboard') {
            setDashboardSection('dashboard');
          }
          setActiveTab(t);
        }}
        onNavigateHome={navigateHome}
        onNavigateTracking={navigateTracking}
        onNavigateAdmin={() => {
          setSelectedScheme(null);
          setActiveTab('admin');
          if (!isLoggedIn || profile?.role !== 'admin') {
            setLoginTab('admin');
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigateSchemes={() => {
          setActiveTab('home');
          setSelectedScheme(null);
          setTimeout(() => {
            const el = document.getElementById('schemes-grid-section');
            if (el) {
              el.scrollIntoView({ behavior: 'smooth' });
            }
          }, 80);
        }}
        notifications={notifications}
        clearNotifications={() => setNotifications([])}
        isLoggedIn={isLoggedIn}
        onLogout={handleLogout}
      />

      {/* Main Workspace Frame container */}
      <main className={`max-w-7xl mx-auto px-4 md:px-6 mt-8 flex-1 w-full text-${fontSize}`} id="main-frame">
        {selectedScheme ? (
          isAuthLoading && initialSchemeMode === 'apply' ? (
            renderAuthLoadingPanel(lang === 'EN' ? 'Checking authentication before opening application form.' : 'దరఖాస్తు ఫారమ్ తెరిచే ముందు సెషన్ తనిఖీ చేస్తోంది.')
          ) : (
            /* Detailed Scheme Card with View Eligibility & Apply Now modes */
            <SchemeDetailView
              scheme={selectedScheme}
              lang={lang}
              initialMode={initialSchemeMode}
              isLoggedIn={isLoggedIn}
              authToken={authToken}
              onRequireSignIn={() => {
                if (isAuthLoading) return;
                if (isLoggedIn) {
                  authEpochRef.current += 1;
                  clearClientSession();
                }
                setPendingApplicationScheme(selectedScheme);
                setSelectedScheme(null);
                setLoginTab('signin');
                setActiveTab('login');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBack={() => setSelectedScheme(null)}
              onSubmit={handleAddNewApplication}
              onSuccessNavigateToTracking={handleSuccessNavigateToTracking}
              profile={profile}
            />
          )
        ) : (
          /* Multi tab workspaces */
          <>
            {activeTab === 'home' && (
              <HomeView
                schemes={servicesList}
                lang={lang}
                selectedSchemeId={highlightedSchemeId}
                onHighlightScheme={(schemeId) => setHighlightedSchemeId(schemeId)}
                onLogoClick={navigateHome}
                onSelectScheme={handleSelectScheme}
              />
            )}

            {activeTab === 'dashboard' && (
              <DashboardView
                profile={profile}
                applications={applications}
                payments={payments}
                services={servicesList}
                lang={lang}
                isLoggedIn={isLoggedIn}
                isAuthLoading={isAuthLoading}
                authToken={authToken}
                initialSection={dashboardSection}
                initialTrackingSubmissionId={trackingSubmissionId}
                selectedSchemeId={highlightedSchemeId}
                onHighlightScheme={(schemeId) => setHighlightedSchemeId(schemeId)}
                onNavigateHome={navigateHome}
                onRefreshApplications={() => fetchUserCollections()}
                onNavigateSignIn={() => {
                  setLoginTab('signin');
                  setActiveTab('login');
                }}
                onNavigateRegister={() => {
                  setLoginTab('register');
                  setActiveTab('login');
                }}
                onLogout={handleLogout}
                onSelectService={handleSelectScheme}
                onResolveCorrection={handleResolveDocumentIssue}
              />
            )}

            {activeTab === 'login' && (
              isAuthLoading ? (
                renderAuthLoadingPanel(lang === 'EN' ? 'Checking active login session.' : 'ప్రస్తుత లాగిన్ సెషన్ తనిఖీ చేస్తోంది.')
              ) : (
                <LoginView
                  onLogin={handleLoginSubmit}
                  lang={lang}
                  initialTab={loginTab}
                  redirectNotice={loginRedirectNotice}
                />
              )
            )}

            {activeTab === 'transparency' && (
              <TransparencyTab
                complaints={complaints}
                onAddComplaint={handleAddViolationComplaint}
                lang={lang}
              />
            )}

            {activeTab === 'admin' && (
              isAuthLoading ? (
                renderAuthLoadingPanel(lang === 'EN' ? 'Verifying administrator session.' : 'అడ్మిన్ సెషన్ తనిఖీ చేస్తోంది.')
              ) : isLoggedIn && profile?.role === 'admin' ? (
                <AdminView
                  services={servicesList}
                  onUpdateService={handleUpdateService}
                  applications={applications}
                  payments={payments}
                  lang={lang}
                  profile={profile}
                  authToken={authToken}
                  onNavigateHome={navigateHome}
                  onUpdateAppStatus={handleAdminAppStatusUpdate}
                  onRefreshApplications={() => fetchUserCollections()}
                />
              ) : (
                <LoginView
                  onLogin={handleLoginSubmit}
                  lang={lang}
                  initialTab="admin"
                />
              )
            )}
          </>
        )}
      </main>

      {/* Interactive Floating support assistant chatbot */}
      <Chatbot 
        lang={lang}
        onQuickNavigate={handleQuickNavigateToDetails}
      />
    </div>
  );
}
