/**
 * Types defining entities for the Digital Sachivalayam System
 */

export interface CitizenProfile {
  id: string;
  name: string;
  mobile: string;
  uid: string; // Masked Aadhaar
  rationCard?: string;
  email?: string; // Optional
  age?: number;
  gender?: string;
  district: string;
  mandal: string;
  wardNo: string;
  hasAadhaarVerified: boolean;
  role: 'citizen' | 'admin';
  token?: string;
}

export interface DocumentRequirement {
  key: string;
  name: string;
  isMandatory: boolean;
  description?: string;
  acceptedFormats?: string[];
}

export interface SupportingDocument {
  id: string;
  name: string;
  status: 'Pending' | 'Verified' | 'Rejected' | 'NeedsCorrection';
  uploadedFile?: string;
  fileData?: string; // Base64 data URL
  fileType?: string;
  fileSize?: string;
  remarks?: string;
  isMandatory?: boolean;
}

export interface StatusLog {
  date: string;
  message: string;
  actor: string;
}

export interface CentralizedDocument {
  id: string;
  documentType: string;
  fileName: string;
  fileDataUrl?: string;
  fileType?: string;
  fileSize?: string;
  uploadStage: 'Form' | 'VerificationStage';
  uploadDate: string;
  usedFor: string[];
  verificationStatus: 'Pending' | 'Verified' | 'NeedsCorrection' | 'Rejected';
  secureRef: string;
  liveVerification?: SingleDocumentVerification;
}

export type DocumentStage1Status = 
  | 'CORRECT_DOCUMENT' 
  | 'INCORRECT_DOCUMENT' 
  | 'INVALID_DOCUMENT' 
  | 'UNABLE_TO_IDENTIFY';

export type DocumentStage2Status = 
  | 'VERIFIED_AUTHORIZED' 
  | 'VERIFICATION_FAILED' 
  | 'MANUAL_VERIFICATION_REQUIRED';

export interface SingleDocumentVerification {
  isInspecting?: boolean;
  expectedType: string;
  detectedType: string;
  isGovernmentDocument: boolean;
  stage1Status: DocumentStage1Status;
  stage1Message: string;
  stage2Status: DocumentStage2Status;
  stage2Message: string;
  stage3Fields: VerificationComparisonField[];
  overallStatus: 'MATCH' | 'MISMATCH' | 'REJECTED' | 'REVIEW_REQUIRED';
  extractedDetails: {
    fullName?: string;
    dob?: string;
    gender?: string;
    fatherName?: string;
    address?: string;
    idNumber?: string;
    issuerOrBoard?: string;
  };
  summaryDescription: string;
  authenticityChecks: VerificationAuthenticityCheck[];
  canProceed: boolean;
  rejectionReason?: string;
  timestamp: string;
}

export interface VerificationAuthenticityCheck {
  item: string;
  status: 'PASSED' | 'WARNING' | 'FAILED';
  description: string;
}

export interface VerificationComparisonField {
  fieldName: string;
  fieldLabelEn: string;
  fieldLabelTe: string;
  applicationValue: string;
  documentValue: string;
  matchStatus: 'MATCH' | 'REVIEW_REQUIRED' | 'MISMATCH';
  confidence: number;
  remarks?: string;
  sourceDoc?: string;
}

export interface DocumentClassificationCheck {
  documentId: string;
  documentName: string;
  expectedType: string;
  detectedType: string;
  status: 'MATCH' | 'MISMATCH' | 'UNIDENTIFIED' | 'UNCLEAR';
  message: string;
  details?: string;
}

export interface VerificationResult {
  overallStatus: 'MATCH' | 'REVIEW_REQUIRED' | 'MISMATCH';
  verificationOutcome?: 'VERIFIED' | 'MISMATCH' | 'MANUAL_REVIEW';
  ocrConfidence?: number;
  errorMessages?: string[];
  classificationSuccess?: boolean;
  classificationStatus?: 'MATCH' | 'MISMATCH' | 'UNIDENTIFIED' | 'UNCLEAR';
  classificationMessage?: string;
  rejectionReason?: string;
  selectedDocumentType?: string;
  detectedDocumentType?: string;
  classificationChecks?: DocumentClassificationCheck[];
  informationMatchStatus?: 'MATCH' | 'MISMATCH' | 'PARTIAL';
  authenticityStatus?: 'GENUINE_APPEARANCE' | 'SUSPICIOUS_ANOMALIES' | 'INCONCLUSIVE_REQUIRES_MANUAL';
  manualVerificationRequired?: boolean;
  documentTypeDetected: string;
  extractedDetails: {
    name?: string;
    dob?: string;
    gender?: string;
    idNumber?: string;
    address?: string;
    fatherName?: string;
    motherName?: string;
    caste?: string;
    income?: string;
    certificateNumber?: string;
    boardOrIssuer?: string;
  };
  fields: VerificationComparisonField[];
  authenticityChecks?: VerificationAuthenticityCheck[];
  recommendation: string;
  canProceedToPayment: boolean;
  timestamp: string;
}

