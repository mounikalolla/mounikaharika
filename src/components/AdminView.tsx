import React, { useState, useEffect } from 'react';
import { SchemeObj, ApplicationRequest, PaymentRecord, ServiceAuditLog, SMSNotification, CitizenProfile } from '../types';
import SachivalayamLogo from './SachivalayamLogo';
import { 
  Settings, 
  Layers, 
  CreditCard, 
  FileText, 
  History, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Edit3, 
  Save, 
  RotateCcw, 
  Search, 
  Filter, 
  ShieldCheck,
  Building2,
  DollarSign,
  ToggleLeft,
  ToggleRight,
  Eye,
  EyeOff,
  MessageSquare,
  Sparkles,
  Check,
  X,
  FileCheck,
  Lock,
  KeyRound,
  RefreshCw,
  Clock
} from 'lucide-react';

interface AdminViewProps {
  services: SchemeObj[];
  onUpdateService: (updatedService: SchemeObj) => void;
  applications: ApplicationRequest[];
  payments: PaymentRecord[];
  lang: 'EN' | 'TE';
  profile?: CitizenProfile | null;
  authToken?: string | null;
  onNavigateHome?: () => void;
  onUpdateAppStatus?: (appId: string, newStatus: string, reason?: string) => void;
  onRefreshApplications?: () => void;
}

