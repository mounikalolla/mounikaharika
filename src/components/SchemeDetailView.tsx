import React, { useState, useEffect, useRef } from 'react';
import { 
  SchemeObj, 
  SupportingDocument, 
  PaymentReceipt, 
  VerificationResult, 
  VerificationComparisonField,
  VerificationAuthenticityCheck,
  CentralizedDocument,
  CitizenProfile,
  ApplicationRequest
} from '../types';
import PaymentReceiptModal from './PaymentReceiptModal';
import SachivalayamLogo from './SachivalayamLogo';
import { AP_DISTRICTS, ALL_INDIAN_STATES } from '../data/andhraLocations';
import { 
  ArrowLeft, 
  Check, 
  Upload, 
  AlertTriangle, 
  ShieldAlert, 
  Sparkles, 
  FileText, 
  CheckCircle2, 
  X,
  Lock,
  ChevronDown,
  ChevronUp,
  Clock,
  ShieldCheck,
  Building2,
  AlertCircle,
  FileCheck,
  Info,
  ArrowRight,
  Receipt,
  FileImage,
  RefreshCw,
  Search,
  CheckCircle,
  Eye,
  Edit2,
  Trash2
} from 'lucide-react';

interface SchemeDetailViewProps {
  scheme: SchemeObj;
  lang: 'EN' | 'TE';
  isLoggedIn?: boolean;
  authToken?: string | null;
  onRequireSignIn?: () => void;
  onBack: () => void;
  onSubmit: (formData: {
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
  }) => Promise<ApplicationRequest | null> | void;
  onSuccessNavigateToTracking?: (submissionId?: string) => void;
  initialMode?: 'view' | 'apply';
  profile?: CitizenProfile | null;
}