export type ApplicationStatus = 
  | 'Draft' 
  | 'Documents Pending' 
  | 'Verification in Progress' 
  | 'Review Required' 
  | 'Payment Pending' 
  | 'Submitted' 
  | 'Under Verification'
  | 'Processing'
  | 'Under Processing' 
  | 'Approved' 
  | 'Rejected' 
  | 'Completed'
  | 'Action-Required'
  | 'In-Review';

export interface ApplicationRequest {
  id: string;
  userId: string; // strictly isolated to authenticated user!
  applicantMobile: string;
  schemeId: string;
  schemeName: string;
  applicantName: string;
  dateApplied: string;
  status: ApplicationStatus;
  documents: SupportingDocument[];
  statusLogs: StatusLog[];
  officialFee: number;
  paymentStatus: 'Pending' | 'Paid' | 'Not Required';
  paymentDate?: string;
  transactionId?: string;
  orderId?: string;
  receiptNumber?: string;
  submissionId: string; // e.g. AP-SVA-INC-2026-8712
  certificateIssuedUrl?: string;
  department?: string;
  slaDays?: number;
  formData: Record<string, any>;
  verificationResult?: VerificationResult;
  rejectionReason?: string;
  clientSubmissionKey?: string;
}

export interface PaymentOrder {
  orderId: string;
  amount: number;
  currency: string;
  serviceId: string;
  serviceName: string;
  applicantName: string;
  userId: string;
  applicationId?: string;
  statutoryFee: number;
  serviceCharge: number;
  createdAt: string;
  status: 'created' | 'paid' | 'failed';
}

export interface PaymentReceipt {
  receiptNumber: string;
  orderId: string;
  transactionId: string;
  submissionId?: string;
  serviceName: string;
  applicantName: string;
  amount: number;
  statutoryFee: number;
  serviceCharge: number;
  date: string;
  paymentMode: string;
  treasuryCode: string;
  status: 'SUCCESS';
}

export interface PaymentRecord {
  id: string;
  userId: string;
  applicationId?: string;
  schemeName: string;
  amount: number;
  statutoryFee?: number;
  serviceCharge?: number;
  date: string;
  status: 'Completed' | 'Failed';
  transactionId: string;
  paymentMode: string;
  orderId?: string;
  receiptNumber?: string;
}

export interface SMSNotification {
  id: string;
  userId?: string;
  mobile: string;
  message: string;
  type: 'OTP' | 'APPLICATION_SUBMITTED' | 'PAYMENT_COMPLETED' | 'VERIFICATION' | 'APPROVED' | 'REJECTED' | 'DOCS_REQUIRED';
  sentAt: string;
  status: 'DELIVERED' | 'SENT' | 'FAILED';
  deliveryProvider: string;
}

export interface ComplaintRecord {
  id: string;
  userId?: string;
  citizenName: string;
  mobile: string;
  department: string;
  officerName?: string;
  state?: string;
  district?: string;
  mandal?: string;
  description: string;
  date: string;
  status: 'Pending' | 'Under-Investigation' | 'Action-Taken';
  actionComment?: string;
  ticketId: string;
}

export interface FAQItem {
  q: string;
  a: string;
}

export type ServiceCategory = 
  | 'AadhaarIdentity'
  | 'RevenueCertificates'
  | 'CivilSupplies'
  | 'BirthDeath'
  | 'WelfareSchemes'
  | 'MunicipalUtility';

export interface SchemeObj {
  id: string;
  category: ServiceCategory;
  nameEN: string;
  nameTE: string;
  departmentEN: string;
  departmentTE: string;
  sloganEN: string;
  sloganTE: string;
  descEN: string;
  descTE: string;
  meaningEN: string;
  meaningTE: string;
  eligibilityEN: string[];
  eligibilityTE: string[];
  documentsRequiredEN: DocumentRequirement[];
  documentsRequiredTE: DocumentRequirement[];
  processEN: string[];
  processTE: string[];
  officialFee: number;
  statutoryFee: number;
  serviceCharge: number;
  isFree: boolean;
  slaDays: number;
  slaTextEN: string;
  slaTextTE: string;
  importantRulesEN: string[];
  importantRulesTE: string[];
  faqsEN: FAQItem[];
  faqsTE: FAQItem[];
  status: 'Active' | 'Disabled';
  channel: 'Grama/Ward Sachivalayam' | 'MeeSeva' | 'UIDAI' | 'UTIITSL/NSDL' | 'ECI';
}

export interface ServiceAuditLog {
  id: string;
  serviceId: string;
  serviceName: string;
  timestamp: string;
  author: string;
  action: 'FEE_UPDATED' | 'DOCUMENT_RULE_CHANGED' | 'STATUS_TOGGLED' | 'SERVICE_CREATED' | 'STATUS_UPDATED';
  details: string;
}