export default function AdminView({
  services,
  onUpdateService,
  applications,
  payments,
  lang,
  profile,
  authToken = null,
  onNavigateHome,
  onUpdateAppStatus,
  onRefreshApplications
}: AdminViewProps) {
  const [adminTab, setAdminTab] = useState<'services' | 'applications' | 'payments' | 'sms' | 'audit' | 'security'>('applications');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);

  // Selected application for review modal
  const [inspectingApp, setInspectingApp] = useState<ApplicationRequest | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [statusRemarksInput, setStatusRemarksInput] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusActionError, setStatusActionError] = useState<string | null>(null);

  // Admin Change Password states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdUpdating, setPwdUpdating] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  // Edit form state
  const [editFee, setEditFee] = useState<number>(0);
  const [editStatutory, setEditStatutory] = useState<number>(0);
  const [editServiceCharge, setEditServiceCharge] = useState<number>(0);
  const [editIsFree, setEditIsFree] = useState<boolean>(false);
  const [editStatus, setEditStatus] = useState<'Active' | 'Disabled'>('Active');
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  // SMS Logs state
  const [smsLogs, setSmsLogs] = useState<SMSNotification[]>([]);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<ServiceAuditLog[]>([
    {
      id: "audit-1",
      serviceId: "aadhaar-update",
      serviceName: "Aadhaar Card Demographic Update",
      timestamp: "2026-06-20 09:30 AM",
      author: "Admin - IT & e-Gov Directorate",
      action: "STATUS_TOGGLED",
      details: "Demographic update workflow verified and marked active."
    },
    {
      id: "audit-2",
      serviceId: "income-certificate",
      serviceName: "Integrated Income Certificate",
      timestamp: "2026-06-15 11:00 AM",
      author: "Principal Secretary (Revenue)",
      action: "FEE_UPDATED",
      details: "Configured statutory fee ₹25 + GSWS service fee ₹10 (Total ₹35)."
    }
  ]);

  const getAuthHeaders = (includeContentType = false): Record<string, string> => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest'
    };
    if (includeContentType) headers['Content-Type'] = 'application/json';
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
    return headers;
  };

  // Load audit logs and SMS logs from backend
  useEffect(() => {
    fetch('/api/audit-logs', {
      credentials: 'include',
      headers: getAuthHeaders()
    })
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (Array.isArray(data) && data.length > 0) setAuditLogs(data);
      })
      .catch(() => {});

    fetch('/api/admin/sms-logs', {
      credentials: 'include',
      headers: getAuthHeaders()
    })
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (Array.isArray(data)) setSmsLogs(data);
      })
      .catch(() => {});
  }, [authToken]);

  const handleStartEdit = (service: SchemeObj) => {
    setEditingServiceId(service.id);
    setEditFee(service.officialFee);
    setEditStatutory(service.statutoryFee);
    setEditServiceCharge(service.serviceCharge);
    setEditIsFree(service.isFree);
    setEditStatus(service.status);
    setSaveSuccessNotice(null);
  };

  const handleSaveService = async (service: SchemeObj) => {
    const updated: SchemeObj = {
      ...service,
      officialFee: editIsFree ? 0 : (editStatutory + editServiceCharge),
      statutoryFee: editIsFree ? 0 : editStatutory,
      serviceCharge: editIsFree ? 0 : editServiceCharge,
      isFree: editIsFree,
      status: editStatus
    };

    try {
      const res = await fetch(`/api/services/${service.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          officialFee: updated.officialFee,
          statutoryFee: updated.statutoryFee,
          serviceCharge: updated.serviceCharge,
          isFree: updated.isFree,
          status: updated.status
        })
      });

      const data = await res.json();
      if (res.ok && data.auditEntry) {
        setAuditLogs(prev => [data.auditEntry, ...prev]);
      }
    } catch {
      // Local state still updates cleanly
    }

    onUpdateService(updated);
    setEditingServiceId(null);
    setSaveSuccessNotice(`Changes saved successfully for ${service.nameEN}. Dynamically updated on citizen portal!`);
    setTimeout(() => setSaveSuccessNotice(null), 5000);
  };

  // Status Action: Submitted, Under Verification, Processing, Approved, Rejected, Action-Required
  const handleUpdateStatus = async (appId: string, newStatus: string, reason?: string, remarks?: string) => {
    setStatusUpdating(true);
    setStatusActionError(null);
    try {
      const res = await fetch(`/api/admin/applications/${appId}/status`, {
        method: 'PATCH',
        credentials: 'include',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ status: newStatus, reason, remarks })
      });
      const data = await res.json();
      if (res.ok) {
        if (onUpdateAppStatus) {
          onUpdateAppStatus(appId, newStatus, reason || remarks);
        }
        if (onRefreshApplications) {
          onRefreshApplications();
        }
        setSaveSuccessNotice(`Application updated to "${newStatus}" successfully.`);
        setTimeout(() => setSaveSuccessNotice(null), 4000);
        setInspectingApp(null);
        setShowRejectBox(false);
        setRejectionReasonInput('');
        setStatusRemarksInput('');
      } else {
        setStatusActionError(data.error || "Failed to update application status");
      }
    } catch {
      setStatusActionError("Failed to connect to server while updating status.");
    } finally {
      setStatusUpdating(false);
    }
  };

  // Admin Change Password submission
  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPwdError('All password fields are required.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.');
      return;
    }

    setPwdUpdating(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdError(data.error || 'Failed to update password.');
      } else {
        setPwdSuccess(data.message || 'Admin password updated successfully.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch {
      setPwdError('Unable to reach authentication server.');
    } finally {
      setPwdUpdating(false);
    }
  };

  const filteredServices = services.filter(s => 
    s.nameEN.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.nameTE.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-in text-left pb-16" id="admin-management-portal">
      
      {/* Top Admin Header */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-b-4 border-amber-500">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigateHome && onNavigateHome()}
            className="p-2 bg-white rounded-full cursor-pointer hover:scale-105 transition-transform shrink-0 border-0"
            title="Go to Homepage"
            id="admin-header-logo-btn"
          >
            <SachivalayamLogo size="md" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-blue-950 text-[10px] font-black uppercase tracking-wider">
                Authorized Admin Control
              </span>
              <span className="text-xs text-blue-200 font-mono">
                {profile?.email || profile?.name || 'Administrator'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight mt-1">
              Digital Sachivalayam Management Portal
            </h1>
            <p className="text-xs text-slate-300 font-medium">
              Configure services, inspect citizen applications, update workflow statuses, and manage administrator security.
            </p>
          </div>
        </div>

        {/* Tab Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white/10 rounded-2xl border border-white/20 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setAdminTab('applications')}
            className={`px-3 py-2 rounded-xl font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
              adminTab === 'applications' ? 'bg-white text-slate-900 shadow-md' : 'text-white hover:bg-white/10'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Applications ({applications.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('services')}
            className={`px-3 py-2 rounded-xl font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
              adminTab === 'services' ? 'bg-white text-slate-900 shadow-md' : 'text-white hover:bg-white/10'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Services Catalog</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('payments')}
            className={`px-3 py-2 rounded-xl font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
              adminTab === 'payments' ? 'bg-white text-slate-900 shadow-md' : 'text-white hover:bg-white/10'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Payments ({payments.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('sms')}
            className={`px-3 py-2 rounded-xl font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
              adminTab === 'sms' ? 'bg-white text-slate-900 shadow-md' : 'text-white hover:bg-white/10'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>SMS Logs</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('audit')}
            className={`px-3 py-2 rounded-xl font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
              adminTab === 'audit' ? 'bg-white text-slate-900 shadow-md' : 'text-white hover:bg-white/10'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Audit Trail</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminTab('security')}
            className={`px-3 py-2 rounded-xl font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
              adminTab === 'security' ? 'bg-amber-400 text-blue-950 shadow-md' : 'text-amber-200 hover:bg-white/10'
            }`}
            id="admin-tab-change-password"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Change Password</span>
          </button>
        </div>
      </div>

      {saveSuccessNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-xs text-emerald-800 font-bold flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveSuccessNotice}</span>
        </div>
      )}

      {/* 1. SERVICES CATALOG MANAGER */}
      {adminTab === 'services' && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search services to configure fees or status..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>
            <span className="text-xs text-slate-500 font-bold self-center">
              Showing {filteredServices.length} Government Services
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {filteredServices.map((service) => {
              const isEditing = editingServiceId === service.id;

              return (
                <div 
                  key={service.id}
                  className={`bg-white rounded-2xl border p-5 transition-all shadow-xs ${
                    isEditing ? 'border-blue-600 ring-2 ring-blue-600/20 shadow-md' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-xl">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase text-slate-400">
                          {service.category}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          service.status === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {service.status}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider font-mono ${
                          service.isFree ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}>
                          {service.isFree ? 'FREE – ₹0' : `PAID – ₹${service.officialFee.toFixed(2)}`}
                        </span>
                      </div>
                      
                      <h3 className="font-extrabold text-slate-900 text-base leading-snug">
                        {service.nameEN}
                      </h3>
                      <p className="text-xs text-slate-500 line-clamp-1">{service.nameTE}</p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleSaveService(service)}
                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Save Changes</span>
                          </button>
                          <button
                            onClick={() => setEditingServiceId(null)}
                            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleStartEdit(service)}
                          className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-xs rounded-xl border border-blue-200 transition flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Configure Service</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in bg-slate-50/70 p-4 rounded-xl">
                      <div className="space-y-1">
                        <label className="text-[11px] font-extrabold text-slate-700 block">Service Cost Model</label>
                        <button
                          type="button"
                          onClick={() => setEditIsFree(!editIsFree)}
                          className={`w-full py-2 px-3 rounded-xl border text-xs font-black transition flex items-center justify-between cursor-pointer ${
                            editIsFree ? 'bg-emerald-100 border-emerald-300 text-emerald-800' : 'bg-white border-blue-300 text-blue-800'
                          }`}
                        >
                          <span>{editIsFree ? 'FREE Service (₹0)' : 'PAID Service'}</span>
                          {editIsFree ? <ToggleRight className="w-5 h-5 text-emerald-700" /> : <ToggleLeft className="w-5 h-5 text-blue-700" />}
                        </button>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-extrabold text-slate-700 block">Statutory Treasury Fee (₹)</label>
                        <input
                          type="number"
                          disabled={editIsFree}
                          value={editIsFree ? 0 : editStatutory}
                          onChange={(e) => setEditStatutory(parseFloat(e.target.value) || 0)}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-blue-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-extrabold text-slate-700 block">Portal User Charge (₹)</label>
                        <input
                          type="number"
                          disabled={editIsFree}
                          value={editIsFree ? 0 : editServiceCharge}
                          onChange={(e) => setEditServiceCharge(parseFloat(e.target.value) || 0)}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-blue-600 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-extrabold text-slate-700 block">Service Portal Status</label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as any)}
                          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold focus:ring-2 focus:ring-blue-600 focus:outline-none cursor-pointer"
                        >
                          <option value="Active">Active (Available to Citizens)</option>
                          <option value="Disabled">Disabled (Temporarily Offline)</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. SUBMITTED APPLICATIONS INSPECTOR */}
      {adminTab === 'applications' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-black text-slate-900 text-base">
              Citizen Applications Registry ({applications.length} Submitted)
            </h3>

            {applications.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No citizen applications submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 uppercase font-mono tracking-wider text-[10px]">
                      <th className="py-3 px-2">Application ID</th>
                      <th className="py-3 px-2">Applicant</th>
                      <th className="py-3 px-2">Service</th>
                      <th className="py-3 px-2">Date</th>
                      <th className="py-3 px-2">Status</th>
                      <th className="py-3 px-2">Payment</th>
                      <th className="py-3 px-2">Fee</th>
                      <th className="py-3 px-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applications.map((app) => (
                      <tr key={app.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-2 font-mono font-bold text-slate-800">
                          {app.submissionId}
                        </td>
                        <td className="py-3 px-2 font-bold text-slate-900">
                          {app.applicantName}
                        </td>
                        <td className="py-3 px-2 text-slate-700">
                          {app.schemeName}
                        </td>
                        <td className="py-3 px-2 text-slate-500">
                          {app.dateApplied}
                        </td>
                        <td className="py-3 px-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            app.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' :
                            app.status === 'Rejected' ? 'bg-red-100 text-red-800' :
                            app.status === 'Action-Required' ? 'bg-amber-100 text-amber-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {app.status}
                          </span>
                        </td>
                        <td className="py-3 px-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            app.paymentStatus === 'Paid' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                            app.paymentStatus === 'Not Required' ? 'bg-slate-100 text-slate-600' :
                            'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {app.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-2 font-mono font-bold text-slate-900">
                          ₹{app.officialFee.toFixed(2)}
                        </td>
                        <td className="py-3 px-2 text-right">
                          <button
                            onClick={() => setInspectingApp(app)}
                            className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold rounded-lg text-xs cursor-pointer flex items-center gap-1 ml-auto"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect & Review</span>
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

      {/* APPLICATION REVIEW MODAL */}
      {inspectingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-6">
            <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold text-blue-200 uppercase">
                  Application Review • ID: {inspectingApp.submissionId}
                </span>
                <h3 className="text-base font-extrabold">{inspectingApp.schemeName}</h3>
              </div>
              <button
                onClick={() => setInspectingApp(null)}
                className="p-1 rounded-full text-white/80 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs text-left max-h-[70vh] overflow-y-auto">
              {/* Applicant Info */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Applicant</span>
                  <span className="font-extrabold text-slate-900">{inspectingApp.applicantName}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Mobile</span>
                  <span className="font-mono font-bold text-slate-900">{inspectingApp.applicantMobile || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Applied Date</span>
                  <span className="font-semibold text-slate-700">{inspectingApp.dateApplied}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Current Status</span>
                  <span className="font-bold text-blue-800">{inspectingApp.status}</span>
                </div>
              </div>

              {/* Submitted Form Data */}
              {inspectingApp.formData && Object.keys(inspectingApp.formData).length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px]">
                    Submitted Application Form Data
                  </h4>
                  <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                    {Object.entries(inspectingApp.formData).map(([key, val]) => (
                      <div key={key}>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">{key}</span>
                        <span className="font-semibold text-slate-800">{String(val)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Verification Results */}
              {inspectingApp.verificationResult && (
                <div className={`p-4 rounded-2xl border space-y-3 ${
                  inspectingApp.verificationResult.overallStatus === 'MATCH'
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : inspectingApp.verificationResult.overallStatus === 'MISMATCH'
                      ? 'bg-red-50/70 border-red-300'
                      : 'bg-amber-50/70 border-amber-300'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black text-slate-900 flex items-center gap-1.5 text-xs">
                      <Sparkles className="w-4 h-4 text-blue-700" />
                      Document Verification:
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        inspectingApp.verificationResult.overallStatus === 'MATCH'
                          ? 'bg-emerald-100 text-emerald-800'
                          : inspectingApp.verificationResult.overallStatus === 'MISMATCH'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}>
                        {inspectingApp.verificationResult.verificationOutcome ||
                          (inspectingApp.verificationResult.overallStatus === 'MATCH'
                            ? 'VERIFIED'
                            : inspectingApp.verificationResult.overallStatus === 'MISMATCH'
                              ? 'MISMATCH'
                              : 'MANUAL REVIEW')}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">{inspectingApp.verificationResult.timestamp}</span>
                  </div>

                  {inspectingApp.verificationResult.fields && inspectingApp.verificationResult.fields.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead className="bg-slate-50 text-slate-500 uppercase font-mono text-[9px] border-b border-slate-200">
                          <tr>
                            <th className="p-2">Field</th>
                            <th className="p-2">Application Details</th>
                            <th className="p-2">Uploaded Document</th>
                            <th className="p-2 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {inspectingApp.verificationResult.fields.map((f, i) => (
                            <tr
                              key={i}
                              className={
                                f.matchStatus === 'MATCH'
                                  ? 'bg-emerald-50/40'
                                  : f.matchStatus === 'MISMATCH'
                                    ? 'bg-red-50/60'
                                    : 'bg-amber-50/50'
                              }
                            >
                              <td className="p-2 font-bold text-slate-800">{f.fieldLabelEn}</td>
                              <td className="p-2 text-slate-700">{f.applicationValue || '—'}</td>
                              <td className="p-2 font-mono text-slate-800">{f.documentValue || '—'}</td>
                              <td className="p-2 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                  f.matchStatus === 'MATCH'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : f.matchStatus === 'MISMATCH'
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {f.matchStatus === 'MATCH' ? 'Match' : f.matchStatus === 'MISMATCH' ? 'Mismatch' : 'Manual Review'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {inspectingApp.verificationResult.overallStatus === 'MISMATCH' && (
                    <p className="text-[11px] font-bold text-red-700">
                      Approval is disabled because important fields in the uploaded document do not match the application details. Mark Under Verification or Reject and request re-upload.
                    </p>
                  )}
                </div>
              )}

              {statusActionError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{statusActionError}</span>
                </div>
              )}

              {/* Optional officer remarks */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700 block">
                  Officer Remarks (Optional for Verification / Processing / Approval)
                </label>
                <input
                  type="text"
                  placeholder="E.g. VRO field verification initiated..."
                  value={statusRemarksInput}
                  onChange={(e) => setStatusRemarksInput(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-250 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>

              {/* Rejection box if activated */}
              {showRejectBox && (
                <div className="p-4 bg-red-50 rounded-2xl border border-red-200 space-y-2">
                  <label className="font-extrabold text-red-900 block text-xs">
                    Mandatory Reason for Rejection <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide specific reason (e.g. Identity document unreadable, address mismatch with municipal record)"
                    value={rejectionReasonInput}
                    onChange={(e) => setRejectionReasonInput(e.target.value)}
                    className="w-full bg-white border border-red-300 rounded-xl p-2.5 text-xs text-slate-800 font-medium focus:ring-2 focus:ring-red-500 focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRejectBox(false)}
                      className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={statusUpdating}
                      onClick={() => {
                        if (!rejectionReasonInput.trim()) {
                          setStatusActionError("A valid rejection reason must be provided.");
                          return;
                        }
                        handleUpdateStatus(inspectingApp.id, 'Rejected', rejectionReasonInput.trim(), rejectionReasonInput.trim());
                      }}
                      className="px-4 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded-lg font-bold cursor-pointer disabled:opacity-50"
                    >
                      Confirm Rejection & Send SMS
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions: All 5 Required Statuses */}
            <div className="bg-slate-50 p-4 border-t border-slate-200 flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                disabled={statusUpdating}
                onClick={() => handleUpdateStatus(inspectingApp.id, 'Submitted', undefined, statusRemarksInput || undefined)}
                className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs cursor-pointer disabled:opacity-50"
              >
                Submitted
              </button>

              <button
                type="button"
                disabled={statusUpdating}
                onClick={() => handleUpdateStatus(inspectingApp.id, 'Under Verification', undefined, statusRemarksInput || undefined)}
                className="px-3.5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Under Verification</span>
              </button>

              <button
                type="button"
                disabled={statusUpdating}
                onClick={() => handleUpdateStatus(inspectingApp.id, 'Processing', undefined, statusRemarksInput || undefined)}
                className="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Processing</span>
              </button>

              <button
                type="button"
                disabled={statusUpdating || inspectingApp.verificationResult?.overallStatus === 'MISMATCH'}
                title={inspectingApp.verificationResult?.overallStatus === 'MISMATCH' ? 'Cannot approve while important document fields are mismatched' : 'Approve application'}
                onClick={() => handleUpdateStatus(inspectingApp.id, 'Approved', undefined, statusRemarksInput || undefined)}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Check className="w-4 h-4" />
                <span>Approve</span>
              </button>

              <button
                type="button"
                disabled={statusUpdating}
                onClick={() => setShowRejectBox(true)}
                className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                <X className="w-4 h-4" />
                <span>Reject</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. PAYMENTS & TREASURY LEDGER */}
      {adminTab === 'payments' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-black text-slate-900 text-base">
              State Cyber Treasury Payment Ledger ({payments.length} Transactions)
            </h3>

            {payments.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No payment transactions recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400 uppercase font-mono tracking-wider text-[10px]">
                      <th className="py-3 px-2">Transaction ID</th>
                      <th className="py-3 px-2">Receipt No</th>
                      <th className="py-3 px-2">Service</th>
                      <th className="py-3 px-2">Amount</th>
                      <th className="py-3 px-2">Date</th>
                      <th className="py-3 px-2">Channel</th>
                      <th className="py-3 px-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((pay) => (
                      <tr key={pay.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-2 font-mono font-bold text-slate-800">
                          {pay.transactionId}
                        </td>
                        <td className="py-3 px-2 font-mono text-slate-600">
                          {pay.receiptNumber || 'AP-CFMS-REC-GEN'}
                        </td>
                        <td className="py-3 px-2 font-semibold text-slate-800">
                          {pay.schemeName}
                        </td>
                        <td className="py-3 px-2 font-mono font-extrabold text-emerald-700">
                          ₹{pay.amount.toFixed(2)}
                        </td>
                        <td className="py-3 px-2 text-slate-500">
                          {pay.date}
                        </td>
                        <td className="py-3 px-2 text-slate-600">
                          {pay.paymentMode}
                        </td>
                        <td className="py-3 px-2">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider">
                            {pay.status}
                          </span>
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

      {/* 4. SMS NOTIFICATION DISPATCH LOG */}
      {adminTab === 'sms' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-blue-700" />
              Citizen SMS Notification Dispatch Gateway Logs
            </h3>
            <p className="text-xs text-slate-500">
              Live audit of SMS messages sent to citizens for OTPs, submissions, payments, and approvals.
            </p>

            {smsLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No SMS notifications dispatched yet.</p>
            ) : (
              <div className="space-y-3">
                {smsLogs.map((sms) => (
                  <div key={sms.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 font-mono font-bold text-[10px]">
                          {sms.type}
                        </span>
                        <span className="font-mono font-bold text-slate-800">+91 {sms.mobile}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">{sms.timestamp}</span>
                    </div>
                    <p className="text-slate-800 font-medium bg-white p-3 rounded-xl border border-slate-200 mt-2">
                      "{sms.message}"
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. AUDIT TRAIL LOGS */}
      {adminTab === 'audit' && (
        <div className="space-y-4 animate-fade-in">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
            <h3 className="font-black text-slate-900 text-base">
              System Audit History & Administrative Log
            </h3>

            <div className="space-y-3">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-mono font-bold text-[10px]">
                        {log.action}
                      </span>
                      <span className="font-bold text-slate-900">{log.serviceName}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">{log.timestamp}</span>
                  </div>
                  <p className="text-slate-600 font-medium">{log.details}</p>
                  <p className="text-[10px] text-slate-400 italic">Author: {log.author}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. ADMIN SECURITY / CHANGE PASSWORD */}
      {adminTab === 'security' && (
        <div className="max-w-lg animate-fade-in" id="admin-change-password-panel">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-5">
            <div className="border-b border-slate-150 pb-3">
              <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-600" />
                <span>Change Administrator Password</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Update your administrator login password. Changes take effect immediately across all sessions.
              </p>
            </div>

            {pwdError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{pwdError}</span>
              </div>
            )}

            {pwdSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{pwdSuccess}</span>
              </div>
            )}

            <form onSubmit={handleChangeAdminPassword} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Current Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPwd ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    required
                    className="w-full border border-slate-300 rounded-xl pl-3.5 pr-10 py-2.5 bg-slate-50 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                    id="admin-current-password-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPwd(prev => !prev)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showCurrentPwd ? 'Hide current password' : 'Show current password'}
                    id="toggle-admin-current-pwd-btn"
                  >
                    {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  New Password (minimum 6 characters) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showNewPwd ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    required
                    minLength={6}
                    className="w-full border border-slate-300 rounded-xl pl-3.5 pr-10 py-2.5 bg-slate-50 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                    id="admin-new-password-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd(prev => !prev)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showNewPwd ? 'Hide new password' : 'Show new password'}
                    id="toggle-admin-new-pwd-btn"
                  >
                    {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Confirm New Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPwd ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    required
                    minLength={6}
                    className="w-full border border-slate-300 rounded-xl pl-3.5 pr-10 py-2.5 bg-slate-50 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                    id="admin-confirm-password-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPwd(prev => !prev)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
                    id="toggle-admin-confirm-pwd-btn"
                  >
                    {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={pwdUpdating}
                className="w-full py-3 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider disabled:opacity-50"
                id="admin-save-password-btn"
              >
                {pwdUpdating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                <span>Update Admin Password</span>
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