export default function SchemeDetailView({ 
  scheme, 
  lang, 
  isLoggedIn = false,
  authToken = null,
  onRequireSignIn,
  onBack, 
  onSubmit, 
  onSuccessNavigateToTracking,
  initialMode = 'view',
  profile
}: SchemeDetailViewProps) {
  // Navigation sub-steps: 'eligibility' | 'form' | 'verify' | 'review'
  const [activeTab, setActiveTab] = useState<'eligibility' | 'form' | 'verify' | 'review'>(
    initialMode === 'apply' && isLoggedIn ? 'form' : 'eligibility'
  );

  useEffect(() => {
    if (initialMode === 'apply' && isLoggedIn) {
      setActiveTab('form');
    }
  }, [initialMode, isLoggedIn, scheme.id]);

  const navigateDetailTab = (tab: 'eligibility' | 'form' | 'verify' | 'review') => {
    if (tab !== 'eligibility' && !isLoggedIn) {
      if (onRequireSignIn) onRequireSignIn();
      return;
    }
    setActiveTab(tab);
  };

  const isPanService = scheme.id.includes('pan') || scheme.nameEN.toLowerCase().includes('pan');

  // =========================================================================
  // REQUIREMENT PART 2: APPLICATION FORMS – REMOVE ALL DEFAULT VALUES
  // All text input fields must initially be empty. Use placeholders.
  // =========================================================================
  const [formData, setFormData] = useState<Record<string, any>>({
    fullName: "",
    fatherName: "",
    motherName: "",
    mobile: "",
    aadhaarNumber: "",
    dob: "",
    gender: "",
    email: "",
    address: "",
    state: "Andhra Pradesh",
    district: "",
    mandal: "",
    ward: "",
    pincode: "",
    // Income Specific
    occupation: "",
    salaryIncome: "",
    agriIncome: "",
    otherIncome: "",
    totalIncome: "",
    rationCardNo: "",
    purpose: "",
    // Caste / Integrated Specific
    casteCategory: "",
    subCaste: "",
    nativityPlace: "",
    schoolStudied: "",
    // Rice Card
    gasConnectionId: "",
    electricityConsumerNo: "",
    // Birth Certificate
    childName: "",
    placeOfBirth: "",
    // Death Certificate
    deceasedName: "",
    dateOfDeath: "",
    causeOfDeath: "",
    informantRelation: "",
    // Aadhaar Demographic
    fieldsToUpdate: [],
    oldValue: "",
    newValue: "",
    updateReason: "",
    // PAN Card Form 93 Specific
    panProofOfIdentity: "Aadhaar Card",
    panProofOfAddress: "Aadhaar Card",
    panProofOfDob: "10th Class / Matriculation Certificate or Marksheet",
    panDeclarationConsent: false
  });

  // =========================================================================
  // REQUIREMENT PART 4: CENTRALIZED DOCUMENT MANAGEMENT SYSTEM
  // No duplicate uploads. Documents registered once and reused across stages.
  // =========================================================================
  const [centralizedDocs, setCentralizedDocs] = useState<Record<string, CentralizedDocument>>({});

  // Form error states
  const [formValidationErrors, setFormValidationErrors] = useState<string[]>([]);

  // AI Verification State
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [selectedUploadDocType, setSelectedUploadDocType] = useState('Aadhaar Card');

  // Final Review Declaration
  const [finalDeclarationChecked, setFinalDeclarationChecked] = useState(false);

  // FAQ accordion
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Payment states
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [activePaymentOrderId, setActivePaymentOrderId] = useState<string | null>(null);
  const [selectedPaymentMode, setSelectedPaymentMode] = useState<'UPI' | 'QR' | 'CARD' | 'NB'>('UPI');
  const [upiId, setUpiId] = useState('');
  const [generatedReceipt, setGeneratedReceipt] = useState<PaymentReceipt | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  // Submission lock & success screen state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const clientSubmissionKeyRef = useRef(`sub-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submittedApplication, setSubmittedApplication] = useState<ApplicationRequest | null>(null);

  const isFreeService = scheme.isFree || scheme.officialFee === 0;

  const getRequestHeaders = () => {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    };
    if (authToken) h['Authorization'] = `Bearer ${authToken}`;
    return h;
  };

  // Selected district object for dynamic mandals
  const selectedDistrictObj = AP_DISTRICTS.find(d => d.district === formData.district);
  const mandalsList = selectedDistrictObj ? selectedDistrictObj.mandals : [];

  // Handle deliberate citizen action to auto-fill from saved profile
  const handleAutoFillFromProfile = () => {
    if (!profile) return;
    setFormData(prev => ({
      ...prev,
      fullName: profile.name || "",
      mobile: profile.mobile || "",
      district: profile.district || "",
      mandal: profile.mandal || "",
      ward: profile.wardNo || "",
      email: profile.email || "",
      aadhaarNumber: profile.uid ? profile.uid.replace(/\D/g, '') : "",
      rationCardNo: profile.rationCard || ""
    }));
  };

  // Helper to register an uploaded file into Centralized Document Management
  const registerDocument = (
    docKey: string, 
    documentType: string, 
    file: File, 
    usedFor: string[], 
    stage: 'Form' | 'VerificationStage'
  ) => {
    const allowedMimes = new Set([
      'application/pdf',
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp'
    ]);
    const allowedExts = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
    const lowerName = file.name.toLowerCase();
    const hasValidExt = allowedExts.some(ext => lowerName.endsWith(ext));
    const hasValidMime = allowedMimes.has(file.type.toLowerCase());

    if (!hasValidMime && !hasValidExt) {
      const msg = `Unsupported file "${file.name}". Please upload only PDF, JPG, JPEG, PNG, or WEBP files.`;
      setVerificationError(msg);
      if (stage === 'Form') setFormValidationErrors([msg]);
      return;
    }

    if (file.size === 0) {
      const msg = `Selected file "${file.name}" is empty. Please choose a valid document.`;
      setVerificationError(msg);
      if (stage === 'Form') setFormValidationErrors([msg]);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      const msg = `File "${file.name}" exceeds the 5 MB maximum upload size.`;
      setVerificationError(msg);
      if (stage === 'Form') setFormValidationErrors([msg]);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setVerificationError(`Unable to read "${file.name}". Please try selecting the file again.`);
    };
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const secureRef = `DOC-${Math.floor(100000 + Math.random() * 900000)}`;

      setCentralizedDocs(prev => ({
        ...prev,
        [docKey]: {
          id: docKey,
          documentType,
          fileName: file.name,
          fileDataUrl: dataUrl,
          fileType: file.type,
          fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
          uploadStage: stage,
          uploadDate: new Date().toLocaleDateString('en-IN'),
          usedFor,
          verificationStatus: 'Pending',
          secureRef
        }
      }));

      // Reset verification state when a document changes
      setVerificationResult(null);
      setVerificationError(null);
      if (stage === 'Form') setFormValidationErrors([]);
    };
    reader.readAsDataURL(file);
  };

  // Helper to remove an uploaded document from Centralized Document Registry
  const removeDocument = (docKey: string) => {
    setCentralizedDocs(prev => {
      const copy = { ...prev };
      delete copy[docKey];
      return copy;
    });
    setVerificationResult(null);
    setVerificationError(null);
  };

  // Handle file input change
  const handleFileUploadInput = (
    docKey: string, 
    documentType: string, 
    usedFor: string[], 
    stage: 'Form' | 'VerificationStage', 
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let targetKey = docKey;
    if (stage === 'VerificationStage' && centralizedDocs[docKey] && !docKey.startsWith('replace_')) {
      targetKey = docKey;
    }
    registerDocument(targetKey, documentType, file, usedFor, stage);
    e.target.value = '';
  };

  // Validate form fields prior to proceeding to Stage 2
  const handleValidateFormAndProceed = () => {
    const errors: string[] = [];

    if (!formData.fullName.trim()) errors.push("Full Name is mandatory.");
    if (!formData.mobile.trim()) errors.push("Mobile Number is mandatory.");
    if (!formData.address.trim()) errors.push("Residential Address is mandatory.");
    if (!formData.dob.trim()) errors.push("Date of Birth is mandatory.");

    if (isPanService) {
      if (!formData.fatherName.trim()) errors.push("Father's Full Name is mandatory for PAN Card Form 93.");
      if (!formData.gender) errors.push("Gender selection is mandatory.");
      if (!formData.pincode.trim() || formData.pincode.length !== 6) errors.push("Valid 6-digit PIN Code is mandatory.");
      if (!formData.panDeclarationConsent) errors.push("You must accept the Form 93 applicant consent declaration.");
    }

    if (scheme.id.includes('integrated') && !formData.casteCategory.trim()) {
      errors.push("Caste / Community Category is mandatory for Caste / Integrated Certificate.");
    }
    if (scheme.id.includes('income') && !formData.totalIncome.trim()) {
      errors.push("Declared Annual Family Income is mandatory for Income Certificate.");
    }

    if (errors.length > 0) {
      setFormValidationErrors(errors);
      window.scrollTo({ top: 300, behavior: 'smooth' });
      return;
    }

    setFormValidationErrors([]);
    setActiveTab('verify');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // =========================================================================
  // REQUIREMENT PART 5: AI DOCUMENT VERIFICATION (MAIN FEATURE)
  // Calls real server-side OCR & Gemini API with field-by-field verification
  // =========================================================================
  const handleRunAiVerification = async () => {
    setIsVerifying(true);
    setVerificationError(null);

    const docEntries = Object.values(centralizedDocs) as CentralizedDocument[];

    if (docEntries.length === 0 && !scheme.id.includes('aadhaar-update')) {
      setVerificationError("Please upload the required supporting document(s) before running AI verification.");
      setIsVerifying(false);
      return;
    }

    try {
      const response = await fetch('/api/verify-documents', {
        method: 'POST',
        credentials: 'include',
        headers: getRequestHeaders(),
        body: JSON.stringify({
          serviceId: scheme.id,
          serviceName: scheme.nameEN,
          formData,
          documents: docEntries.map(d => ({
            id: d.id,
            documentType: d.documentType,
            name: d.fileName,
            fileData: d.fileDataUrl,
            usedFor: d.usedFor
          }))
        })
      });

      const rawText = await response.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: rawText || 'Unexpected response from document verification server.' };
      }

      if (!response.ok) {
        if (response.status === 401 && onRequireSignIn) {
          onRequireSignIn();
          return;
        }
        setVerificationError(data.error || "Failed to complete document verification.");
      } else {
        setVerificationResult(data);
        if (data.classificationSuccess === false || data.classificationStatus === 'MISMATCH' || data.classificationStatus === 'UNIDENTIFIED' || data.classificationStatus === 'UNCLEAR') {
          setVerificationError(data.classificationMessage || data.rejectionReason || "Incorrect Document Uploaded. Please upload the required document.");
        } else if (data.overallStatus === 'MISMATCH') {
          setVerificationError(data.recommendation || "Your entered details do not match the uploaded document. Please correct the highlighted fields.");
        }
      }
    } catch {
      setVerificationError("Connection to document verification service failed. Please retry.");
    } finally {
      setIsVerifying(false);
    }
  };

  // Submission for Free Service (with strict duplicate-submission lock)
  const handleFreeSubmission = async () => {
    if (!isLoggedIn) {
      if (onRequireSignIn) onRequireSignIn();
      return;
    }
    if (submitLockRef.current || isSubmitting || submittedApplication) {
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setSubmissionError(null);

    try {
      const formattedDocs: SupportingDocument[] = (Object.values(centralizedDocs) as CentralizedDocument[]).map(d => ({
        id: d.id,
        name: d.fileName,
        status: d.verificationStatus,
        uploadedFile: d.fileName,
        fileSize: d.fileSize,
        isMandatory: true
      }));

      const created = await onSubmit({
        schemeId: scheme.id,
        schemeName: scheme.nameEN,
        documents: formattedDocs,
        officialFee: 0,
        paysNow: false,
        paymentStatus: 'Not Required',
        formData,
        verificationResult: verificationResult || undefined,
        clientSubmissionKey: clientSubmissionKeyRef.current
      });

      if (created && created.submissionId) {
        setSubmittedApplication(created);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setSubmissionError('Application could not be confirmed by server. Please try again.');
      }
    } catch (err: any) {
      setSubmissionError(err?.message || 'Failed to submit application. Please retry.');
    } finally {
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  // Initiate Payment Gateway for Paid Service
  const handleInitiatePayment = async () => {
    if (!isLoggedIn) {
      if (onRequireSignIn) onRequireSignIn();
      return;
    }
    if (!verificationResult || verificationResult.overallStatus === 'MISMATCH' || verificationResult.canProceedToPayment === false) {
      setSubmissionError("Document verification is required and all mismatches must be resolved before payment can be unlocked.");
      return;
    }

    setSubmissionError(null);
    setIsProcessingPayment(true);
    try {
      const res = await fetch('/api/payments/create-order', {
        method: 'POST',
        credentials: 'include',
        headers: getRequestHeaders(),
        body: JSON.stringify({
          serviceId: scheme.id,
          amount: scheme.officialFee,
          applicantName: formData.fullName
        })
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 && onRequireSignIn) {
          onRequireSignIn();
          setIsProcessingPayment(false);
          return;
        }
        setSubmissionError(data.error || "Failed to initialize payment gateway order.");
        setIsProcessingPayment(false);
        return;
      }

      setActivePaymentOrderId(data.orderId);
      setIsProcessingPayment(false);
      setPaymentModalOpen(true);
    } catch {
      setSubmissionError("Unable to reach payment gateway. Please check your connection.");
      setIsProcessingPayment(false);
    }
  };

  // Complete Payment Verification & Submit Application
  const handleConfirmPayment = async () => {
    if (submitLockRef.current || isSubmitting || submittedApplication) {
      return;
    }
    if (!activePaymentOrderId) {
      setSubmissionError("Payment order expired. Please click Proceed to Official Payment again.");
      setPaymentModalOpen(false);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setIsProcessingPayment(true);
    setSubmissionError(null);

    try {
      const mockPaymentId = `APSV-TXN-${Math.floor(1000000 + Math.random() * 9000000)}`;

      const res = await fetch('/api/payments/verify-signature', {
        method: 'POST',
        credentials: 'include',
        headers: getRequestHeaders(),
        body: JSON.stringify({
          orderId: activePaymentOrderId,
          paymentId: mockPaymentId,
          signature: 'ap_treasury_valid_sig',
          paymentMode: selectedPaymentMode === 'UPI' ? `UPI (${upiId || 'citizen@upi'})` : selectedPaymentMode
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmissionError(data.error || "Payment verification failed. Please retry.");
        setIsProcessingPayment(false);
        setIsSubmitting(false);
        submitLockRef.current = false;
        setPaymentModalOpen(false);
        return;
      }

      if (data.receipt) {
        setGeneratedReceipt(data.receipt);
      }

      const formattedDocs: SupportingDocument[] = (Object.values(centralizedDocs) as CentralizedDocument[]).map(d => ({
        id: d.id,
        name: d.fileName,
        status: d.verificationStatus,
        uploadedFile: d.fileName,
        fileSize: d.fileSize,
        isMandatory: true
      }));

      const created = await onSubmit({
        schemeId: scheme.id,
        schemeName: scheme.nameEN,
        documents: formattedDocs,
        officialFee: scheme.officialFee,
        paysNow: true,
        paymentStatus: 'Paid',
        formData,
        verificationResult: verificationResult || undefined,
        clientSubmissionKey: clientSubmissionKeyRef.current,
        orderId: activePaymentOrderId,
        transactionId: data.receipt?.transactionId || mockPaymentId,
        receiptNumber: data.receipt?.receiptNumber
      });

      setPaymentModalOpen(false);

      if (created && created.submissionId) {
        setSubmittedApplication(created);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setSubmissionError('Payment completed, but application confirmation failed. Please check My Applications.');
      }
    } catch (err: any) {
      setSubmissionError(err?.message || 'Submission failed after payment. Please retry.');
      setPaymentModalOpen(false);
    } finally {
      setIsProcessingPayment(false);
      setIsSubmitting(false);
      submitLockRef.current = false;
    }
  };

  // Dedicated Application Submitted Successfully Screen
  if (submittedApplication) {
    return (
      <div className="max-w-2xl mx-auto my-8 animate-fade-in text-left pb-16" id="application-submitted-success-page">
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-700 via-emerald-800 to-teal-900 p-8 text-white text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-white/15 border-2 border-emerald-300/60 flex items-center justify-center mx-auto shadow-lg">
              <CheckCircle2 className="w-10 h-10 text-emerald-200" />
            </div>
            <span className="inline-block px-3 py-1 rounded-full bg-emerald-950/50 border border-emerald-400/40 text-[10px] font-mono uppercase tracking-widest text-emerald-200 font-bold">
              Official Digital Acknowledgement
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Application Submitted Successfully
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 max-w-md mx-auto leading-relaxed">
              Your application has been recorded in the Digital Sachivalayam portal and queued for official officer verification.
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Highlighted Reference Number */}
            <div className="p-5 bg-blue-50 border-2 border-blue-200 rounded-2xl text-center space-y-1">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-700 block">
                Unique Application ID / Reference Number
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono text-blue-950 tracking-wide" id="submitted-application-id">
                {submittedApplication.submissionId}
              </div>
              <span className="text-[11px] text-slate-500 block">
                Use this Reference Number anytime in Application Tracking to inspect live status updates.
              </span>
            </div>

            {/* Preserved Summary Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono uppercase text-slate-400 font-bold block">Service Name</span>
                <strong className="text-slate-900">{submittedApplication.schemeName}</strong>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono uppercase text-slate-400 font-bold block">Applicant Name</span>
                <strong className="text-slate-900">{submittedApplication.applicantName}</strong>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono uppercase text-slate-400 font-bold block">Submission Date</span>
                <strong className="text-slate-900 font-mono">{submittedApplication.dateApplied}</strong>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono uppercase text-slate-400 font-bold block">Current Status</span>
                <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-black uppercase text-[10px]">
                  {submittedApplication.status}
                </span>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 sm:col-span-2 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase text-slate-400 font-bold block">Official Fee & Payment Status</span>
                  <strong className="text-slate-900 font-mono">
                    {submittedApplication.officialFee === 0 ? 'FREE – ₹0.00' : `₹${submittedApplication.officialFee.toFixed(2)}`} ({submittedApplication.paymentStatus})
                  </strong>
                </div>
                {generatedReceipt && (
                  <button
                    type="button"
                    onClick={() => setShowReceiptModal(true)}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-blue-800 font-bold rounded-lg border border-blue-200 text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>View Receipt</span>
                  </button>
                )}
              </div>
            </div>

            {/* Required Prominent Success Button */}
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  if (onSuccessNavigateToTracking) {
                    onSuccessNavigateToTracking(submittedApplication.submissionId);
                  } else {
                    onBack();
                  }
                }}
                className="flex-1 py-3.5 px-6 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm rounded-xl shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider"
                id="application-success-btn"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>Success</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {showReceiptModal && generatedReceipt && (
          <PaymentReceiptModal
            receipt={generatedReceipt}
            onClose={() => setShowReceiptModal(false)}
            lang={lang}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in text-left pb-16" id="scheme-detail-container">
      
      {/* Top Back & Header Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-blue-700 hover:text-blue-900 bg-white border border-slate-200 px-4 py-2 rounded-xl shadow-xs transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          {lang === 'EN' ? "Back to All Services" : "అన్ని సేవలకు తిరిగి వెళ్లండి"}
        </button>

        <div className="flex items-center gap-2">
          {isFreeService ? (
            <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-black uppercase tracking-wide">
              100% Free Service (₹0)
            </span>
          ) : (
            <span className="px-3 py-1 bg-blue-100 text-blue-900 rounded-full text-xs font-black uppercase tracking-wide">
              Official Fee: ₹{scheme.officialFee.toFixed(2)}
            </span>
          )}
        </div>
      </div>

      {/* Service Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="flex items-center gap-2 text-xs text-blue-200 font-bold uppercase tracking-wider mb-2">
            <Building2 className="w-4 h-4 text-amber-400" />
            <span>SLA: {scheme.slaDays} Working Days</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {lang === 'EN' ? scheme.nameEN : scheme.nameTE}
          </h1>
          <p className="text-xs sm:text-sm text-blue-100/90 mt-2 leading-relaxed">
            {lang === 'EN' ? scheme.descEN : scheme.descTE}
          </p>
        </div>

        {/* Tab Navigation Pill Bar */}
        <div className="flex flex-wrap gap-2 mt-6 pt-6 border-t border-white/10 text-xs font-bold">
          <button
            type="button"
            onClick={() => navigateDetailTab('eligibility')}
            className={`px-4 py-2 rounded-xl transition cursor-pointer ${activeTab === 'eligibility' ? 'bg-white text-blue-900 shadow-sm font-extrabold' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            1. Service Details & Eligibility
          </button>
          <button
            type="button"
            onClick={() => navigateDetailTab('form')}
            className={`px-4 py-2 rounded-xl transition cursor-pointer ${activeTab === 'form' ? 'bg-white text-blue-900 shadow-sm font-extrabold' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            2. Fill Application Form
          </button>
          <button
            type="button"
            onClick={() => navigateDetailTab('verify')}
            className={`px-4 py-2 rounded-xl transition cursor-pointer ${activeTab === 'verify' ? 'bg-white text-blue-900 shadow-sm font-extrabold' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            3. Upload & AI Document Verification
          </button>
          <button
            type="button"
            onClick={() => navigateDetailTab('review')}
            className={`px-4 py-2 rounded-xl transition cursor-pointer ${activeTab === 'review' ? 'bg-white text-blue-900 shadow-sm font-extrabold' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            4. Review & Submit
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: ELIGIBILITY & INFO                                          */}
      {/* =================================================================== */}
      {activeTab === 'eligibility' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Meaning & Who is Eligible */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2 border-b border-slate-150 pb-2">
                <Info className="w-5 h-5 text-blue-700" />
                Meaning & Purpose of Service
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                {lang === 'EN' ? scheme.meaningEN : scheme.meaningTE}
              </p>

              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 font-mono pt-2">
                Eligible Citizens
              </h4>
              <ul className="space-y-2 text-xs text-slate-700">
                {(lang === 'EN' ? scheme.eligibilityEN : scheme.eligibilityTE).map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Official Statutory Documents Required */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2 border-b border-slate-150 pb-2">
                <FileCheck className="w-5 h-5 text-blue-700" />
                Required Supporting Documents
              </h3>
              <ul className="space-y-2.5 text-xs text-slate-700">
                {(lang === 'EN' ? scheme.documentsRequiredEN : scheme.documentsRequiredTE).map((doc, idx) => (
                  <li key={idx} className="p-2.5 bg-slate-50 border border-slate-150 rounded-xl flex items-center justify-between">
                    <span className="font-medium text-slate-900">{doc.name}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                      doc.isMandatory ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-600'
                    }`}>
                      {doc.isMandatory ? 'Mandatory' : 'Optional'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => navigateDetailTab('form')}
              className="py-3 px-6 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer uppercase tracking-wider"
            >
              <span>{isLoggedIn ? 'Proceed to Application Form' : 'Sign In & Apply Now'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: FILL APPLICATION FORM (NO DEFAULT SAMPLE VALUES)             */}
      {/* All inputs initially empty with clear placeholders.                 */}
      {/* =================================================================== */}
      {activeTab === 'form' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-150 pb-4">
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-700" />
                <span>
                  {isPanService ? "PAN Card Application – Form 93" : `${scheme.nameEN} – Citizen Application Form`}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Enter your details accurately. Your entered details will be verified against your supporting documents.
              </p>
            </div>

            {profile && (
              <button
                type="button"
                onClick={handleAutoFillFromProfile}
                className="px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 self-start sm:self-center"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                <span>Auto-fill from My Saved Citizen Profile</span>
              </button>
            )}
          </div>

          {/* Validation errors box */}
          {formValidationErrors.length > 0 && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl space-y-1 text-xs text-red-800">
              <span className="font-extrabold flex items-center gap-1.5 text-red-700">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                Please complete the following required fields:
              </span>
              <ul className="list-disc pl-5 space-y-0.5">
                {formValidationErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* =============================================================== */}
          {/* REQUIREMENT PART 3: PAN CARD FORM 93 APPLICATION FORM          */}
          {/* =============================================================== */}
          {isPanService ? (
            <div className="space-y-6 text-xs" id="pan-form-93-section">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs">
                <strong>Government Form 93 Requirements (Effective 1 April 2026):</strong> For Indian individual applicants, Proof of Identity, Proof of Address, and Proof of Date of Birth must be satisfied. Note: Aadhaar Card establishes Identity & Address, but cannot be treated as Proof of Date of Birth.
              </div>

              {/* Primary Personal Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Applicant's Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Enter your full name"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Father's Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.fatherName}
                    onChange={e => setFormData({ ...formData, fatherName: e.target.value })}
                    placeholder="Enter father's full name"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Date of Birth <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.dob}
                    onChange={e => setFormData({ ...formData, dob: e.target.value })}
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Gender <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.gender}
                    onChange={e => setFormData({ ...formData, gender: e.target.value })}
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  >
                    <option value="">Select Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Transgender">Transgender</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={formData.mobile}
                    onChange={e => setFormData({ ...formData, mobile: e.target.value.replace(/\D/g, '') })}
                    placeholder="Enter 10-digit mobile number"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Email Address</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    placeholder="Enter email address"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Aadhaar Number (12 Digits)</label>
                  <input
                    type="text"
                    maxLength={12}
                    value={formData.aadhaarNumber}
                    onChange={e => setFormData({ ...formData, aadhaarNumber: e.target.value.replace(/\D/g, '') })}
                    placeholder="Enter 12-digit Aadhaar number"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">State <span className="text-red-500">*</span></label>
                  <select
                    value={formData.state}
                    onChange={e => setFormData({ ...formData, state: e.target.value })}
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold"
                  >
                    <option value="">Select State</option>
                    {ALL_INDIAN_STATES.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">District <span className="text-red-500">*</span></label>
                  <select
                    value={formData.district}
                    onChange={e => setFormData({ ...formData, district: e.target.value })}
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold"
                  >
                    <option value="">Select District</option>
                    {AP_DISTRICTS.map(d => (
                      <option key={d.district} value={d.district}>{d.district}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">PIN Code <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    maxLength={6}
                    value={formData.pincode}
                    onChange={e => setFormData({ ...formData, pincode: e.target.value.replace(/\D/g, '') })}
                    placeholder="Enter 6-digit PIN code"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-mono font-bold"
                  />
                </div>
              </div>

              {/* Complete Address */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Residential Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={e => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Enter your complete residential address (Door No, Street, Landmark)"
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>

              {/* Form 93 Supporting Documents Selection & Initial Upload */}
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-250 space-y-4">
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider font-mono">
                  Official Form 93 Supporting Document Choices
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* A. Proof of Identity */}
                  <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-800 block text-xs">
                      A. Proof of Identity <span className="text-red-500">*</span>
                    </span>
                    <select
                      value={formData.panProofOfIdentity}
                      onChange={e => setFormData({ ...formData, panProofOfIdentity: e.target.value })}
                      className="w-full border rounded-lg p-2 text-xs bg-slate-50"
                    >
                      <option value="Aadhaar Card">Aadhaar Card</option>
                      <option value="Passport">Passport</option>
                      <option value="Driving Licence">Driving Licence</option>
                      <option value="Voter ID">Voter ID</option>
                      <option value="Other Officially Accepted Document">Other Officially Accepted Document</option>
                    </select>

                    <label className="block pt-1 cursor-pointer">
                      <span className="text-[11px] text-blue-700 font-bold block mb-1">Upload Identity Document:</span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={e => handleFileUploadInput('poi_doc', formData.panProofOfIdentity, ['Proof of Identity'], 'Form', e)}
                        className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                      />
                    </label>
                    {centralizedDocs['poi_doc'] && (
                      <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        Uploaded: {centralizedDocs['poi_doc'].fileName}
                      </span>
                    )}
                  </div>

                  {/* B. Proof of Address */}
                  <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-800 block text-xs">
                      B. Proof of Address <span className="text-red-500">*</span>
                    </span>
                    <select
                      value={formData.panProofOfAddress}
                      onChange={e => setFormData({ ...formData, panProofOfAddress: e.target.value })}
                      className="w-full border rounded-lg p-2 text-xs bg-slate-50"
                    >
                      <option value="Aadhaar Card">Aadhaar Card</option>
                      <option value="Passport">Passport</option>
                      <option value="Driving Licence">Driving Licence</option>
                      <option value="Voter ID">Voter ID</option>
                      <option value="Electricity Bill">Electricity Bill</option>
                      <option value="Other Officially Accepted Document">Other Officially Accepted Document</option>
                    </select>

                    <label className="block pt-1 cursor-pointer">
                      <span className="text-[11px] text-blue-700 font-bold block mb-1">Upload Address Document:</span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={e => handleFileUploadInput('poa_doc', formData.panProofOfAddress, ['Proof of Address'], 'Form', e)}
                        className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                      />
                    </label>
                    {centralizedDocs['poa_doc'] && (
                      <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        Uploaded: {centralizedDocs['poa_doc'].fileName}
                      </span>
                    )}
                  </div>

                  {/* C. Proof of Date of Birth */}
                  <div className="p-4 bg-white rounded-xl border border-slate-200 space-y-2">
                    <span className="font-bold text-slate-800 block text-xs">
                      C. Proof of Date of Birth <span className="text-red-500">*</span>
                    </span>
                    <select
                      value={formData.panProofOfDob}
                      onChange={e => setFormData({ ...formData, panProofOfDob: e.target.value })}
                      className="w-full border rounded-lg p-2 text-xs bg-slate-50"
                    >
                      <option value="10th Class / Matriculation Certificate or Marksheet">10th Class / Matriculation Certificate or Marksheet</option>
                      <option value="Birth Certificate">Birth Certificate</option>
                      <option value="Passport">Passport</option>
                      <option value="Driving Licence">Driving Licence</option>
                      <option value="Other Officially Accepted Document">Other Officially Accepted Document</option>
                    </select>

                    <label className="block pt-1 cursor-pointer">
                      <span className="text-[11px] text-blue-700 font-bold block mb-1">Upload DOB Document:</span>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={e => handleFileUploadInput('dob_doc', formData.panProofOfDob, ['Proof of Date of Birth'], 'Form', e)}
                        className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                      />
                    </label>
                    {centralizedDocs['dob_doc'] && (
                      <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        Uploaded: {centralizedDocs['dob_doc'].fileName}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Declaration and Consent */}
              <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-2xl flex items-start gap-3">
                <input
                  type="checkbox"
                  id="panDeclarationConsent"
                  checked={formData.panDeclarationConsent}
                  onChange={e => setFormData({ ...formData, panDeclarationConsent: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded mt-0.5"
                />
                <label htmlFor="panDeclarationConsent" className="text-xs text-slate-700 leading-relaxed cursor-pointer font-medium">
                  <strong>Form 93 Declaration & Consent:</strong> I, the applicant, hereby declare that the information given above is true and correct to the best of my knowledge. I authorize the Grama/Ward Sachivalayam to verify the submitted documents with the respective authorities for issuing my PAN card.
                </label>
              </div>
            </div>
          ) : (
            /* STANDARD GENERAL / CITIZEN SERVICES APPLICATION FORM */
            <div className="space-y-6 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Full Name (as per Aadhaar) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Enter your full name"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Father / Husband Name
                  </label>
                  <input
                    type="text"
                    value={formData.fatherName}
                    onChange={e => setFormData({ ...formData, fatherName: e.target.value })}
                    placeholder="Enter father's full name"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Aadhaar Number (12 Digits)
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    value={formData.aadhaarNumber}
                    onChange={e => setFormData({ ...formData, aadhaarNumber: e.target.value.replace(/\D/g, '') })}
                    placeholder="Enter 12-digit Aadhaar number"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Date of Birth <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.dob}
                    onChange={e => setFormData({ ...formData, dob: e.target.value })}
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Gender <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.gender}
                    onChange={e => setFormData({ ...formData, gender: e.target.value })}
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  >
                    <option value="">Select Gender</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Transgender">Transgender</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={formData.mobile}
                    onChange={e => setFormData({ ...formData, mobile: e.target.value.replace(/\D/g, '') })}
                    placeholder="Enter 10-digit mobile number"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    District <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.district}
                    onChange={e => setFormData({ ...formData, district: e.target.value, mandal: "" })}
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold"
                  >
                    <option value="">Select District</option>
                    {AP_DISTRICTS.map(d => (
                      <option key={d.district} value={d.district}>{d.district}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Mandal
                  </label>
                  <select
                    value={formData.mandal}
                    onChange={e => setFormData({ ...formData, mandal: e.target.value })}
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold"
                    disabled={!formData.district}
                  >
                    <option value="">Select Mandal</option>
                    {mandalsList.map(m => (
                      <option key={m.name} value={m.name}>{m.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    Ward / Village
                  </label>
                  <input
                    type="text"
                    value={formData.ward}
                    onChange={e => setFormData({ ...formData, ward: e.target.value })}
                    placeholder="Enter ward or village name"
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold"
                  />
                </div>
              </div>

              {/* Complete Address */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">
                  Permanent Residential Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={e => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Enter your complete residential address (Door No, Street, Landmark)"
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3 py-2 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>

              {/* Service-Specific Particulars (Empty by default, rendered per service type) */}
              {(scheme.id.includes('integrated') || scheme.id.includes('caste')) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-blue-50/50 rounded-2xl border border-blue-200">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      Caste / Community Category <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.casteCategory}
                      onChange={e => setFormData({ ...formData, casteCategory: e.target.value })}
                      className="w-full border border-slate-250 rounded-xl bg-white px-3 py-2 text-slate-800 font-semibold"
                    >
                      <option value="">Select Category (SC / ST / BC / OC)</option>
                      <option value="OC">OC (General)</option>
                      <option value="BC-A">BC-A</option>
                      <option value="BC-B">BC-B</option>
                      <option value="BC-C">BC-C</option>
                      <option value="BC-D">BC-D</option>
                      <option value="BC-E">BC-E</option>
                      <option value="SC">SC</option>
                      <option value="ST">ST</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">Sub-Caste Name</label>
                    <input
                      type="text"
                      value={formData.subCaste}
                      onChange={e => setFormData({ ...formData, subCaste: e.target.value })}
                      placeholder="Enter sub-caste name as per certificate"
                      className="w-full border border-slate-250 rounded-xl bg-white px-3 py-2 text-slate-800 font-semibold"
                    />
                  </div>
                </div>
              )}

              {(scheme.id.includes('income') || scheme.id.includes('rice-card') || scheme.id.includes('pension') || scheme.id.includes('annadata') || scheme.id.includes('thalliki')) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-blue-50/50 rounded-2xl border border-blue-200">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      Declared Annual Family Income (₹) {scheme.id.includes('income') && <span className="text-red-500">*</span>}
                    </label>
                    <input
                      type="text"
                      value={formData.totalIncome}
                      onChange={e => setFormData({ ...formData, totalIncome: e.target.value.replace(/[^\d]/g, '') })}
                      placeholder="Enter annual income (e.g. 120000)"
                      className="w-full border border-slate-250 rounded-xl bg-white px-3 py-2 text-slate-800 font-mono font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">Ration / Rice Card / Certificate Number</label>
                    <input
                      type="text"
                      value={formData.rationCardNo}
                      onChange={e => setFormData({ ...formData, rationCardNo: e.target.value })}
                      placeholder="Enter Ration Card or Reference Number (if applicable)"
                      className="w-full border border-slate-250 rounded-xl bg-white px-3 py-2 text-slate-800 font-mono font-semibold"
                    />
                  </div>
                </div>
              )}

              {(scheme.id.includes('birth') || scheme.id.includes('death')) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-blue-50/50 rounded-2xl border border-blue-200">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">Mother's Full Name</label>
                    <input
                      type="text"
                      value={formData.motherName}
                      onChange={e => setFormData({ ...formData, motherName: e.target.value })}
                      placeholder="Enter mother's full name"
                      className="w-full border border-slate-250 rounded-xl bg-white px-3 py-2 text-slate-800 font-semibold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">Hospital / Registration Reference Number</label>
                    <input
                      type="text"
                      value={formData.rationCardNo}
                      onChange={e => setFormData({ ...formData, rationCardNo: e.target.value })}
                      placeholder="Enter Certificate / Hospital Reg No. (if available)"
                      className="w-full border border-slate-250 rounded-xl bg-white px-3 py-2 text-slate-800 font-mono font-semibold"
                    />
                  </div>
                </div>
              )}

              {/* Initial Document Upload Option in Form */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <span className="font-bold text-slate-800 block text-xs">
                  Upload Aadhaar / Primary ID Document (Optional in this step; can also be uploaded in next stage):
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={e => handleFileUploadInput('aadhaar_card', 'Aadhaar Card', ['Proof of Identity', 'Proof of Address'], 'Form', e)}
                  className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {centralizedDocs['aadhaar_card'] && (
                  <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    Securely uploaded: {centralizedDocs['aadhaar_card'].fileName} (Reference: {centralizedDocs['aadhaar_card'].secureRef})
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-150">
            <button
              onClick={handleValidateFormAndProceed}
              className="py-3 px-6 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer uppercase tracking-wider"
            >
              <span>Proceed to Upload & AI Document Verification</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: UPLOAD & AI DOCUMENT VERIFICATION                            */}
      {/* Intelligent Document Management & Field-by-Field AI Verification   */}
      {/* =================================================================== */}
      {activeTab === 'verify' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="border-b border-slate-150 pb-4">
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              <span>Intelligent Document Upload & AI Verification</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Documents uploaded previously are securely reused without duplicate requests. Our AI system verifies your entered details field-by-field against the documents.
            </p>
          </div>

          {/* Centralized Document Status List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider font-mono">
                Centralized Document Registry
              </h4>
              <span className="text-[11px] text-slate-500 font-medium">
                {Object.keys(centralizedDocs).length} Document(s) Registered
              </span>
            </div>

            {/* List of already uploaded documents (REUSED - NO DUPLICATE REQUESTS) */}
            {(Object.values(centralizedDocs) as CentralizedDocument[]).length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(Object.values(centralizedDocs) as CentralizedDocument[]).map((doc) => (
                  <div key={doc.id} className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-2xl flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="font-extrabold text-xs text-emerald-950">{doc.documentType}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 truncate max-w-[200px]" title={doc.fileName}>
                        File: {doc.fileName} ({doc.fileSize})
                      </p>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {doc.usedFor.map((u, idx) => (
                          <span key={idx} className="px-2 py-0.5 rounded-full bg-emerald-200/60 text-emerald-900 text-[10px] font-bold">
                            {u}
                          </span>
                        ))}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono block">
                        Ref: {doc.secureRef} • Uploaded in {doc.uploadStage}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 pt-1">
                      <label className="text-[11px] text-blue-700 font-bold hover:underline cursor-pointer">
                        <span>Replace</span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={e => handleFileUploadInput(doc.id, doc.documentType, doc.usedFor, 'VerificationStage', e)}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => removeDocument(doc.id)}
                        className="text-[11px] text-red-600 font-bold hover:underline cursor-pointer flex items-center gap-0.5"
                        title="Remove uploaded document"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Document Upload with Required Type Selection */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h5 className="text-xs font-black text-slate-800 uppercase tracking-wider font-mono">
                    Select Document Type & Upload Supporting File
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Select the required document type first. Uploaded files are strictly verified against official visual and text characteristics.
                  </p>
                </div>
              </div>

              {/* Document Type Selector (User selects required document first) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    1. Select Document Type:
                  </label>
                  <select
                    value={selectedUploadDocType}
                    onChange={e => setSelectedUploadDocType(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl p-2.5 text-xs bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="PAN Card">PAN Card</option>
                    <option value="10th Class Marks Memo / Marksheet">10th Class Marks Memo / Marksheet</option>
                    <option value="Caste / Community Certificate">Caste / Community Certificate</option>
                    <option value="Income Certificate">Income Certificate</option>
                    <option value="Voter ID Card">Voter ID Card</option>
                    <option value="Indian Passport">Indian Passport</option>
                    <option value="Driving Licence">Driving Licence</option>
                    <option value="Birth Certificate">Birth Certificate</option>
                    <option value="Other Officially Accepted Document">Other Officially Accepted Document</option>
                  </select>
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    2. Choose File for "{selectedUploadDocType}":
                  </label>
                  <label className="border-2 border-dashed border-blue-300 hover:border-blue-500 bg-white rounded-xl p-3 flex items-center justify-between gap-3 cursor-pointer transition">
                    <div className="flex items-center gap-2">
                      <Upload className="w-5 h-5 text-blue-700 shrink-0" />
                      <div>
                        <span className="text-xs font-bold text-blue-950 block">
                          Upload {selectedUploadDocType}
                        </span>
                        <span className="text-[10px] text-slate-400">PDF, JPG, JPEG, PNG, or WEBP (Max 5MB)</span>
                      </div>
                    </div>
                    <span className="px-3 py-1 bg-blue-50 text-blue-800 rounded-lg text-xs font-bold border border-blue-200">
                      Browse File
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                      onChange={e => {
                        const key = selectedUploadDocType.toLowerCase().replace(/[^a-z0-9]/g, '_');
                        handleFileUploadInput(key, selectedUploadDocType, [selectedUploadDocType], 'VerificationStage', e);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Trigger Button */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 bg-gradient-to-r from-blue-900 to-indigo-950 text-white rounded-2xl shadow-sm">
              <div className="space-y-1">
                <h4 className="text-sm font-extrabold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Automatic OCR Document Verification
                </h4>
                <p className="text-xs text-blue-200 font-medium">
                  Extracts printed text via OCR and compares Name, Father/Mother Name, DOB, Aadhaar, Address, Caste, Income, and Certificate No.
                </p>
              </div>

              <button
                type="button"
                onClick={handleRunAiVerification}
                disabled={isVerifying}
                className="py-3 px-6 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer uppercase tracking-wider shrink-0 disabled:opacity-50"
                id="run-ai-verification-btn"
              >
                {isVerifying ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Running OCR Verification...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{verificationResult ? "Reverify Documents" : "Verify Uploaded Documents"}</span>
                  </>
                )}
              </button>
            </div>

            {/* Error Message */}
            {verificationError && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-bold flex items-center gap-2" id="verification-error-banner">
                <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                <span>{verificationError}</span>
              </div>
            )}

            {/* ============================================================= */}
            {/* AUTOMATIC OCR VERIFICATION RESULTS & COMPARISON REPORT        */}
            {/* ============================================================= */}
            {verificationResult && (() => {
              const outcome =
                verificationResult.verificationOutcome ||
                (verificationResult.overallStatus === 'MATCH'
                  ? 'VERIFIED'
                  : verificationResult.overallStatus === 'MISMATCH'
                    ? 'MISMATCH'
                    : 'MANUAL_REVIEW');
              const isVerified = outcome === 'VERIFIED' && verificationResult.classificationSuccess !== false;
              const isMismatch = outcome === 'MISMATCH' || verificationResult.classificationSuccess === false && verificationResult.classificationStatus !== 'UNCLEAR';
              const isManualReview = !isVerified && !isMismatch;
              const isBlockedFromProceeding = isMismatch || verificationResult.classificationStatus === 'UNCLEAR' || verificationResult.canProceedToPayment === false;

              return (
                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs animate-fade-in space-y-4 p-5 bg-white" id="verification-comparison-report">

                  {/* Top 3-Tier Result Banner: VERIFIED (Green) / MISMATCH (Red) / MANUAL REVIEW (Yellow) */}
                  <div
                    className={`p-4 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isVerified
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                        : isMismatch
                          ? 'bg-red-50 border-red-400 text-red-950'
                          : 'bg-amber-50 border-amber-400 text-amber-950'
                    }`}
                    id="verification-outcome-banner"
                  >
                    <div className="flex items-start gap-3">
                      {isVerified ? (
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                      ) : isMismatch ? (
                        <ShieldAlert className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-3 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${
                              isVerified
                                ? 'bg-emerald-600 text-white'
                                : isMismatch
                                  ? 'bg-red-600 text-white'
                                  : 'bg-amber-500 text-white'
                            }`}
                          >
                            {isVerified ? 'VERIFIED' : isMismatch ? 'MISMATCH' : 'MANUAL REVIEW'}
                          </span>
                          <span className="text-xs font-bold opacity-80">
                            {verificationResult.documentTypeDetected}
                          </span>
                        </div>
                        <p className="text-xs font-bold leading-relaxed">
                          {verificationResult.recommendation}
                        </p>
                      </div>
                    </div>

                    {typeof verificationResult.ocrConfidence === 'number' && (
                      <div className="text-left sm:text-right shrink-0">
                        <span className="text-[10px] font-mono uppercase opacity-70 block">OCR Confidence</span>
                        <strong className="text-sm font-black font-mono">{verificationResult.ocrConfidence}%</strong>
                      </div>
                    )}
                  </div>

                  {/* Specific Error Messages List when Mismatch / Missing / Unclear */}
                  {verificationResult.errorMessages && verificationResult.errorMessages.length > 0 && (
                    <div className={`p-3.5 rounded-xl border text-xs space-y-1 ${isMismatch ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                      <span className="font-black uppercase text-[10px] font-mono block">
                        Detected Verification Issues:
                      </span>
                      <ul className="list-disc pl-5 space-y-0.5 font-bold">
                        {verificationResult.errorMessages.map((msg, idx) => (
                          <li key={idx}>{msg}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Document Classification Breakdown (when wrong/unclear document uploaded) */}
                  {verificationResult.classificationSuccess === false && verificationResult.classificationChecks && verificationResult.classificationChecks.length > 0 && (
                    <div className="border border-red-200 rounded-xl overflow-hidden bg-white text-xs">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-red-100/60 font-mono uppercase text-[10px] text-red-900 border-b border-red-200">
                          <tr>
                            <th className="p-3">Selected Document</th>
                            <th className="p-3">Detected Document</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-red-100">
                          {verificationResult.classificationChecks.map((chk, i) => (
                            <tr key={i} className="hover:bg-red-50/40">
                              <td className="p-3">
                                <span className="font-extrabold text-slate-900 block">{chk.expectedType}</span>
                                <span className="text-[10px] font-mono text-slate-400">{chk.documentName}</span>
                              </td>
                              <td className="p-3 font-mono font-bold text-red-900 text-xs">
                                {chk.detectedType}
                              </td>
                              <td className="p-3">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-100 text-red-800 border border-red-300">
                                  {chk.status}
                                </span>
                              </td>
                              <td className="p-3 text-red-800 font-medium leading-relaxed">
                                {chk.message}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Comparison Report Table: Field | Application Details | Uploaded Document | Status */}
                  {verificationResult.fields && verificationResult.fields.length > 0 && (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="bg-slate-100 p-3 font-bold text-xs text-slate-800 uppercase tracking-wider font-mono flex items-center justify-between">
                        <span>Comparison Report</span>
                        <span className="text-slate-500 text-[11px] font-normal">
                          Document: <strong>{verificationResult.documentTypeDetected}</strong>
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-50 text-slate-600 uppercase font-mono text-[10px] border-b border-slate-200">
                            <tr>
                              <th className="p-3">Field</th>
                              <th className="p-3">Application Details</th>
                              <th className="p-3">Uploaded Document</th>
                              <th className="p-3 text-center">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {verificationResult.fields.map((field, idx) => {
                              const isMatch = field.matchStatus === 'MATCH';
                              const isFieldMismatch = field.matchStatus === 'MISMATCH';

                              return (
                                <tr
                                  key={idx}
                                  className={
                                    isMatch
                                      ? 'bg-emerald-50/40'
                                      : isFieldMismatch
                                        ? 'bg-red-50/60'
                                        : 'bg-amber-50/50'
                                  }
                                >
                                  <td className="p-3 align-top">
                                    <span className="font-extrabold text-slate-900 block">
                                      {field.fieldLabelEn}
                                    </span>
                                    {field.remarks && (
                                      <span className={`text-[11px] block mt-0.5 ${isFieldMismatch ? 'text-red-700 font-semibold' : 'text-slate-500'}`}>
                                        {field.remarks}
                                      </span>
                                    )}
                                  </td>

                                  <td className="p-3 align-top font-bold text-slate-900">
                                    {field.applicationValue || '—'}
                                  </td>

                                  <td className="p-3 align-top font-mono font-bold text-slate-800">
                                    {field.documentValue || '—'}
                                  </td>

                                  <td className="p-3 align-top text-center">
                                    <span
                                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                        isMatch
                                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                          : isFieldMismatch
                                            ? 'bg-red-100 text-red-800 border border-red-300'
                                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                                      }`}
                                    >
                                      {isMatch ? 'Match' : isFieldMismatch ? 'Mismatch' : 'Manual Review'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Re-Upload / Correction UI when Mismatch, Unclear, or Manual Review */}
                  {(isMismatch || isManualReview) && (
                    <div className={`p-4 rounded-2xl border space-y-3 text-xs ${isMismatch ? 'bg-red-50/80 border-red-300' : 'bg-amber-50 border-amber-300'}`}>
                      <div className="flex items-center gap-2 font-extrabold text-slate-900">
                        <AlertTriangle className={`w-4 h-4 shrink-0 ${isMismatch ? 'text-red-600' : 'text-amber-600'}`} />
                        <span>
                          {isMismatch
                            ? 'Verification Failed: Important details do not match or document is invalid. Please upload the correct document or fix your entered form details.'
                            : 'Manual Review Flagged: Missing or partially matching information detected. You may upload a clearer/complete document or proceed with officer review.'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <label className="px-4 py-2 bg-white hover:bg-slate-50 text-blue-900 border border-blue-300 font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-xs">
                          <Upload className="w-3.5 h-3.5 text-blue-700" />
                          <span>Upload Document Again</span>
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                            onChange={e => {
                              const firstDoc = (Object.values(centralizedDocs) as CentralizedDocument[])[0];
                              const targetKey = firstDoc?.id || selectedUploadDocType.toLowerCase().replace(/[^a-z0-9]/g, '_');
                              const targetType = firstDoc?.documentType || selectedUploadDocType;
                              handleFileUploadInput(targetKey, targetType, [targetType], 'VerificationStage', e);
                            }}
                            className="hidden"
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => setActiveTab('form')}
                          className="px-4 py-2 bg-blue-800 hover:bg-blue-900 text-white font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit Details in Form</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleRunAiVerification}
                          disabled={isVerifying}
                          className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
                          <span>{isVerifying ? 'Verifying...' : 'Reverify Documents'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Official Review Notice (Never auto-approve based solely on OCR) */}
                  <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-[11px] text-blue-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                    <span>
                      <strong>Officer Verification Policy:</strong> OCR verification validates document details before submission. All submitted applications enter <strong>Submitted</strong> status and require Grama/Ward Sachivalayam Officer review before approval.
                    </span>
                  </div>

                  {/* Proceed button */}
                  <div className="flex justify-between items-center pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('form')}
                      className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                    >
                      Back to Form
                    </button>

                    {!isBlockedFromProceeding && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('review')}
                        className="py-3 px-6 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer uppercase tracking-wider"
                        id="proceed-to-review-btn"
                      >
                        <span>Proceed to Review & Submit</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                </div>
              );
            })()}

          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: REVIEW & SUBMIT (NO SAMPLE / DEFAULT VALUES)                 */}
      {/* Shows actual citizen entered data and documents only.               */}
      {/* =================================================================== */}
      {activeTab === 'review' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="border-b border-slate-150 pb-4">
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>Review and Submit Application</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Verify your entered particulars, uploaded documents, and verification summary before final submission.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            {/* Applicant Details */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider font-mono">
                  Entered Application Particulars
                </h4>
                <button
                  onClick={() => setActiveTab('form')}
                  className="text-[11px] text-blue-700 font-bold hover:underline flex items-center gap-1"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              </div>

              <div className="space-y-2 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500">Service Name:</span>
                  <strong className="text-slate-900">{scheme.nameEN}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Full Name:</span>
                  <strong className="text-slate-900">{formData.fullName || '—'}</strong>
                </div>
                {formData.fatherName && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Father's Name:</span>
                    <strong className="text-slate-900">{formData.fatherName}</strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Date of Birth:</span>
                  <strong className="text-slate-900 font-mono">{formData.dob || '—'}</strong>
                </div>
                {formData.gender && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Gender:</span>
                    <strong className="text-slate-900">{formData.gender}</strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Mobile:</span>
                  <strong className="text-slate-900 font-mono">+91 {formData.mobile || '—'}</strong>
                </div>
                {formData.aadhaarNumber && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Aadhaar (Masked):</span>
                    <strong className="text-slate-900 font-mono">XXXX-XXXX-{formData.aadhaarNumber.slice(-4)}</strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Residential Address:</span>
                  <strong className="text-slate-900 text-right max-w-[200px] truncate">{formData.address || '—'}</strong>
                </div>
                {formData.district && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">District:</span>
                    <strong className="text-slate-900">{formData.district}</strong>
                  </div>
                )}
              </div>
            </div>

            {/* Uploaded Documents & Verification Summary */}
            <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
              <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider font-mono border-b border-slate-200 pb-2">
                Uploaded Documents ({Object.keys(centralizedDocs).length})
              </h4>

              <div className="space-y-2">
                {(Object.values(centralizedDocs) as CentralizedDocument[]).map((doc) => (
                  <div key={doc.id} className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between text-[11px]">
                    <div>
                      <span className="font-bold text-slate-900 block">{doc.documentType}</span>
                      <span className="text-slate-400 font-mono text-[10px]">{doc.fileName}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                      {doc.secureRef}
                    </span>
                  </div>
                ))}

                {/* Verification result snippet */}
                {verificationResult && (
                  <div className="mt-3 p-3 bg-white rounded-xl border border-slate-200 space-y-1 text-[11px]">
                    <span className="font-bold text-slate-700 block">AI Verification Summary:</span>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Match Status:</span>
                      <strong className={verificationResult.overallStatus === 'MATCH' ? 'text-emerald-700' : 'text-amber-700'}>
                        {verificationResult.overallStatus}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Authenticity:</span>
                      <strong className="text-blue-900">{verificationResult.authenticityStatus || 'GENUINE_APPEARANCE'}</strong>
                    </div>
                  </div>
                )}

                {/* Fee information */}
                <div className="mt-3 pt-2 border-t border-slate-200 flex justify-between font-black text-sm">
                  <span className="text-slate-900">Official Portal Fee:</span>
                  <span className={`font-mono ${isFreeService ? 'text-emerald-700' : 'text-blue-900'}`}>
                    {isFreeService ? 'FREE – ₹0' : `₹${scheme.officialFee.toFixed(2)}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Legal Declaration Checkbox */}
          <div className="p-4 bg-emerald-50/60 border border-emerald-300 rounded-2xl flex items-start gap-3 text-xs">
            <input
              type="checkbox"
              id="finalDeclaration"
              checked={finalDeclarationChecked}
              onChange={e => setFinalDeclarationChecked(e.target.checked)}
              className="w-4 h-4 text-emerald-600 rounded mt-0.5"
            />
            <label htmlFor="finalDeclaration" className="text-slate-800 leading-relaxed cursor-pointer font-medium">
              <strong>Applicant Legal Confirmation:</strong> I hereby declare that all particulars entered and documents uploaded are true, genuine, and belong to me. I consent to official verification by the Andhra Pradesh Grama/Ward Sachivalayam administration and UIDAI/Revenue verification channels.
            </label>
          </div>

          {submissionError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{submissionError}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('verify')}
              disabled={isSubmitting}
              className="py-2.5 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer disabled:opacity-50"
            >
              Back to Documents
            </button>

            {isFreeService ? (
              <button
                type="button"
                onClick={handleFreeSubmission}
                disabled={!finalDeclarationChecked || isSubmitting}
                className="py-3 px-8 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer uppercase tracking-wider disabled:opacity-50"
                id="submit-free-application-btn"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Submit Application (Free ₹0)</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleInitiatePayment}
                disabled={!finalDeclarationChecked || isProcessingPayment || isSubmitting}
                className="py-3 px-8 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer uppercase tracking-wider disabled:opacity-50"
                id="proceed-payment-submit-btn"
              >
                {isProcessingPayment ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Proceed to Official Payment (₹{scheme.officialFee.toFixed(2)})</span>
                  </>
                )}
              </button>
            )}
          </div>

        </div>
      )}

      {/* Cyber Treasury Real Payment Gateway Modal */}
      {paymentModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in text-left">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <SachivalayamLogo size="sm" className="w-6 h-6" />
                <h4 className="font-black text-slate-900 text-sm">Andhra Pradesh Cyber Treasury (CFMS)</h4>
              </div>
              <button
                onClick={() => setPaymentModalOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 text-center space-y-1">
              <span className="text-[10px] font-mono uppercase text-blue-700 font-bold block">Official Statutory Fee</span>
              <p className="text-2xl font-black text-blue-950 font-mono">₹{scheme.officialFee.toFixed(2)}</p>
              <span className="text-[11px] text-slate-500 font-medium">Payable to: Head of Account 0029 / 0070</span>
            </div>

            {/* Payment Channel Selection */}
            <div className="space-y-2 text-xs">
              <label className="font-bold text-slate-700 block">Select Payment Channel:</label>
              <div className="grid grid-cols-2 gap-2">
                {(['UPI', 'QR', 'CARD', 'NB'] as const).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setSelectedPaymentMode(mode)}
                    className={`p-2.5 rounded-xl border text-xs font-bold transition cursor-pointer text-center ${
                      selectedPaymentMode === mode
                        ? 'bg-blue-800 text-white border-blue-900 shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {mode === 'UPI' ? 'UPI / VPA' : mode === 'QR' ? 'UPI QR Code' : mode === 'CARD' ? 'Debit / Credit Card' : 'Net Banking'}
                  </button>
                ))}
              </div>

              {selectedPaymentMode === 'UPI' && (
                <div className="pt-2 space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 block">Enter UPI ID / VPA:</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={e => setUpiId(e.target.value)}
                    placeholder="citizen@okhdfcbank"
                    className="w-full border rounded-xl p-2 text-xs font-mono bg-slate-50"
                  />
                </div>
              )}
            </div>

            <div className="pt-2 flex gap-2">
              <button
                onClick={handleConfirmPayment}
                disabled={isProcessingPayment}
                className="flex-1 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-md transition cursor-pointer flex items-center justify-center gap-1.5 uppercase tracking-wider disabled:opacity-50"
              >
                {isProcessingPayment ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Processing Payment...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Pay ₹{scheme.officialFee.toFixed(2)} & Settle</span>
                  </>
                )}
              </button>
              <button
                onClick={() => setPaymentModalOpen(false)}
                className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cyber Treasury Official Receipt Modal */}
      {showReceiptModal && generatedReceipt && (
        <PaymentReceiptModal
          receipt={generatedReceipt}
          onClose={() => setShowReceiptModal(false)}
          lang={lang}
        />
      )}

    </div>
  );
}
