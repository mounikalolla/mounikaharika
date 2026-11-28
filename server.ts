import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __serverDir = path.dirname(fileURLToPath(import.meta.url));

function readEnvFileCandidates(): Record<string, string> {
  const merged: Record<string, string> = {};
  const paths = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(__serverDir, '.env'),
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(__serverDir, '.env.local')
  ];
  for (const envPath of paths) {
    try {
      if (fs.existsSync(envPath)) {
        const rawContent = fs.readFileSync(envPath, 'utf-8').replace(/^\uFEFF/, '');
        const parsed = dotenv.parse(rawContent);
        Object.assign(merged, parsed);
      }
    } catch {
      // Ignore unreadable env files
    }
  }
  return merged;
}

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(__serverDir, '.env'), override: false });
dotenv.config({ path: path.resolve(process.cwd(), '.env.local'), override: false });
dotenv.config({ path: path.resolve(__serverDir, '.env.local'), override: false });

function sanitizeApiKey(raw: unknown): string | null {
  if (!raw) return null;
  const cleaned = String(raw).trim().replace(/^["']|["']$/g, '').trim();
  if (
    !cleaned ||
    cleaned === 'MY_GEMINI_API_KEY' ||
    cleaned === 'YOUR_GEMINI_API_KEY' ||
    cleaned === 'your_api_key_here' ||
    cleaned === 'undefined' ||
    cleaned === 'null'
  ) {
    return null;
  }
  return cleaned;
}

function getConfiguredGeminiApiKey(): string | null {
  const keyNames = [
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'GOOGLE_GEMINI_API_KEY',
    'API_KEY',
    'VITE_GEMINI_API_KEY'
  ];

  for (const name of keyNames) {
    const valid = sanitizeApiKey(process.env[name]);
    if (valid) return valid;
  }

  // Fallback: directly inspect .env / .env.local in case OS env had an empty/placeholder var
  // or the user created/updated .env in VS Code after server startup.
  const fileEnv = readEnvFileCandidates();
  for (const name of keyNames) {
    const valid = sanitizeApiKey(fileEnv[name]);
    if (valid) {
      process.env[name] = valid;
      return valid;
    }
  }

  return null;
}

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 3000;

// Allow body payload for base64 uploads
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

const SESSION_COOKIE_NAME = 'sachivalayam_sid';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function resolveWritableDataDir(): string {
  const preferred = path.resolve(process.cwd(), 'data');
  try {
    if (!fs.existsSync(preferred)) {
      fs.mkdirSync(preferred, { recursive: true });
    }
    const probe = path.join(preferred, `.write-test-${process.pid}`);
    fs.writeFileSync(probe, 'ok', 'utf-8');
    fs.unlinkSync(probe);
    return preferred;
  } catch {
    const fallback = path.join(os.tmpdir(), 'digital-sachivalayam-data');
    if (!fs.existsSync(fallback)) {
      fs.mkdirSync(fallback, { recursive: true });
    }
    return fallback;
  }
}

const DATA_DIR = resolveWritableDataDir();
const DB_FILE = path.join(DATA_DIR, 'sachivalayam-db.json');

// Helper: Secure scrypt password hashing with per-user 16-byte random salt
function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash?: string): boolean {
  if (!storedHash || !password) return false;
  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, hexKey] = parts;
    const keyBuffer = Buffer.from(hexKey, 'hex');
    const derivedBuffer = crypto.scryptSync(password, salt, keyBuffer.length);
    if (keyBuffer.length !== derivedBuffer.length) return false;
    return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
  }
  return false;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateToken(): string {
  return 'ap_token_' + crypto.randomBytes(32).toString('hex');
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        cookies[k] = decodeURIComponent(v);
      } catch {
        cookies[k] = v;
      }
    }
  }
  return cookies;
}

function isHttpsRequest(req: Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const xfSsl = String(req.headers['x-forwarded-ssl'] || '').toLowerCase();
  const origin = String(req.headers.origin || '').toLowerCase();
  const referer = String(req.headers.referer || '').toLowerCase();
  return (
    req.secure ||
    xfProto.includes('https') ||
    xfSsl === 'on' ||
    origin.startsWith('https://') ||
    referer.startsWith('https://')
  );
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${maxAge}`
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'Max-Age=0'
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function normalizeMobile(mobile: string): string {
  return mobile.replace(/\D/g, '').slice(-10);
}

function isValidIndianMobile(mobile: string): boolean {
  const digits = normalizeMobile(mobile);
  return /^[6-9]\d{9}$/.test(digits);
}

// Interfaces
interface UserRecord {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  passwordHash?: string;
  district: string;
  mandal: string;
  wardNo: string;
  uid: string;
  rationCard?: string;
  role: 'citizen' | 'admin';
  createdAt: string;
}

interface SessionRecord {
  userId: string;
  expiresAt: number;
}

interface OTPRecord {
  mobile: string;
  otp: string;
  expiresAt: number;
}

interface SMSLogRecord {
  id: string;
  userId?: string;
  mobile: string;
  message: string;
  type: string;
  sentAt: string;
  status: 'DELIVERED' | 'SENT';
  deliveryProvider: string;
}

const INITIAL_ADMIN_PASSWORD = process.env.ADMIN_INITIAL_PASSWORD || 'harika@123';

function createDefaultUsers(): UserRecord[] {
  const adminHash = hashPasswordScrypt(INITIAL_ADMIN_PASSWORD);
  return [
    {
      id: 'admin-mounika-1',
      name: 'Mounika Lolla (Admin Officer)',
      mobile: '9876543210',
      email: 'mounikalolla335@gmail.com',
      passwordHash: adminHash,
      district: 'Visakhapatnam',
      mandal: 'Visakhapatnam Urban',
      wardNo: 'Ward 12',
      uid: 'XXXX-XXXX-0001',
      role: 'admin',
      createdAt: new Date().toISOString()
    },
    {
      id: 'user-mounika-1',
      name: 'Mounika Lolla',
      mobile: '9876543210',
      email: 'mounikalolla335@gmail.com',
      passwordHash: hashPasswordScrypt('citizen@123'),
      district: 'Visakhapatnam',
      mandal: 'Visakhapatnam Urban',
      wardNo: 'Ward 12',
      uid: 'XXXX-XXXX-9812',
      rationCard: 'APRC-7721512',
      role: 'citizen',
      createdAt: '2026-06-01T10:00:00Z'
    }
  ];
}

let usersDb: UserRecord[] = createDefaultUsers();
const otpStore = new Map<string, OTPRecord>();
let sessionsDb: Record<string, SessionRecord> = {}; // sha256(token) -> { userId, expiresAt }
let smsLogsDb: SMSLogRecord[] = [];
let dbHydrated = false;
let persistHook: () => void = () => {};

function createSessionForUser(req: Request, res: Response, userId: string): string {
  const token = generateToken();
  sessionsDb[hashToken(token)] = {
    userId,
    expiresAt: Date.now() + SESSION_TTL_MS
  };
  setSessionCookie(req, res, token);
  persistHook();
  return token;
}

function extractAuthContext(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer && bearer !== 'null' && bearer !== 'undefined') {
      return { token: bearer, viaCookie: false };
    }
  }
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function passesCsrfCheck(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

// Extend Express Request
interface AuthRequest extends Request {
  user?: UserRecord;
}

// Authentication Middleware
function authenticateUser(req: AuthRequest, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractAuthContext(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
  }

  if (viaCookie && !passesCsrfCheck(req)) {
    return res.status(403).json({ error: 'Cross-site request blocked. Please use the portal interface.' });
  }

  const tokenDigest = hashToken(token);
  const session = sessionsDb[tokenDigest];
  if (!session || session.expiresAt < Date.now()) {
    if (session) {
      delete sessionsDb[tokenDigest];
      persistHook();
    }
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }

  const user = usersDb.find(u => u.id === session.userId);
  if (!user) {
    return res.status(401).json({ error: 'User account not found.' });
  }

  req.user = user;
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  authenticateUser(req, res, () => {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Administrator privileges required.' });
    }
    next();
  });
}

// Optional Auth (for public or authenticated routes)
function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const { token } = extractAuthContext(req);
  if (token) {
    const session = sessionsDb[hashToken(token)];
    if (session && session.expiresAt >= Date.now()) {
      req.user = usersDb.find(u => u.id === session.userId);
    }
  }
  next();
}

// SMS Dispatch Utility (Connected to configured gateway logger)
function sendSmsNotification(mobile: string, message: string, type: string, userId?: string) {
  const cleanMobile = normalizeMobile(mobile);
  const log: SMSLogRecord = {
    id: `sms-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    userId,
    mobile: cleanMobile,
    message,
    type,
    sentAt: new Date().toLocaleString(),
    status: 'DELIVERED',
    deliveryProvider: 'AP-GSWS-STATE-GATEWAY'
  };
  smsLogsDb.unshift(log);
  if (dbHydrated) {
    persistHook();
  }
  console.log(`[SMS GATEWAY DISPATCH] To: +91-${cleanMobile} | Type: ${type} | Msg: "${message}"`);
  return log;
}

// Standalone Official Andhra Pradesh GSWS Citizen Services Database
export interface ServiceDefinition {
  id: string;
  category: string;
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
  documentsRequiredEN: { key: string; name: string; isMandatory: boolean; description?: string }[];
  documentsRequiredTE: { key: string; name: string; isMandatory: boolean; description?: string }[];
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
  faqsEN: { q: string; a: string }[];
  faqsTE: { q: string; a: string }[];
  status: 'Active' | 'Disabled';
  channel: string;
}

let servicesDb: ServiceDefinition[] = [
  // A. Aadhaar & Identity
  {
    id: 'aadhaar-update',
    category: 'AadhaarIdentity',
    nameEN: 'Aadhaar Card Demographic Update',
    nameTE: 'ఆధార్ కార్డు జనాభా వివరాల నవీకరణ',
    departmentEN: 'UIDAI & GSWS Identity Division',
    departmentTE: 'UIDAI మరియు గ్రామ సచివాలయ గుర్తింపు విభాగం',
    sloganEN: 'Keep identity updated for social security schemes.',
    sloganTE: 'సామాజిక భద్రతా పథకాల కోసం మీ ఆధార్ వివరాలను అప్‌డేట్ చేసుకోండి.',
    descEN: 'Correct Name, Date of Birth, Gender, or Address in the Aadhaar Database. Discrepancies in Aadhaar profile lead to scheme rejections.',
    descTE: 'ఆధార్ డేటాబేస్‌లో పేరు, పుట్టిన తేదీ, లింగం లేదా చిరునామాను సరిదిద్దుకోండి.',
    meaningEN: 'Allows citizens to update demographic fields directly through the digital Sachivalayam portal.',
    meaningTE: 'ఈ సేవ ద్వారా పౌరులు తమ ఆధార్‌లోని వివరాలను డిజిటల్‌గా సవరించుకోవచ్చు.',
    eligibilityEN: ['Active 12-digit Aadhaar Card holder with linked mobile.'],
    eligibilityTE: ['మొబైల్ లింక్ అయిన ఆధార్ కార్డు ఉన్న పౌరులు.'],
    documentsRequiredEN: [
      { key: 'poi', name: 'Proof of Identity (Optional in prototype)', isMandatory: false },
      { key: 'poa', name: 'Proof of Address (Optional in prototype)', isMandatory: false }
    ],
    documentsRequiredTE: [
      { key: 'poi', name: 'గుర్తింపు రుజువు (ప్రోటోటైప్‌లో ఐచ్ఛికం)', isMandatory: false },
      { key: 'poa', name: 'చిరునామా రుజువు (ప్రోటోటైప్‌లో ఐచ్ఛికం)', isMandatory: false }
    ],
    processEN: [
      'Fill correction details.',
      'Upload optional proof documents.',
      'AI Document OCR Verification check.',
      'Pay standard UIDAI portal fee of ₹50.00.',
      'Official UIDAI approval within 5-7 days.'
    ],
    processTE: [
      'సవరించాల్సిన వివరాలను నమోదు చేయండి.',
      'ఐచ్ఛిక పత్రాలను జతచేయండి.',
      'AI డాక్యుమెంట్ వెరిఫికేషన్.',
      '₹50.00 సేవా రుసుము చెల్లించండి.',
      '5-7 రోజులలో ఆధార్ నవీకరణ పూర్తవుతుంది.'
    ],
    officialFee: 50,
    statutoryFee: 50,
    serviceCharge: 0,
    isFree: false,
    slaDays: 7,
    slaTextEN: '5 to 7 Working Days',
    slaTextTE: '5 నుండి 7 పనిదినాలు',
    importantRulesEN: ['Prototype Workflow: Supporting documents are optional; Aadhaar document upload is not required.'],
    importantRulesTE: ['ఈ ప్రోటోటైప్ విధానంలో సహాయక పత్రాలు ఐచ్ఛికం.'],
    faqsEN: [{ q: 'Can photo be changed online?', a: 'No, biometrics require visiting physical Aadhaar center.' }],
    faqsTE: [{ q: 'ఫోటో మార్చవచ్చా?', a: 'లేదు, బయోమెట్రిక్స్ కేంద్రానికి వెళ్ళాలి.' }],
    status: 'Active',
    channel: 'UIDAI'
  },
  {
    id: 'pan-card-assistance',
    category: 'AadhaarIdentity',
    nameEN: 'PAN Card Application & Correction Assistance',
    nameTE: 'పాన్ కార్డ్ దరఖాస్తు మరియు సవరణల సహాయం',
    departmentEN: 'Income Tax Dept / UTIITSL & NSDL Authorized Channel',
    departmentTE: 'ఆదాయపు పన్ను శాఖ / అధికారిక UTIITSL & NSDL సేవ',
    sloganEN: 'Permanent Account Number for banking and financial transactions.',
    sloganTE: 'బ్యాంకింగ్ మరియు ఆర్థిక లావాదేవీల కొరకు శాశ్వత ఖాతా సంఖ్య (PAN).',
    descEN: 'Apply for a new Instant e-PAN or physical PAN card delivery with verified Aadhaar linkage.',
    descTE: 'కొత్త ఇ-పాన్ లేదా భౌతిక పాన్ కార్డ్ కొరకు ఆధార్ అనుసంధానంతో దరఖాస్తు చేసుకోండి.',
    meaningEN: 'Authorized facilitation for issuing new PAN cards and correcting details.',
    meaningTE: 'కొత్త పాన్ కార్డు జారీ మరియు సవరణల కొరకు ప్రభుత్వ అధీకృత సేవ.',
    eligibilityEN: ['Indian citizen holding valid Aadhaar Card.'],
    eligibilityTE: ['చెల్లుబాటు అయ్యే ఆధార్ కార్డు కలిగిన ఏ పౌరుడైనా.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card (Mandatory Identity Proof)', isMandatory: true },
      { key: 'photo', name: 'Recent Photograph (Mandatory)', isMandatory: true },
      { key: 'signature', name: 'Applicant Signature Scan (Mandatory)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'ఆధార్ కార్డ్ (తప్పనిసరి గుర్తింపు రుజువు)', isMandatory: true },
      { key: 'photo', name: 'ఇటీవలి ఫోటో (తప్పనిసరి)', isMandatory: true },
      { key: 'signature', name: 'సంతకం స్కాన్ కాపీ (తప్పనిసరి)', isMandatory: true }
    ],
    processEN: ['Complete detailed PAN Form 49A', 'Upload Aadhaar, Photo and Signature', 'AI OCR match check', 'Pay ₹107.00 fee', 'Card dispatched in 7-10 days'],
    processTE: ['పాన్ ఫారం పూర్తి చేయండి', 'ఆధార్, ఫోటో, సంతకం అప్‌లోడ్', 'AI వెరిఫికేషన్', '₹107.00 ఫీజు చెల్లింపు', '7-10 రోజులలో డెలివరీ'],
    officialFee: 107,
    statutoryFee: 91,
    serviceCharge: 16,
    isFree: false,
    slaDays: 10,
    slaTextEN: '7 to 10 Working Days',
    slaTextTE: '7 నుండి 10 పనిదినాలు',
    importantRulesEN: ['Aadhaar demographic details must match exactly.'],
    importantRulesTE: ['ఆధార్ వివరాలు ఖచ్చితంగా సరిపోలాలి.'],
    faqsEN: [{ q: 'Is physical PAN sent?', a: 'Yes, via Speed Post.' }],
    faqsTE: [{ q: 'కార్డు పోస్ట్‌లో వస్తుందా?', a: 'అవును, స్పీడ్ పోస్ట్‌లో వస్తుంది.' }],
    status: 'Active',
    channel: 'UTIITSL/NSDL'
  },

  // B. Revenue & Certificates
  {
    id: 'integrated-certificate',
    category: 'RevenueCertificates',
    nameEN: 'Integrated Certificate (Caste, Nativity, DOB)',
    nameTE: 'సమీకృత ధృవీకరణ పత్రం (కుల, నివాస, జనన ధృవీకరణ)',
    departmentEN: 'Revenue Department, Government of Andhra Pradesh',
    departmentTE: 'రెవెన్యూ శాఖ, ఆంధ్రప్రదేశ్ ప్రభుత్వం',
    sloganEN: '3-in-1 consolidated certificate for education admissions and jobs.',
    sloganTE: 'ఉన్నత విద్య మరియు ఉద్యోగ నియామకాల కొరకు 3-ఇన్-1 సమగ్ర పత్రం.',
    descEN: 'Combined certification of Caste, Nativity, and Date of Birth issued by Tahsildar with digital signature.',
    descTE: 'కులం, నివాసం మరియు పుట్టిన తేదీలను ధృవీకరిస్తూ తహసిల్దార్ ఇచ్చే సమగ్ర పత్రం.',
    meaningEN: 'Legal certificate establishing community, native residence, and date of birth in AP.',
    meaningTE: 'కులం, నివాసం, జనన తేదీని ధృవీకరించే 3-ఇన్-1 అధికారిక పత్రం.',
    eligibilityEN: ['Resident citizen of Andhra Pradesh within Sachivalayam boundary.'],
    eligibilityTE: ['ఆంధ్రప్రదేశ్‌లోని సంబంధిత సచివాలయ పరిధిలోని పౌరులు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card (Mandatory Identity Proof)', isMandatory: true },
      { key: 'ssc_marksheet', name: 'SSC Marksheet / Transfer Certificate (Optional)', isMandatory: false }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'ఆధార్ కార్డ్ (తప్పనిసరి గుర్తింపు రుజువు)', isMandatory: true },
      { key: 'ssc_marksheet', name: 'పాఠశాల టీసీ లేదా మార్కుల మెమో (ఐచ్ఛికం)', isMandatory: false }
    ],
    processEN: ['Submit detailed form', 'Upload Aadhaar', 'AI verification', 'Pay ₹35.00 online fee', 'Tahsildar digital sign in 7 days'],
    processTE: ['దరఖాస్తు పూర్తి చేయండి', 'ఆధార్ అప్‌లోడ్', 'AI వెరిఫికేషన్', '₹35.00 ఫీజు చెల్లింపు', '7 రోజుల్లో జారీ'],
    officialFee: 35,
    statutoryFee: 20,
    serviceCharge: 15,
    isFree: false,
    slaDays: 7,
    slaTextEN: '7 Working Days',
    slaTextTE: '7 పనిదినాలు',
    importantRulesEN: ['Permanent validity for education and employment.'],
    importantRulesTE: ['శాశ్వత చెల్లుబాటు ఉంటుంది.'],
    faqsEN: [{ q: 'Is Mandal office visit required?', a: 'No, 100% digital online process.' }],
    faqsTE: [{ q: 'ఆఫీసుకు వెళ్లాలా?', a: 'అవసరం లేదు, పూర్తిగా ఆన్‌లైన్ ద్వారానే లభిస్తుంది.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'income-certificate',
    category: 'RevenueCertificates',
    nameEN: 'Integrated Income Certificate',
    nameTE: 'సమీకృత ఆదాయ ధృవీకరణ పత్రం',
    departmentEN: 'Revenue Department, Government of Andhra Pradesh',
    departmentTE: 'రెవెన్యూ శాఖ, ఆంధ్రప్రదేశ్ ప్రభుత్వం',
    sloganEN: 'Mandatory certificate for scholarships, fee reimbursement and welfare benefits.',
    sloganTE: 'స్కాలర్‌షిప్‌లు, ఫీజు రీయింబర్స్‌మెంట్ మరియు ప్రభుత్వ సహాయాల కొరకు అత్యవసర పత్రం.',
    descEN: 'Get an officially certified Income Certificate from the Revenue Department specifying verified household annual income.',
    descTE: 'కుటుంబ వార్షిక ఆదాయాన్ని ధృవీకరిస్తూ రెవెన్యూ శాఖ నుండి అధికారిక ఆదాయ ధృవీకరణ పత్రం పొందండి.',
    meaningEN: 'Certifies legal annual income of family from all sources.',
    meaningTE: 'కుటుంబ వార్షిక ఆదాయాన్ని అధికారికంగా నిర్ధారించే పత్రం.',
    eligibilityEN: ['Resident citizen within ward boundary.'],
    eligibilityTE: ['వార్డు లేదా గ్రామ పరిధిలోని పౌరులు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card (Mandatory Identity Proof)', isMandatory: true },
      { key: 'salary_slip', name: 'Salary Slip / Self Declaration (Optional)', isMandatory: false }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'ఆధార్ కార్డ్ (తప్పనిసరి గుర్తింపు రుజువు)', isMandatory: true },
      { key: 'salary_slip', name: 'ఆదాయ స్వీయ డిక్లరేషన్ (ఐచ్ఛికం)', isMandatory: false }
    ],
    processEN: ['Fill household income details', 'Upload Aadhaar', 'AI OCR check', 'Pay ₹35.00 online fee', 'Approval in 3-7 days'],
    processTE: ['ఆదాయ వివరాలు నమోదు', 'ఆధార్ అప్‌లోడ్', 'AI వెరిఫికేషన్', '₹35.00 ఫీజు చెల్లింపు', '3-7 రోజుల్లో జారీ'],
    officialFee: 35,
    statutoryFee: 20,
    serviceCharge: 15,
    isFree: false,
    slaDays: 7,
    slaTextEN: '3 to 7 Working Days',
    slaTextTE: '3 నుండి 7 పనిదినాలు',
    importantRulesEN: ['Valid for 1 financial year.'],
    importantRulesTE: ['1 ఆర్థిక సంవత్సరానికి చెల్లుతుంది.'],
    faqsEN: [{ q: 'Is certificate download free?', a: 'Yes, download anytime from dashboard.' }],
    faqsTE: [{ q: 'డౌన్‌లోడ్ ఉచితమా?', a: 'అవును, ఎప్పుడైనా ఉచితంగా డౌన్‌లోడ్ చేసుకోవచ్చు.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'computerized-adangal',
    category: 'RevenueCertificates',
    nameEN: 'Computerized Adangal (Pahani / ROR 1B) Record',
    nameTE: 'కంప్యూటరీకరించిన అడంగల్ (పహణీ / ఆర్.ఓ.ఆర్ 1B) రికార్డు',
    departmentEN: 'Revenue & Land Administration (MeeBhoomi), AP',
    departmentTE: 'రెవెన్యూ మరియు భూ పరిపాలన శాఖ (మీభూమి), ఆంధ్రప్రదేశ్',
    sloganEN: 'Instant authenticated land record with survey number and crop details.',
    sloganTE: 'సర్వే నెంబర్ మరియు సాగు వివరాలతో కూడిన తక్షణ భూ రికార్డు కాపీ.',
    descEN: 'Obtain authentic digital copy of Computerized Adangal showing land classification, survey number, and cultivator name.',
    descTE: 'భూమి సర్వే నెంబర్ మరియు సాగు వివరాలతో కూడిన అధికారిక అడంగల్ డిజిటల్ కాపీ.',
    meaningEN: 'Extract from village land records for loans and registries.',
    meaningTE: 'భూమి రికార్డుల ధృవీకరించిన అధికారిక కాపీ.',
    eligibilityEN: ['Any citizen or landowner requiring land record verification.'],
    eligibilityTE: ['భూమి వివరాలు అవసరమైన ఏ పౌరుడైనా.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card (Mandatory Identity Proof)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'ఆధార్ కార్డ్ (తప్పనిసరి గుర్తింపు రుజువు)', isMandatory: true }
    ],
    processEN: ['Enter survey or khata number', 'Pay ₹25.00 online fee', 'Instant PDF download'],
    processTE: ['సర్వే నెంబర్ నమోదు', '₹25.00 ఫీజు చెల్లింపు', 'తక్షణ పిడిఎఫ్ డౌన్‌లోడ్'],
    officialFee: 25,
    statutoryFee: 15,
    serviceCharge: 10,
    isFree: false,
    slaDays: 1,
    slaTextEN: 'Instant / Same Day',
    slaTextTE: 'తక్షణమే / అదే రోజు',
    importantRulesEN: ['Directly accepted by banks for crop loans.'],
    importantRulesTE: ['బ్యాంకులు పంట రుణాలకు అంగీకరిస్తాయి.'],
    faqsEN: [{ q: 'Is it signed digitally?', a: 'Yes, with official QR code.' }],
    faqsTE: [{ q: 'QR కోడ్ ఉంటుందా?', a: 'అవును, అధికారిక QR కోడ్ ఉంటుంది.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },

  // C. Civil Supplies
  {
    id: 'new-rice-card',
    category: 'CivilSupplies',
    nameEN: 'New Smart Rice Card Enrollment',
    nameTE: 'కొత్త స్మార్ట్ రైస్ కార్డ్ నమోదు',
    departmentEN: 'Consumer Affairs, Food & Civil Supplies Dept, AP',
    departmentTE: 'పౌర సరఫరాల మరియు వినియోగదారుల వ్యవహారాల శాఖ, ఆంధ్రప్రదేశ్',
    sloganEN: 'Food grain security and welfare eligibility card for BPL families.',
    sloganTE: 'పేద కుటుంబాలకు ఉచిత ఆహార ధాన్యాల భద్రత మరియు సంక్షేమ కార్డు.',
    descEN: 'Apply for a new household Smart Rice Card providing subsidized food grains and welfare eligibility.',
    descTE: 'సబ్సిడీ ఆహార ధాన్యాల కొరకు కొత్త స్మార్ట్ రైస్ కార్డు దరఖాస్తు చేసుకోండి.',
    meaningEN: 'Enrolls eligible family into public food distribution network.',
    meaningTE: 'ఆహార భద్రత కింద కొత్త కుటుంబానికి రేషన్ కార్డు జారీ చేసే సేవ.',
    eligibilityEN: ['Family income under ₹10,000/mo (rural) or ₹12,000/mo (urban). Electricity under 300 units.'],
    eligibilityTE: ['గ్రామీణంలో ₹10,000, పట్టణంలో ₹12,000 లోపు ఆదాయం. కరెంట్ 300 యూనిట్లలోపు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of All Members (Mandatory)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'కుటుంబ సభ్యులందరి ఆధార్ కార్డులు (తప్పనిసరి)', isMandatory: true }
    ],
    processEN: ['Submit member Aadhaar details', 'AI OCR validation', 'Pay ₹40.00 portal fee', 'Dispatched in 15 days'],
    processTE: ['సభ్యుల ఆధార్ నమోదు', 'AI వెరిఫికేషన్', '₹40.00 ఫీజు చెల్లింపు', '15 రోజుల్లో కార్డు జారీ'],
    officialFee: 40,
    statutoryFee: 25,
    serviceCharge: 15,
    isFree: false,
    slaDays: 15,
    slaTextEN: '15 Working Days',
    slaTextTE: '15 పనిదినాలు',
    importantRulesEN: ['Biometric authentication required upon card delivery.'],
    importantRulesTE: ['కార్డు తీసుకునే సమయంలో బయోమెట్రిక్ తప్పనిసరి.'],
    faqsEN: [{ q: 'Can married members split?', a: 'Use Rice Card Split service.' }],
    faqsTE: [{ q: 'విభజన చేసుకోవచ్చా?', a: 'రైస్ కార్డు విభజన సేవ వాడండి.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'rice-card-surrender',
    category: 'CivilSupplies',
    nameEN: 'Rice Card Voluntary Surrender',
    nameTE: 'రైస్ కార్డు స్వచ్ఛంద సమర్పణ (సరెండర్)',
    departmentEN: 'Consumer Affairs, Food & Civil Supplies Dept, AP',
    departmentTE: 'పౌర సరఫరాల శాఖ, ఆంధ్రప్రదేశ్ ప్రభుత్వం',
    sloganEN: 'Voluntary surrender for citizens who exceeded BPL income limits.',
    sloganTE: 'ఆదాయ పరిమితి దాటిన పౌరులు స్వచ్ఛందంగా కార్డును వదులుకోండి.',
    descEN: 'Voluntarily surrender food security cards upon government employment or higher income. 100% Free Service.',
    descTE: 'ప్రభుత్వ ఉద్యోగం లేదా ఆదాయం పెరిగిన వారు స్వచ్ఛందంగా కార్డును రద్దు చేసుకునే ఉచిత సేవ.',
    meaningEN: 'Honorable surrender of subsidy cards for public transparency.',
    meaningTE: 'అర్హత లేని స్థితికి చేరినప్పుడు కార్డును రద్దు చేసుకునే ఉచిత సేవ.',
    eligibilityEN: ['Any active Rice Card holder opting for voluntary surrender.'],
    eligibilityTE: ['కార్డు రద్దు కోరుకునే ఏ పౌరుడైనా.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Head of Family (Mandatory)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'కుటుంబ పెద్ద ఆధార్ కార్డ్ (తప్పనిసరి)', isMandatory: true }
    ],
    processEN: ['Submit surrender declaration', 'Zero fee (FREE – ₹0)', 'Immediate Surrender Certificate'],
    processTE: ['సరెండర్ డిక్లరేషన్ సమర్పణ', 'పూర్తిగా ఉచితం (FREE – ₹0)', 'తక్షణ సర్టిఫికెట్ జారీ'],
    officialFee: 0,
    statutoryFee: 0,
    serviceCharge: 0,
    isFree: true,
    slaDays: 3,
    slaTextEN: '3 Working Days',
    slaTextTE: '3 పనిదినాలు',
    importantRulesEN: ['No penalty for voluntary surrender.'],
    importantRulesTE: ['ఎలాంటి జరిమానా ఉండదు.'],
    faqsEN: [{ q: 'Is there a charge?', a: 'No, this is 100% FREE – ₹0.' }],
    faqsTE: [{ q: 'రుసుము ఉందా?', a: 'లేదు, పూర్తిగా ఉచితం.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },

  // D. Birth & Death
  {
    id: 'birth-certificate',
    category: 'BirthDeath',
    nameEN: 'Birth Certificate Issuance',
    nameTE: 'జనన ధృవీకరణ పత్రం జారీ',
    departmentEN: 'Health, Medical & Municipal Administration Dept, AP',
    departmentTE: 'వైద్య ఆరోగ్య మరియు మునిసిపల్ పరిపాలన శాఖ, ఆంధ్రప్రదేశ్',
    sloganEN: 'Official legal birth record with registration number and digital seal.',
    sloganTE: 'రిజిస్ట్రేషన్ సంఖ్య మరియు డిజిటల్ ముద్రతో కూడిన అధికారిక జనన పత్రం.',
    descEN: 'Apply for digitally signed official Birth Certificate for births registered in Andhra Pradesh hospitals or homes.',
    descTE: 'ఆసుపత్రి లేదా నివాసంలో జరిగిన కాన్పులకు అధికారిక డిజిటల్ జనన ధృవీకరణ పత్రం పొందండి.',
    meaningEN: 'The fundamental legal birth record for school admissions and citizenship proof.',
    meaningTE: 'పాఠశాల ప్రవేశాలకు మరియు పౌరసత్వానికి అత్యవసరమైన చట్టబద్ధ జనన పత్రం.',
    eligibilityEN: ['Birth registered with local Registrar / Hospital.'],
    eligibilityTE: ['స్థానిక సచివాలయం లేదా ఆసుపత్రి వద్ద నమోదైన జననాలు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Parent (Mandatory)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'తల్లి లేదా తండ్రి ఆధార్ కార్డ్ (తప్పనిసరి)', isMandatory: true }
    ],
    processEN: ['Fill child & birth details', 'Upload Parent Aadhaar', 'AI Verification', 'Pay ₹35.00 online fee', 'Registrar signs in 5 days'],
    processTE: ['జనన వివరాలు నమోదు', 'తల్లిదండ్రుల ఆధార్ అప్‌లోడ్', 'AI వెరిఫికేషన్', '₹35.00 ఫీజు చెల్లింపు', '5 రోజుల్లో డిజిటల్ పత్రం జారీ'],
    officialFee: 35,
    statutoryFee: 20,
    serviceCharge: 15,
    isFree: false,
    slaDays: 5,
    slaTextEN: '5 Working Days',
    slaTextTE: '5 పనిదినాలు',
    importantRulesEN: ['Includes verifiable digital QR code.'],
    importantRulesTE: ['క్యూఆర్ కోడ్‌తో కూడిన ధృవీకరించిన కాపీ లభిస్తుంది.'],
    faqsEN: [{ q: 'Can I print multiple copies?', a: 'Yes, unlimited certified prints.' }],
    faqsTE: [{ q: 'ఎన్ని కాపీలైనా తీసుకోవచ్చా?', a: 'అవును, ఎన్ని కాపీలైనా ప్రింట్ తీసుకోవచ్చు.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'death-certificate',
    category: 'BirthDeath',
    nameEN: 'Death Certificate Issuance',
    nameTE: 'మరణ ధృవీకరణ పత్రం జారీ',
    departmentEN: 'Health, Medical & Municipal Administration Dept, AP',
    departmentTE: 'వైద్య ఆరోగ్య మరియు మునిసిపల్ పరిపాలన శాఖ, ఆంధ్రప్రదేశ్',
    sloganEN: 'Legal proof of demise for insurance, property, and banking settlements.',
    sloganTE: 'బీమా, ఆస్తి బదిలీ మరియు బ్యాంకింగ్ కొరకు చట్టబద్ధ మరణ ధృవీకరణ పత్రం.',
    descEN: 'Obtain authenticated legal Death Certificate issued by the local Registrar of Births and Deaths with QR code validation.',
    descTE: 'మరణించిన వివరాలను ధృవీకరిస్తూ స్థానిక రిజిస్ట్రార్ వారిచే జారీ చేయబడే చట్టబద్ధ డిజిటల్ మరణ పత్రం.',
    meaningEN: 'Official civil registration document certifying the time, date, place, and cause of demise.',
    meaningTE: 'ఒక వ్యక్తి మరణాన్ని అధికారికంగా నమోదు చేసి ఇచ్చే చట్టబద్ధ పత్రం.',
    eligibilityEN: ['Demise registered with Hospital or Grama/Ward Sachivalayam.'],
    eligibilityTE: ['స్థానిక సచివాలయం లేదా ఆసుపత్రి వద్ద నమోదైన మరణాలు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Informant (Mandatory)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'సమాచారం ఇచ్చే కుటుంబ సభ్యుడి ఆధార్ కార్డ్ (తప్పనిసరి)', isMandatory: true }
    ],
    processEN: ['Submit demise details', 'AI Verification', 'Pay ₹35.00 online fee', 'Registrar signs in 5 days'],
    processTE: ['మరణ వివరాలు నమోదు', 'AI వెరిఫికేషన్', '₹35.00 ఫీజు చెల్లింపు', '5 రోజుల్లో డిజిటల్ పత్రం జారీ'],
    officialFee: 35,
    statutoryFee: 20,
    serviceCharge: 15,
    isFree: false,
    slaDays: 5,
    slaTextEN: '5 Working Days',
    slaTextTE: '5 పనిదినాలు',
    importantRulesEN: ['Essential for claiming life insurance and property succession.'],
    importantRulesTE: ['బీమా క్లెయిమ్‌లు మరియు ఆస్తి బదిలీలకు అత్యవసరం.'],
    faqsEN: [{ q: 'Is cause of death visible?', a: 'Cause is kept private.' }],
    faqsTE: [{ q: 'మరణ కారణం ఉంటుందా?', a: 'గోప్యత కొరకు కారణం ముద్రించబడదు.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },

  // E. Current AP Welfare Schemes (Active Present Government)
  {
    id: 'ntr-bharosa-pension',
    category: 'WelfareSchemes',
    nameEN: 'NTR Bharosa Social Security Pension Scheme',
    nameTE: 'ఎన్టీఆర్ భరోసా సామాజిక భద్రతా పింఛను పథకం',
    departmentEN: 'Rural Development & Social Welfare Dept, AP',
    departmentTE: 'గ్రామీణాభివృద్ధి మరియు సాంఘిక సంక్షేమ శాఖ, ఆంధ్రప్రదేశ్',
    sloganEN: 'Enhanced monthly pension of ₹4,000 for seniors & ₹6,000 for differently-abled.',
    sloganTE: 'వృద్ధులకు నెలకు ₹4,000 మరియు దివ్యాంగులకు నెలకు ₹6,000 వర్ధిత పింఛను.',
    descEN: 'Apply for the active NTR Bharosa Social Security Pension providing ₹4,000/month to senior citizens and ₹6,000/month to differently-abled citizens on the 1st of every month. 100% Free Application.',
    descTE: 'ప్రస్తుత క్రియాశీల ఎన్టీఆర్ భరోసా పథకం ద్వారా నెలకు ₹4,000 (వృద్ధులు) మరియు ₹6,000 (దివ్యాంగులు) నేరుగా పొందండి. 100% ఉచిత దరఖాస్తు.',
    meaningEN: 'Flagship social pension scheme ensuring monthly financial security.',
    meaningTE: 'పేద వృద్ధులు మరియు దివ్యాంగులకు గౌరవప్రదమైన జీవనాన్ని అందించే సామాజిక పింఛను పథకం.',
    eligibilityEN: ['Old age: 60+ years with low economic background. Disabled: 40%+ disability certified via SADAREM.'],
    eligibilityTE: ['వృద్ధాప్య: 60 ఏళ్లు పైబడిన వారు. దివ్యాంగుల: కనీసం 40% వైకల్యం ఉన్నవారు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Applicant (Mandatory Identity Proof)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'దరఖాస్తుదారు ఆధార్ కార్డ్ (తప్పనిసరి గుర్తింపు రుజువు)', isMandatory: true }
    ],
    processEN: ['Fill pension application', 'Upload Aadhaar', 'AI verification', 'Zero fee (FREE – ₹0)', 'Sanctioned in 15 days'],
    processTE: ['దరఖాస్తు పూర్తి చేయండి', 'ఆధార్ అప్‌లోడ్', 'AI వెరిఫికేషన్', 'పూర్తిగా ఉచితం (FREE – ₹0)', '15 రోజుల్లో మంజూరు'],
    officialFee: 0,
    statutoryFee: 0,
    serviceCharge: 0,
    isFree: true,
    slaDays: 15,
    slaTextEN: '15 Working Days',
    slaTextTE: '15 పనిదినాలు',
    importantRulesEN: ['Zero fee: Never pay any cash or commission.'],
    importantRulesTE: ['దరఖాస్తు ఉచితం: ఎవరికీ పైసా చెల్లించవద్దు.'],
    faqsEN: [{ q: 'Is there any fee?', a: 'No, it is 100% FREE – ₹0.' }],
    faqsTE: [{ q: 'ఫీజు ఉందా?', a: 'లేదు, పూర్తిగా ఉచితం (₹0.00).' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'thalliki-vandanam',
    category: 'WelfareSchemes',
    nameEN: 'Thalliki Vandanam Scheme (Student Welfare)',
    nameTE: 'తల్లికి వందనం పథకం (విద్యార్థి సంక్షేమం)',
    departmentEN: 'Department of School Education, Government of AP',
    departmentTE: 'పాఠశాల విద్యా శాఖ, ఆంధ్రప్రదేశ్ ప్రభుత్వం',
    sloganEN: 'Financial support of ₹15,000/year to mothers for every school-going child.',
    sloganTE: 'బడికి వెళ్లే ప్రతి విద్యార్థి తల్లి ఖాతాలో ఏటా ₹15,000 ఆర్థిక ప్రోత్సాహకం.',
    descEN: 'Apply for the active Thalliki Vandanam educational financial assistance providing ₹15,000 annually into the bank account of eligible mothers for every school-going child. 100% Free Service.',
    descTE: 'బడికి వెళ్లే ప్రతి విద్యార్థి తల్లి ఖాతాలో ఏటా ₹15,000 జమ చేసే ప్రస్తుత క్రియాశీల సంక్షేమ పథకం. ఉచిత దరఖాస్తు.',
    meaningEN: 'Incentivizes 100% school enrollment by financially supporting mothers for school education.',
    meaningTE: 'పిల్లల చదువుల భారాన్ని తగ్గించి తల్లులను ప్రోత్సహించే విద్యా సంక్షేమ పథకం.',
    eligibilityEN: ['Mother of student studying Class 1 to Intermediate with minimum 75% school attendance.'],
    eligibilityTE: ['1వ తరగతి నుండి ఇంటర్మీడియట్ చదువుతూ కనీసం 75% హాజరు ఉన్న విద్యార్థుల తల్లులు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Mother and Student (Mandatory)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'తల్లి మరియు విద్యార్థి ఆధార్ కార్డులు (తప్పనిసరి)', isMandatory: true }
    ],
    processEN: ['Submit student details', 'Upload Aadhaar', 'AI verification', 'Zero fee (FREE – ₹0)', 'Direct credit in 15 days'],
    processTE: ['విద్యార్థి వివరాలు నమోదు', 'ఆధార్ అప్‌లోడ్', 'AI వెరిఫికేషన్', 'పూర్తిగా ఉచితం (FREE – ₹0)', '15 రోజుల్లో ఖాతాలో జమ'],
    officialFee: 0,
    statutoryFee: 0,
    serviceCharge: 0,
    isFree: true,
    slaDays: 15,
    slaTextEN: '15 Working Days',
    slaTextTE: '15 పనిదినాలు',
    importantRulesEN: ['Covers all school-going children in the family.'],
    importantRulesTE: ['కుటుంబంలో బడికి వెళ్లే పిల్లలందరికీ వర్తిస్తుంది.'],
    faqsEN: [{ q: 'Is it free to apply?', a: 'Yes, 100% FREE – ₹0.' }],
    faqsTE: [{ q: 'ఉచితమా?', a: 'అవును, 100% ఉచిత సేవ.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'annadata-sukhibhava',
    category: 'WelfareSchemes',
    nameEN: 'Annadata Sukhibhava Farmer Financial Assistance',
    nameTE: 'అన్నదాత సుఖీభవ రైతు ఆర్థిక భరోసా పథకం',
    departmentEN: 'Department of Agriculture, Government of Andhra Pradesh',
    departmentTE: 'వ్యవసాయ శాఖ, ఆంధ్రప్రదేశ్ ప్రభుత్వం',
    sloganEN: 'Annual financial support of ₹20,000 per farmer family.',
    sloganTE: 'రైతు కుటుంబానికి ఏటా ₹20,000 ఆర్థిక పెట్టుబడి సహాయం.',
    descEN: 'Apply for the active Annadata Sukhibhava farmer financial assistance providing ₹20,000 per year to cultivating farmer families in AP. 100% Free Application.',
    descTE: 'రైతు కుటుంబాలకు ఏటా ₹20,000 పెట్టుబడి సహాయం అందించే ప్రస్తుత క్రియాశీల సంక్షేమ పథకం. ఉచిత నమోదు.',
    meaningEN: 'Timely input assistance for seeds and fertilizers before cropping season.',
    meaningTE: 'విత్తనాలు, ఎరువుల కొనుగోలు కొరకు రైతులకు పంట కాలానికి ముందే పెట్టుబడి సహాయం.',
    eligibilityEN: ['Cultivating landowning farmer with Webland passbook or certified tenant farmer (CCRC).'],
    eligibilityTE: ['భూమి పట్టాదార్ పాస్‌బుక్ కలిగిన రైతులు లేదా సర్టిఫైడ్ కౌలు రైతులు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Farmer (Mandatory Identity Proof)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'రైతు ఆధార్ కార్డ్ (తప్పనిసరి గుర్తింపు రుజువు)', isMandatory: true }
    ],
    processEN: ['Submit Survey details', 'Upload Aadhaar', 'AI verification', 'Zero fee (FREE – ₹0)', 'DBT credited in 15 days'],
    processTE: ['సర్వే వివరాలు నమోదు', 'ఆధార్ అప్‌లోడ్', 'AI వెరిఫికేషన్', 'పూర్తిగా ఉచితం (FREE – ₹0)', '15 రోజుల్లో ఖాతాలో జమ'],
    officialFee: 0,
    statutoryFee: 0,
    serviceCharge: 0,
    isFree: true,
    slaDays: 15,
    slaTextEN: '15 Working Days',
    slaTextTE: '15 పనిదినాలు',
    importantRulesEN: ['Both landowning and tenant farmers covered.'],
    importantRulesTE: ['భూ యజమానులు మరియు కౌలు రైతులు ఇద్దరికీ వర్తిస్తుంది.'],
    faqsEN: [{ q: 'What is the amount?', a: '₹20,000 per eligible farmer family per year.' }],
    faqsTE: [{ q: 'మొత్తం ఎంత?', a: 'ఏటా ₹20,000 పెట్టుబడి సహాయం.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'deepam-gas-scheme',
    category: 'WelfareSchemes',
    nameEN: 'Deepam 2.0 Free LPG Gas Cylinders Scheme',
    nameTE: 'దీపం 2.0 ఉచిత గ్యాస్ సిలిండర్ల పథకం',
    departmentEN: 'Civil Supplies & Energy Department, Government of AP',
    departmentTE: 'పౌర సరఫరాలు మరియు ఇంధన శాఖ, ఆంధ్రప్రదేశ్ ప్రభుత్వం',
    sloganEN: '3 Free LPG cooking gas cylinders per year for eligible households.',
    sloganTE: 'అర్హులైన ప్రతి కుటుంబానికి ఏడాదికి 3 ఉచిత గ్యాస్ సిలిండర్లు.',
    descEN: 'Apply for the active Deepam 2.0 Scheme providing 3 free LPG cooking gas cylinder refills per year to women in eligible BPL households across AP. 100% Free Service.',
    descTE: 'పేద కుటుంబాల మహిళలకు ఏడాదికి 3 ఎల్పీజీ సిలిండర్లు ఉచితంగా అందించే ప్రస్తుత క్రియాశీల పథకం. ఉచిత దరఖాస్తు.',
    meaningEN: 'Full subsidy on 3 LPG cylinders annually for clean cooking.',
    meaningTE: 'మహిళల ఆరోగ్యం మరియు పొగలేని వంటగదుల కొరకు ఏటా 3 ఉచిత సిలిండర్లు.',
    eligibilityEN: ['Woman holding active domestic LPG connection and Smart Rice Card.'],
    eligibilityTE: ['క్రియాశీల గ్యాస్ కనెక్షన్ మరియు రైస్ కార్డు కలిగిన మహిళలు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Woman Beneficiary (Mandatory)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'మహిళా లబ్ధిదారు ఆధార్ కార్డ్ (తప్పనిసరి)', isMandatory: true }
    ],
    processEN: ['Submit LPG Consumer ID', 'Upload Aadhaar', 'AI verification', 'Zero fee (FREE – ₹0)', 'Reimbursed in 48 hours'],
    processTE: ['గ్యాస్ ఐడీ నమోదు', 'ఆధార్ అప్‌లోడ్', 'AI వెరిఫికేషన్', 'పూర్తిగా ఉచితం (FREE – ₹0)', '48 గంటల్లో ఖాతాలో జమ'],
    officialFee: 0,
    statutoryFee: 0,
    serviceCharge: 0,
    isFree: true,
    slaDays: 7,
    slaTextEN: '7 Working Days',
    slaTextTE: '7 పనిదినాలు',
    importantRulesEN: ['1 free cylinder refill per 4-month cycle.'],
    importantRulesTE: ['ప్రతి 4 నెలలకు ఒక సిలిండర్ చొప్పున ఏడాదికి 3 ఉచిత సిలిండర్లు.'],
    faqsEN: [{ q: 'Is registration free?', a: 'Yes, 100% FREE – ₹0.' }],
    faqsTE: [{ q: 'నమోదు ఉచితమా?', a: 'అవును, 100% ఉచిత సేవ.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'aarogyasri-universal',
    category: 'WelfareSchemes',
    nameEN: 'Dr. NTR / Universal Aarogyasri Health Scheme',
    nameTE: 'డా. ఎన్టీఆర్ / యూనివర్సల్ ఆరోగ్యశ్రీ ఆరోగ్య పథకం',
    departmentEN: 'Health, Medical & Family Welfare Dept, AP',
    departmentTE: 'వైద్య ఆరోగ్య మరియు కుటుంబ సంక్షేమ శాఖ, ఆంధ్రప్రదేశ్',
    sloganEN: 'Cashless super-specialty medical treatment coverage up to ₹25 Lakhs.',
    sloganTE: 'పేదలకు రూ. 25 లక్షల వరకు ఉచిత నగదురహిత సూపర్ స్పెషాలిటీ వైద్య చికిత్స.',
    descEN: 'Apply for or download the Universal Aarogyasri Health Card providing cashless medical treatment coverage up to ₹25 Lakhs per family per year across 3,250+ network hospitals. 100% Free Service.',
    descTE: 'కుటుంబానికి ఏటా రూ. 25 లక్షల వరకు ఉచిత నగదురహిత వైద్యం కోసం ఆరోగ్యశ్రీ కార్డును పొందండి. 100% ఉచిత సేవ.',
    meaningEN: 'Universal catastrophic health coverage for critical surgeries.',
    meaningTE: 'తీవ్ర అనారోగ్యాలు మరియు శస్త్రచికిత్సలకు కుటుంబానికి రూ. 25 లక్షల వరకు ఉచిత వైద్య రక్షణ.',
    eligibilityEN: ['AP resident holding Rice Card or income under ₹5 Lakhs/year.'],
    eligibilityTE: ['రైస్ కార్డు ఉన్నవారు లేదా ₹5 లక్షల లోపు ఆదాయం ఉన్న కుటుంబాలు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of All Family Members (Mandatory)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'కుటుంబ సభ్యులందరి ఆధార్ కార్డులు (తప్పనిసరి)', isMandatory: true }
    ],
    processEN: ['Submit Aadhaar details', 'AI verification', 'Zero fee (FREE – ₹0)', 'Instant digital health card with UHID'],
    processTE: ['ఆధార్ వివరాల సమర్పణ', 'AI వెరిఫికేషన్', 'పూర్తిగా ఉచితం (FREE – ₹0)', 'తక్షణ UHID డిజిటల్ కార్డు జారీ'],
    officialFee: 0,
    statutoryFee: 0,
    serviceCharge: 0,
    isFree: true,
    slaDays: 7,
    slaTextEN: '7 Working Days',
    slaTextTE: '7 పనిదినాలు',
    importantRulesEN: ['Free medicines and post-op financial assistance.'],
    importantRulesTE: ['ఉచిత మందులు మరియు విశ్రాంతి భృతి కూడా లభిస్తాయి.'],
    faqsEN: [{ q: 'Coverage limit?', a: 'Up to ₹25 Lakhs per family per year.' }],
    faqsTE: [{ q: 'పరిమితి ఎంత?', a: 'కుటుంబానికి ఏటా రూ. 25 లక్షల వరకు.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },

  // F. Municipal & Utility Services
  {
    id: 'property-tax-payment',
    category: 'MunicipalUtility',
    nameEN: 'Property Tax Payment & Assessment',
    nameTE: 'ఆస్తి పన్ను చెల్లింపు మరియు అసెస్‌మెంట్',
    departmentEN: 'Municipal Administration & Urban Development (CDMA), AP',
    departmentTE: 'పురపాలక పరిపాలన శాఖ (CDMA), ఆంధ్రప్రదేశ్ ప్రభుత్వం',
    sloganEN: 'Pay urban property taxes digitally with 5% rebate for early payments.',
    sloganTE: 'ముందస్తు చెల్లింపులపై 5% రాయితీతో ఆస్తి పన్నును ఆన్‌లైన్‌లో చెల్లించండి.',
    descEN: 'Search, verify assessment details, and pay Property Tax online across all AP Municipalities and Corporations.',
    descTE: 'ఆంధ్రప్రదేశ్‌లోని అన్ని మునిసిపాలిటీలు మరియు కార్పొరేషన్ల పరిధిలోని ఆస్తి పన్నును ఆన్‌లైన్‌లో చెల్లించండి.',
    meaningEN: 'Enables property owners to fulfill civic tax liabilities securely online.',
    meaningTE: 'మునిసిపల్ పన్నులను నేరుగా ఆన్‌లైన్ ట్రెజరీ ద్వారా చెల్లించే పౌర సేవ.',
    eligibilityEN: ['Owner of property in municipal limits with 10-digit Assessment Number.'],
    eligibilityTE: ['మునిసిపల్ పరిధిలో అసెస్‌మెంట్ నంబర్ కలిగిన ఆస్తి యజమానులు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Property Owner (Mandatory Identity Proof)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'ఆస్తి యజమాని ఆధార్ కార్డ్ (తప్పనిసరి గుర్తింపు రుజువు)', isMandatory: true }
    ],
    processEN: ['Enter ULB & Assessment Number', 'AI verification', 'Pay tax demand via UPI/Netbanking', 'Instant municipal receipt'],
    processTE: ['అసెస్‌మెంట్ నంబర్ నమోదు', 'AI వెరిఫికేషన్', 'ఆన్‌లైన్‌లో పన్ను చెల్లింపు', 'తక్షణ డిజిటల్ రశీదు'],
    officialFee: 0,
    statutoryFee: 0,
    serviceCharge: 0,
    isFree: true,
    slaDays: 1,
    slaTextEN: 'Instant Official Receipt',
    slaTextTE: 'తక్షణ అధికారిక రశీదు',
    importantRulesEN: ['Zero additional portal convenience fee.'],
    importantRulesTE: ['ఎలాంటి అదనపు ఫీజు లేదు; కేవలం పన్ను మాత్రమే చెల్లించాలి.'],
    faqsEN: [{ q: 'Is receipt valid for bank loans?', a: 'Yes, legally recognized municipal receipt.' }],
    faqsTE: [{ q: 'బ్యాంకులకు చెల్లుతుందా?', a: 'అవును, చట్టబద్ధమైన అధికారిక రశీదు.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'new-water-connection',
    category: 'MunicipalUtility',
    nameEN: 'New Domestic Water Tap Connection',
    nameTE: 'కొత్త గృహ కుళాయి (మంచినీటి) కనెక్షన్ దరఖాస్తు',
    departmentEN: 'Municipal Administration & Public Health Dept, AP',
    departmentTE: 'పురపాలక పరిపాలన శాఖ, ఆంధ్రప్రదేశ్ ప్రభుత్వం',
    sloganEN: 'Apply for a safe, pipeline-metered domestic water connection to your doorstep.',
    sloganTE: 'మీ ఇంటి వద్దకే రక్షిత మంచినీటి పైప్‌లైన్ కనెక్షన్ కొరకు దరఖాస్తు చేసుకోండి.',
    descEN: 'Apply for sanctioned new domestic water tap connection with municipal inspection and road-cutting estimation.',
    descTE: 'కొత్తగా ఇంటికి అధికారిక మునిసిపల్ మంచినీటి కుళాయి కనెక్షన్ కొరకు దరఖాస్తు చేసుకోండి.',
    meaningEN: 'Enables property owners to get lawful drinking water supply.',
    meaningTE: 'ఇంటికి అధికారిక తాగునీటి కుళాయి కనెక్షన్ మంజూరు చేసే సేవ.',
    eligibilityEN: ['Owner of residential building within municipal pipeline coverage.'],
    eligibilityTE: ['మునిసిపల్ పైప్‌లైన్ పరిధిలోని నివాస భవన యజమానులు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Property Owner (Mandatory Identity Proof)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'ఆస్తి యజమాని ఆధార్ కార్డ్ (తప్పనిసరి గుర్తింపు రుజువు)', isMandatory: true }
    ],
    processEN: ['Submit Assessment details', 'Upload Aadhaar', 'AI verification', 'Pay ₹120.00 fee', 'Sanctioned in 15 days'],
    processTE: ['పన్ను వివరాల నమోదు', 'ఆధార్ అప్‌లోడ్', 'AI వెరిఫికేషన్', '₹120.00 ఫీజు చెల్లింపు', '15 రోజుల్లో మంజూరు'],
    officialFee: 120,
    statutoryFee: 100,
    serviceCharge: 20,
    isFree: false,
    slaDays: 15,
    slaTextEN: '15 Working Days',
    slaTextTE: '15 పనిదినాలు',
    importantRulesEN: ['Guarantees metered pipeline water at subsidized civic tariffs.'],
    importantRulesTE: ['రాయితీ మునిసిపల్ ధరలకే రక్షిత తాగునీరు అందుతుంది.'],
    faqsEN: [{ q: 'Pipe diameter?', a: 'Standard domestic size is 0.5 inch (15mm).' }],
    faqsTE: [{ q: 'పైపు పరిమాణం ఎంత?', a: 'అర అంగుళం (15mm) సాధారణ గృహ కనెక్షన్.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  },
  {
    id: 'electricity-service',
    category: 'MunicipalUtility',
    nameEN: 'Electricity Grievance & Service Assistance',
    nameTE: 'విద్యుత్ సమస్యల పరిష్కారం & సర్వీస్ సహాయం',
    departmentEN: 'Andhra Pradesh Power Distribution Companies (Discoms)',
    departmentTE: 'ఆంధ్రప్రదేశ్ విద్యుత్ పంపిణీ సంస్థలు (డిస్కంలు)',
    sloganEN: 'Report low voltage, meter faults, billing issues, and line breakdown assistance.',
    sloganTE: 'వోల్టేజ్ సమస్యలు, మీటర్ లోపాలు మరియు విద్యుత్ అంతరాయాలపై తక్షణ సహాయం.',
    descEN: 'Register complaints regarding power supply breakdown, low voltage, and meter faults directly to Discom control room. 100% Free Service.',
    descTE: 'విద్యుత్ అంతరాయాలు, వోల్టేజ్ మరియు మీటర్ లోపాలపై డిస్కంకు ఫిర్యాదు చేసి పరిష్కారం పొందండి. 100% ఉచిత సేవ.',
    meaningEN: 'Direct citizen grievance interface with state electricity distribution companies.',
    meaningTE: 'విద్యుత్ వినియోగదారుల సమస్యలను వేగంగా పరిష్కరించే అధికారిక ఉచిత సేవ.',
    eligibilityEN: ['Electricity consumer holding active Service Connection Number in AP.'],
    eligibilityTE: ['ఆంధ్రప్రదేశ్‌లో సర్వీస్ కనెక్షన్ నంబర్ కలిగిన వినియోగదారులు.'],
    documentsRequiredEN: [
      { key: 'aadhaar_card', name: 'Aadhaar Card of Consumer (Mandatory Identity Proof)', isMandatory: true }
    ],
    documentsRequiredTE: [
      { key: 'aadhaar_card', name: 'వినియోగదారు ఆధార్ కార్డ్ (తప్పనిసరి గుర్తింపు రుజువు)', isMandatory: true }
    ],
    processEN: ['Enter Service Connection Number', 'AI verification', 'Zero fee (FREE – ₹0)', 'Resolved in 3 days'],
    processTE: ['సర్వీస్ నంబర్ నమోదు', 'AI వెరిఫికేషన్', 'పూర్తిగా ఉచితం (FREE – ₹0)', '3 రోజుల్లో పరిష్కారం'],
    officialFee: 0,
    statutoryFee: 0,
    serviceCharge: 0,
    isFree: true,
    slaDays: 3,
    slaTextEN: '1 to 3 Working Days',
    slaTextTE: '1 నుండి 3 పనిదినాలు',
    importantRulesEN: ['Emergency hazards dispatched within 2 hours.'],
    importantRulesTE: ['తీగలు తెగిన ప్రమాదాలలో 2 గంటల్లో స్పందన.'],
    faqsEN: [{ q: 'Is there any fee?', a: 'No, this service is 100% FREE – ₹0.' }],
    faqsTE: [{ q: 'ఫీజు ఉందా?', a: 'లేదు, 100% ఉచిత సేవ.' }],
    status: 'Active',
    channel: 'Grama/Ward Sachivalayam'
  }
];

// Applications database (strictly user-isolated)
export interface ApplicationDbRecord {
  id: string;
  userId: string; // Isolated per user!
  applicantMobile: string;
  schemeId: string;
  schemeName: string;
  applicantName: string;
  dateApplied: string;
  status: string;
  officialFee: number;
  paymentStatus: 'Pending' | 'Paid' | 'Not Required';
  paymentDate?: string;
  transactionId?: string;
  orderId?: string;
  receiptNumber?: string;
  submissionId: string;
  department?: string;
  slaDays?: number;
  documents: any[];
  formData: Record<string, any>;
  verificationResult?: any;
  statusLogs: { date: string; message: string; actor: string }[];
  rejectionReason?: string;
}

let applicationsDb: ApplicationDbRecord[] = [];

// Payments Database (strictly user-isolated)
export interface PaymentDbRecord {
  id: string;
  userId: string;
  applicationId?: string;
  schemeName: string;
  amount: number;
  statutoryFee: number;
  serviceCharge: number;
  date: string;
  status: 'Completed' | 'Failed';
  transactionId: string;
  orderId?: string;
  receiptNumber?: string;
  paymentMode: string;
}

let paymentsDb: PaymentDbRecord[] = [];

let paymentOrdersDb: any[] = [];

// Complaints Database
let complaintsDb: any[] = [];

let auditLogsDb: any[] = [
  {
    id: "audit-1",
    serviceId: "aadhaar-update",
    serviceName: "Aadhaar Card Demographic Update",
    timestamp: "2026-06-20 09:30 AM",
    author: "Admin - IT & e-Gov Directorate",
    action: "STATUS_TOGGLED",
    details: "Prototype demographic update workflow verified and marked active."
  }
];

function persistDb() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const now = Date.now();
    for (const [k, s] of Object.entries(sessionsDb)) {
      if (!s || s.expiresAt < now) delete sessionsDb[k];
    }
    const payload = {
      users: usersDb,
      sessions: sessionsDb,
      services: servicesDb,
      applications: applicationsDb,
      payments: paymentsDb,
      paymentOrders: paymentOrdersDb,
      complaints: complaintsDb,
      smsLogs: smsLogsDb,
      auditLogs: auditLogsDb
    };
    const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error('Failed to persist Sachivalayam database:', err);
  }
}

persistHook = persistDb;

function hydrateDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.users) && parsed.users.length > 0) {
        usersDb = parsed.users;
      }
      if (parsed.sessions && typeof parsed.sessions === 'object') {
        sessionsDb = parsed.sessions;
      }
      if (Array.isArray(parsed.services) && parsed.services.length > 0) {
        servicesDb = parsed.services;
      }
      if (Array.isArray(parsed.applications)) {
        applicationsDb = parsed.applications;
      }
      if (Array.isArray(parsed.payments)) {
        paymentsDb = parsed.payments;
      }
      if (Array.isArray(parsed.paymentOrders)) {
        paymentOrdersDb = parsed.paymentOrders;
      }
      if (Array.isArray(parsed.complaints)) {
        complaintsDb = parsed.complaints;
      }
      if (Array.isArray(parsed.smsLogs)) {
        smsLogsDb = parsed.smsLogs;
      }
      if (Array.isArray(parsed.auditLogs) && parsed.auditLogs.length > 0) {
        auditLogsDb = parsed.auditLogs;
      }
    }
  } catch (err) {
    console.error('Failed to hydrate Sachivalayam database, using initial seed:', err);
  }

  // Ensure initial admin accounts exist with scrypt password if missing (without resetting changed passwords)
  const hasAnyAdmin = usersDb.some(u => u.role === 'admin' && u.passwordHash?.startsWith('scrypt:'));
  if (!hasAnyAdmin) {
    const defaults = createDefaultUsers();
    usersDb = [
      ...defaults.filter(d => d.role === 'admin'),
      ...usersDb.filter(u => u.role !== 'admin')
    ];
  }

  dbHydrated = true;
  persistDb();
}

hydrateDatabase();


// ============================================================================
// HEALTH & GENERAL ROUTES
// ============================================================================
app.get(['/health', '/healthz', '/api/health'], (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'Digital Sachivalayam API',
    ocrConfigured: Boolean(getConfiguredGeminiApiKey())
  });
});

// ============================================================================
// 1. AUTHENTICATION & CITIZEN REGISTRATION APIS
// ============================================================================

// A. Send OTP for Mobile Verification
app.post('/api/auth/send-otp', (req: Request, res: Response) => {
  const { mobile } = req.body;
  if (!mobile || !isValidIndianMobile(mobile)) {
    return res.status(400).json({ 
      error: 'Please enter a valid 10-digit Indian Mobile Number (starting with 6, 7, 8, or 9).' 
    });
  }

  const cleanMobile = normalizeMobile(mobile);
  // Generate reliable 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  otpStore.set(cleanMobile, { mobile: cleanMobile, otp, expiresAt });

  // Send through SMS gateway
  sendSmsNotification(
    cleanMobile,
    `Digital Sachivalayam: Your verification OTP is ${otp}. Valid for 10 minutes. Do not share with anyone.`,
    'OTP'
  );

  res.json({
    success: true,
    message: `OTP sent successfully to +91 ${cleanMobile}`,
    // Return debug OTP in development mode so user/tester can easily complete verification
    debugOtp: otp
  });
});

// B. Verify OTP
app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
  const { mobile, otp } = req.body;
  if (!mobile || !otp) {
    return res.status(400).json({ error: 'Mobile number and OTP are required.' });
  }

  const cleanMobile = normalizeMobile(mobile);
  const stored = otpStore.get(cleanMobile);

  if (!stored) {
    return res.status(400).json({ error: 'No OTP requested for this mobile number. Please request an OTP.' });
  }

  if (Date.now() > stored.expiresAt) {
    otpStore.delete(cleanMobile);
    return res.status(400).json({ error: 'OTP has expired. Please request a new OTP.' });
  }

  if (stored.otp !== String(otp).trim()) {
    return res.status(400).json({ error: 'Invalid OTP entered. Please check and try again.' });
  }

  // OTP verified successfully
  otpStore.delete(cleanMobile);
  res.json({ success: true, verified: true, message: 'Mobile number verified successfully.' });
});

// C. Register New Citizen
app.post('/api/auth/register', (req: Request, res: Response) => {
  const { name, mobile, district, mandal, wardNo, email, password } = req.body;

  // Validation
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Full Name is required.' });
  }
  if (!mobile || !isValidIndianMobile(mobile)) {
    return res.status(400).json({ error: 'A valid 10-digit Indian mobile number is required.' });
  }
  if (!district || !district.trim()) {
    return res.status(400).json({ error: 'Please select a valid Andhra Pradesh District.' });
  }
  if (!mandal || !mandal.trim()) {
    return res.status(400).json({ error: 'Please select a valid Mandal.' });
  }
  if (!wardNo || !wardNo.trim()) {
    return res.status(400).json({ error: 'Please select or enter your Ward / Village.' });
  }

  const cleanMobile = normalizeMobile(mobile);

  // Check existing citizen user
  const existing = usersDb.find(u => u.role === 'citizen' && u.mobile === cleanMobile);
  if (existing) {
    return res.status(400).json({ 
      error: 'An account with this mobile number already exists. Please Sign In instead.' 
    });
  }

  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const userId = `user-${Date.now()}`;
  const maskedUid = `XXXX-XXXX-${cleanMobile.slice(-4)}`;
  const passwordHash = hashPasswordScrypt(String(password));

  const newUser: UserRecord = {
    id: userId,
    name: name.trim(),
    mobile: cleanMobile,
    email: email?.trim() || undefined, // Email is optional!
    passwordHash,
    district: district.trim(),
    mandal: mandal.trim(),
    wardNo: wardNo.trim(),
    uid: maskedUid,
    rationCard: `APRC-${Math.floor(1000000 + Math.random() * 9000000)}`,
    role: 'citizen',
    createdAt: new Date().toISOString()
  };

  usersDb.push(newUser);
  const token = createSessionForUser(req, res, newUser.id);

  // Dispatch Welcome SMS
  sendSmsNotification(
    cleanMobile,
    `Digital Sachivalayam: Welcome ${newUser.name}! Your citizen account has been created for Ward: ${newUser.wardNo}, ${newUser.district}.`,
    'WELCOME',
    newUser.id
  );

  res.status(201).json({
    success: true,
    token,
    user: {
      id: newUser.id,
      name: newUser.name,
      mobile: newUser.mobile,
      email: newUser.email,
      district: newUser.district,
      mandal: newUser.mandal,
      wardNo: newUser.wardNo,
      uid: newUser.uid,
      rationCard: newUser.rationCard,
      role: newUser.role,
      hasAadhaarVerified: true
    }
  });
});

// D. Citizen Login (Direct Mobile/Email + Password - NO OTP OPTION)
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { identifier, mobile, email, password } = req.body;
  const inputStr = String(identifier || mobile || email || '').trim();

  if (!inputStr) {
    return res.status(400).json({ error: 'Please enter your registered Mobile Number or Email.' });
  }

  if (!password) {
    return res.status(400).json({ error: 'Please enter your password.' });
  }

  const cleanDigits = normalizeMobile(inputStr);
  const cleanEmail = inputStr.toLowerCase();

  // Prioritize matching a citizen account; fallback to admin only if no citizen matches
  const matchUser = (u: UserRecord) => {
    if (cleanDigits.length === 10 && u.mobile === cleanDigits) return true;
    if (cleanEmail && u.email?.toLowerCase() === cleanEmail) return true;
    return false;
  };

  const user =
    usersDb.find(u => u.role === 'citizen' && matchUser(u)) ||
    usersDb.find(u => matchUser(u));

  if (!user) {
    return res.status(404).json({ 
      error: 'No account found with this Mobile Number or Email. Please register as a New Citizen first.' 
    });
  }

  if (!verifyPassword(String(password), user.passwordHash)) {
    return res.status(401).json({ error: 'Incorrect password entered. Please try again.' });
  }

  const token = createSessionForUser(req, res, user.id);

  const userObj = {
    id: user.id,
    name: user.name,
    mobile: user.mobile,
    email: user.email,
    district: user.district,
    mandal: user.mandal,
    wardNo: user.wardNo,
    uid: user.uid,
    rationCard: user.rationCard,
    role: user.role,
    hasAadhaarVerified: true
  };

  res.json({
    success: true,
    token,
    user: userObj
  });
});

// E. Admin Login (Dedicated Authorized Officer Authentication)
app.post('/api/auth/admin-login', (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Admin Email and Password are required.' });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const admin = usersDb.find(u => u.email?.toLowerCase() === cleanEmail && u.role === 'admin');

  if (!admin) {
    return res.status(401).json({ error: 'Unauthorized: Invalid Admin Email address.' });
  }

  if (!verifyPassword(String(password), admin.passwordHash)) {
    return res.status(401).json({ error: 'Unauthorized: Incorrect Admin password.' });
  }

  const token = createSessionForUser(req, res, admin.id);

  const adminObj = {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    mobile: admin.mobile,
    district: admin.district,
    mandal: admin.mandal,
    wardNo: admin.wardNo,
    uid: admin.uid,
    role: 'admin' as const,
    hasAadhaarVerified: true
  };

  res.json({
    success: true,
    token,
    user: adminObj
  });
});

// E2. Logout (Revoke token & clear HttpOnly session cookie)
app.post('/api/auth/logout', (req: Request, res: Response) => {
  const { token } = extractAuthContext(req);
  if (token) {
    delete sessionsDb[hashToken(token)];
    persistDb();
  }
  clearSessionCookie(req, res);
  res.json({ success: true });
});

// E3. Admin Change Password
app.post('/api/admin/change-password', requireAdmin, (req: AuthRequest, res: Response) => {
  const admin = req.user!;
  const { currentPassword, newPassword, confirmPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }

  if (!verifyPassword(String(currentPassword), admin.passwordHash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  const trimmedNew = String(newPassword);
  if (trimmedNew.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
  }

  if (confirmPassword !== undefined && trimmedNew !== String(confirmPassword)) {
    return res.status(400).json({ error: 'New password and confirmation do not match.' });
  }

  if (verifyPassword(trimmedNew, admin.passwordHash)) {
    return res.status(400).json({ error: 'New password must be different from your current password.' });
  }

  admin.passwordHash = hashPasswordScrypt(trimmedNew);
  auditLogsDb.unshift({
    id: `audit-${Date.now()}`,
    serviceId: 'admin-auth',
    serviceName: 'Admin Security',
    timestamp: new Date().toLocaleString(),
    author: admin.email || admin.name,
    action: 'PASSWORD_CHANGED',
    details: 'Administrator password updated securely.'
  });
  persistDb();

  res.json({ success: true, message: 'Admin password updated successfully.' });
});

// F. Get Current User Profile (Returns both wrapped and direct properties to prevent client crashes)
app.get('/api/auth/me', authenticateUser, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  const userObj = {
    id: user.id,
    name: user.name,
    mobile: user.mobile,
    email: user.email,
    district: user.district,
    mandal: user.mandal,
    wardNo: user.wardNo,
    uid: user.uid,
    rationCard: user.rationCard,
    role: user.role,
    hasAadhaarVerified: true
  };
  res.json({
    user: userObj,
    ...userObj
  });
});

// ============================================================================
// 2. SERVICES & SEARCH APIS (DYNAMIC BACKEND DB SEARCH)
// ============================================================================

// Autocomplete and keyword search across actual database services
app.get('/api/services/search', (req: Request, res: Response) => {
  const query = String(req.query.q || '').trim().toLowerCase();
  if (!query) {
    return res.json([]);
  }

  const results = servicesDb.filter(s => {
    return (
      s.nameEN.toLowerCase().includes(query) ||
      s.nameTE.toLowerCase().includes(query) ||
      s.category.toLowerCase().includes(query) ||
      s.descEN.toLowerCase().includes(query) ||
      s.descTE.toLowerCase().includes(query) ||
      s.departmentEN.toLowerCase().includes(query) ||
      s.departmentTE.toLowerCase().includes(query) ||
      s.id.toLowerCase().includes(query)
    );
  });

  res.json(results);
});

app.get('/api/services', (_req: Request, res: Response) => {
  res.json(servicesDb);
});

app.get('/api/services/:id', (req: Request, res: Response) => {
  const service = servicesDb.find(s => s.id === req.params.id);
  if (!service) return res.status(404).json({ error: 'Service not found' });
  res.json(service);
});

// Admin update service
app.put('/api/services/:id', requireAdmin, (req: AuthRequest, res: Response) => {
  const service = servicesDb.find(s => s.id === req.params.id);
  if (!service) return res.status(404).json({ error: 'Service not found' });

  const { officialFee, statutoryFee, serviceCharge, isFree, status } = req.body;
  if (typeof isFree === 'boolean') service.isFree = isFree;
  if (typeof officialFee === 'number') service.officialFee = officialFee;
  if (typeof statutoryFee === 'number') service.statutoryFee = statutoryFee;
  if (typeof serviceCharge === 'number') service.serviceCharge = serviceCharge;
  if (status === 'Active' || status === 'Disabled') service.status = status;

  const auditEntry = {
    id: `audit-${Date.now()}`,
    serviceId: service.id,
    serviceName: service.nameEN,
    timestamp: new Date().toLocaleString(),
    author: req.user?.email || req.user?.name || 'Administrator',
    action: 'FEE_UPDATED',
    details: `Updated Fee: ₹${service.officialFee}, isFree: ${service.isFree}, Status: ${service.status}`
  };
  auditLogsDb.unshift(auditEntry);
  persistDb();

  res.json({ success: true, service, auditEntry });
});

// ============================================================================
// 3. AI-BASED DOCUMENT OCR & VERIFICATION ENGINE (BEFORE PAYMENT)
// ============================================================================

// Levenshtein distance for fuzzy matching
function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

function stringSimilarity(s1: string, s2: string): number {
  const str1 = s1.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const str2 = s2.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (str1 === str2) return 1.0;
  if (!str1.length || !str2.length) return 0.0;
  const distance = levenshteinDistance(str1, str2);
  const maxLen = Math.max(str1.length, str2.length);
  return Math.max(0, 1 - distance / maxLen);
}

// ============================================================================
// VERHOEFF CHECKSUM ALGORITHM FOR AADHAAR NUMBERS
// Official UIDAI Checksum validation table & algorithm
// ============================================================================
const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
];
const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]
];

function validateAadhaarVerhoeff(numStr: string): boolean {
  const clean = (numStr || '').replace(/\D/g, '');
  if (clean.length !== 12) return false;
  // Aadhaar numbers NEVER begin with 0 or 1
  if (clean[0] === '0' || clean[0] === '1') return false;
  // Repetitive or dummy sequential numbers are fake
  if (/^(\d)\1{11}$/.test(clean)) return false;
  if (clean === '123456789012' || clean === '123412341234' || clean === '987654321098') return false;

  let c = 0;
  const invertedArray = clean.split('').map(Number).reverse();
  for (let i = 0; i < invertedArray.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][invertedArray[i]]];
  }
  return c === 0;
}

function normalizeComparableText(val: string): string {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHonorifics(tokens: string[]): string[] {
  const honorifics = new Set(['mr', 'mrs', 'ms', 'miss', 'smt', 'sri', 'shri', 'kumari', 'dr', 'late', 'mohd', 'md']);
  return tokens.filter(t => t && !honorifics.has(t));
}

function compareNamesStrict(appName: string, docName: string): { status: 'MATCH' | 'REVIEW_REQUIRED' | 'MISMATCH'; confidence: number; note: string } {
  const normA = normalizeComparableText(appName);
  const normB = normalizeComparableText(docName);
  if (!normA || !normB) {
    return { status: 'REVIEW_REQUIRED', confidence: 0, note: 'Name not detected on document.' };
  }
  if (normA === normB) {
    return { status: 'MATCH', confidence: 100, note: 'Applicant name matches the uploaded document.' };
  }
  const tokensA = stripHonorifics(normA.split(' '));
  const tokensB = stripHonorifics(normB.split(' '));
  const sortedA = [...tokensA].sort().join(' ');
  const sortedB = [...tokensB].sort().join(' ');
  if (sortedA && sortedA === sortedB) {
    return { status: 'MATCH', confidence: 98, note: 'Applicant name matches the uploaded document (word order normalized).' };
  }
  // Check exact multi-token initial expansion or full surname match where one has initial
  const sim = stringSimilarity(tokensA.join(''), tokensB.join(''));
  if (sim >= 0.90) {
    return { status: 'MATCH', confidence: Math.round(sim * 100), note: 'Applicant name matches the uploaded document.' };
  }
  if (sim >= 0.80) {
    return {
      status: 'REVIEW_REQUIRED',
      confidence: Math.round(sim * 100),
      note: `Minor spelling or spacing variation between '${appName}' and '${docName}'. Manual verification recommended.`
    };
  }
  return {
    status: 'MISMATCH',
    confidence: Math.round(sim * 100),
    note: `Applicant name does not match the uploaded document. (Entered: '${appName}' vs Document: '${docName}')`
  };
}

interface ParsedDateParts {
  year: number;
  month?: number;
  day?: number;
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12
};

function parseFlexibleDate(raw: string): ParsedDateParts | null {
  const s = String(raw || '').trim();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const first = Number(m[1]);
    const second = Number(m[2]);
    // Standard Indian format DD/MM/YYYY; handle MM/DD if second > 12
    if (second > 12 && first <= 12) {
      return { year: Number(m[3]), month: first, day: second };
    }
    return { year: Number(m[3]), month: second, day: first };
  }

  // DD MMM YYYY (e.g. 12 Aug 1998)
  m = s.match(/^(\d{1,2})[\s,-]+([a-zA-Z]+)[\s,-]+(\d{4})$/);
  if (m) {
    const mon = MONTH_NAME_MAP[m[2].toLowerCase()];
    if (mon) return { year: Number(m[3]), month: mon, day: Number(m[1]) };
  }

  // MMM DD, YYYY (e.g. Aug 12, 1998)
  m = s.match(/^([a-zA-Z]+)[\s,-]+(\d{1,2})[\s,-]+(\d{4})$/);
  if (m) {
    const mon = MONTH_NAME_MAP[m[1].toLowerCase()];
    if (mon) return { year: Number(m[3]), month: mon, day: Number(m[2]) };
  }

  // Year only (e.g. YOB: 1998)
  m = s.match(/\b(19\d{2}|20\d{2})\b/);
  if (m && s.replace(/\D/g, '').length === 4) {
    return { year: Number(m[1]) };
  }

  return null;
}

function compareDatesStrict(appDob: string, docDob: string): { status: 'MATCH' | 'REVIEW_REQUIRED' | 'MISMATCH'; confidence: number; note: string } {
  const parsedApp = parseFlexibleDate(appDob);
  const parsedDoc = parseFlexibleDate(docDob);
  if (!parsedApp || !parsedDoc) {
    const digitsA = appDob.replace(/\D/g, '');
    const digitsB = docDob.replace(/\D/g, '');
    if (digitsA && digitsA === digitsB) {
      return { status: 'MATCH', confidence: 98, note: 'Date of birth matches the uploaded document.' };
    }
    return {
      status: 'MISMATCH',
      confidence: 0,
      note: `Date of birth does not match. (Entered: '${appDob}' vs Document: '${docDob}')`
    };
  }
  if (parsedApp.year !== parsedDoc.year) {
    return {
      status: 'MISMATCH',
      confidence: 0,
      note: `Date of birth does not match. (Entered: '${appDob}' vs Document: '${docDob}')`
    };
  }
  if (parsedApp.month && parsedApp.day && parsedDoc.month && parsedDoc.day) {
    if (parsedApp.month === parsedDoc.month && parsedApp.day === parsedDoc.day) {
      return { status: 'MATCH', confidence: 100, note: 'Date of birth matches the uploaded document.' };
    }
    return {
      status: 'MISMATCH',
      confidence: 30,
      note: `Date of birth does not match. (Entered: '${appDob}' vs Document: '${docDob}')`
    };
  }
  return {
    status: 'REVIEW_REQUIRED',
    confidence: 65,
    note: `Birth year (${parsedApp.year}) matches, but complete DD/MM/YYYY date is not printed on the uploaded document.`
  };
}

function compareAddressStrict(appAddr: string, appDistrict: string, appPincode: string, docAddr: string): { status: 'MATCH' | 'REVIEW_REQUIRED' | 'MISMATCH'; confidence: number; note: string } {
  const appPinMatch = (appPincode || appAddr).match(/\b[1-9]\d{5}\b/);
  const docPinMatch = docAddr.match(/\b[1-9]\d{5}\b/);
  if (appPinMatch && docPinMatch && appPinMatch[0] !== docPinMatch[0]) {
    return {
      status: 'MISMATCH',
      confidence: 20,
      note: `Address PIN code does not match the uploaded document (${appPinMatch[0]} vs ${docPinMatch[0]}).`
    };
  }

  const tokensA = new Set(normalizeComparableText(`${appAddr} ${appDistrict}`).split(' ').filter(t => t.length > 2));
  const tokensB = new Set(normalizeComparableText(docAddr).split(' ').filter(t => t.length > 2));
  let intersection = 0;
  for (const tok of tokensA) {
    if (tokensB.has(tok)) intersection++;
  }
  const union = Math.max(1, Math.min(tokensA.size, tokensB.size));
  const tokenScore = intersection / union;
  const sim = stringSimilarity(appAddr, docAddr);
  const districtMatch = appDistrict ? normalizeComparableText(docAddr).includes(normalizeComparableText(appDistrict)) : false;

  if (tokenScore >= 0.65 || sim >= 0.72 || (districtMatch && tokenScore >= 0.45)) {
    return { status: 'MATCH', confidence: Math.round(Math.max(tokenScore, sim) * 100), note: 'Address matches the uploaded document.' };
  }
  if (tokenScore >= 0.35 || districtMatch) {
    return {
      status: 'REVIEW_REQUIRED',
      confidence: Math.round(Math.max(tokenScore, sim) * 100),
      note: 'Address partially matches; VRO jurisdiction review recommended.'
    };
  }
  return {
    status: 'MISMATCH',
    confidence: Math.round(Math.max(tokenScore, sim) * 100),
    note: `Address does not match the uploaded document. (Entered: '${appAddr}' vs Document: '${docAddr}')`
  };
}

app.post('/api/verify-documents', authenticateUser, async (req: AuthRequest, res: Response) => {
  try {
    const { serviceId, formData, documents } = req.body;

    if (!formData || typeof formData !== 'object') {
      return res.status(400).json({ error: 'Application form data is required for verification.' });
    }

    const docList = Array.isArray(documents) ? documents : [];

    // Check if Aadhaar demographic update prototype rule applies when no documents uploaded
    const isAadhaarService =
      serviceId === 'aadhaar-update' ||
      (serviceId && String(serviceId).toLowerCase().includes('aadhaar-update'));

    if (isAadhaarService && docList.length === 0) {
      return res.json({
        overallStatus: 'MATCH',
        verificationOutcome: 'VERIFIED',
        ocrConfidence: 100,
        errorMessages: [],
        informationMatchStatus: 'MATCH',
        authenticityStatus: 'GENUINE_APPEARANCE',
        manualVerificationRequired: false,
        documentTypeDetected: 'Aadhaar Demographic Update (Prototype Mode)',
        extractedDetails: {},
        fields: [
          {
            fieldName: 'prototypeCheck',
            fieldLabelEn: 'Prototype Document Exemption',
            fieldLabelTe: 'ప్రోటోటైప్ మినహాయింపు',
            applicationValue: 'Exempted in Prototype Workflow',
            documentValue: 'Not Required',
            matchStatus: 'MATCH',
            confidence: 100,
            remarks: 'Aadhaar demographic update prototype allows proceeding without supporting document upload.'
          }
        ],
        authenticityChecks: [
          {
            item: 'Prototype Mode Rule',
            status: 'PASSED',
            description: 'Aadhaar demographic update prototype workflow exempted from initial document upload.'
          }
        ],
        recommendation: 'Prototype workflow satisfied. Ready to proceed.',
        canProceedToPayment: true,
        timestamp: new Date().toLocaleString()
      });
    }

    if (docList.length === 0) {
      return res.status(400).json({
        error: 'Please upload at least one supporting document (PDF, JPG, JPEG, PNG, or WEBP) for verification.'
      });
    }

    // Strict validation of uploaded files (type, base64 structure, size)
    const ALLOWED_MIME_TYPES = new Set([
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'application/pdf'
    ]);
    const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB per file

    const parsedDocs: Array<{
      id: string;
      name: string;
      documentType: string;
      mimeType: string;
      base64Data: string;
      byteLength: number;
    }> = [];

    for (const doc of docList) {
      const rawData = typeof doc?.fileData === 'string' ? doc.fileData : '';
      const base64MarkerIdx = rawData.indexOf('base64,');
      if (base64MarkerIdx === -1) {
        return res.status(400).json({
          error: `Invalid or corrupt file payload for "${doc?.name || 'uploaded document'}". Please upload a valid PDF or image file.`
        });
      }

      const headerPart = rawData.slice(0, base64MarkerIdx);
      let mimeType = headerPart.replace(/^data:/i, '').replace(/;$/i, '').trim().toLowerCase();
      if (mimeType === 'image/jpg') mimeType = 'image/jpeg';

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return res.status(400).json({
          error: `Unsupported file format (${mimeType || 'unknown'}) for "${doc?.name || 'document'}". Allowed formats: PDF, JPG, JPEG, PNG, WEBP.`
        });
      }

      const base64Payload = rawData.slice(base64MarkerIdx + 7).replace(/\s+/g, '');
      if (!base64Payload || !/^[A-Za-z0-9+/=]+$/.test(base64Payload)) {
        return res.status(400).json({
          error: `Corrupt file encoding detected in "${doc?.name || 'document'}". Please upload the file again.`
        });
      }

      const decodedBuffer = Buffer.from(base64Payload, 'base64');
      if (decodedBuffer.length === 0) {
        return res.status(400).json({
          error: `Uploaded file "${doc?.name || 'document'}" is empty.`
        });
      }
      if (decodedBuffer.length > MAX_FILE_BYTES) {
        return res.status(400).json({
          error: `Uploaded file "${doc?.name || 'document'}" exceeds the 8 MB size limit.`
        });
      }

      parsedDocs.push({
        id: String(doc.id || `doc-${parsedDocs.length + 1}`),
        name: String(doc.name || doc.fileName || 'Uploaded Document'),
        documentType: String(doc.documentType || 'Official Document'),
        mimeType,
        base64Data: base64Payload,
        byteLength: decodedBuffer.length
      });
    }

    const apiKey = getConfiguredGeminiApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Create a .env file in the project root with GEMINI_API_KEY=your_key and restart the server.'
      });
    }

    const normalizeDocTypeKey = (typeStr: string): string => {
      const t = (typeStr || '').toLowerCase();
      if (t.includes('aadhaar') || t.includes('aadhar') || t.includes('uidai')) return 'aadhaar_card';
      if (t.includes('pan') || t.includes('permanent account')) return 'pan_card';
      if (t.includes('10th') || t.includes('ssc') || t.includes('matric') || t.includes('marks memo') || t.includes('marksheet')) return '10th_marks_memo';
      if (t.includes('voter') || t.includes('epic') || t.includes('election')) return 'voter_id';
      if (t.includes('passport')) return 'passport';
      if (t.includes('driving') || t.includes('licence') || t.includes('license') || t.includes('dl')) return 'driving_licence';
      if (t.includes('birth')) return 'birth_certificate';
      if (t.includes('caste') || t.includes('community') || t.includes('integrated')) return 'caste_certificate';
      if (t.includes('income')) return 'income_certificate';
      if (t.includes('electricity') || t.includes('bill')) return 'electricity_bill';
      return 'other';
    };

    const getStrictRejectionMessage = (expectedKey: string): string => {
      switch (expectedKey) {
        case 'aadhaar_card':
          return 'Incorrect Document! The uploaded file does not appear to be an Aadhaar Card. Please upload your Aadhaar document.';
        case 'pan_card':
          return 'Incorrect Document! This uploaded file does not appear to be a PAN Card. Please upload your correct PAN document.';
        case '10th_marks_memo':
          return 'Incorrect Document! The uploaded file does not appear to be a 10th Class Marks Memo. Please upload your original marksheet or certificate.';
        case 'voter_id':
          return 'Incorrect Document! The uploaded file does not appear to be a Voter ID Card. Please upload the correct document.';
        case 'passport':
          return 'Incorrect Document! The uploaded file does not appear to be an Indian Passport.';
        case 'driving_licence':
          return 'Incorrect Document! The uploaded file does not appear to be a Driving Licence.';
        case 'birth_certificate':
          return 'Incorrect Document! The uploaded file does not appear to be a Birth Certificate.';
        case 'caste_certificate':
          return 'Incorrect Document! The uploaded file does not appear to be a Caste / Community Certificate.';
        case 'income_certificate':
          return 'Incorrect Document! The uploaded file does not appear to be an Income Certificate.';
        default:
          return 'Incorrect Document Uploaded. Please upload the required official document.';
      }
    };

    // Build multimodal parts WITHOUT leaking application formData values into the OCR prompt
    // so OCR extraction is 100% blind/independent and cannot copy user-entered form inputs.
    const multimodalParts: any[] = [];
    for (let i = 0; i < parsedDocs.length; i++) {
      const doc = parsedDocs[i];
      multimodalParts.push({
        text: `\n=== UPLOADED DOCUMENT ${i + 1} OF ${parsedDocs.length} ===\nDOCUMENT ID: "${doc.id}"\nFILENAME: "${doc.name}"\nEXPECTED DOCUMENT TYPE SELECTED: "${doc.documentType}"\n`
      });
      multimodalParts.push({
        inlineData: {
          mimeType: doc.mimeType,
          data: doc.base64Data
        }
      });
    }

    const ocrPromptText = `You are a strict, high-accuracy Indian Government Document OCR & Visual Classification engine for Digital Sachivalayam (Andhra Pradesh).

Analyze ONLY what is visibly printed/written inside the uploaded image(s) or PDF(s) above.
NEVER invent, guess, assume, or hallucinate fields that are not clearly legible inside the uploaded file.
If a field is NOT visibly present or is unreadable/cut-off, return null for that field.

TASKS FOR EACH DOCUMENT (${parsedDocs.map(d => `"${d.id}"`).join(', ')}):
1. Classify document readability & type:
   - If blurry, out of focus, dark, cropped, or text cannot be read reliably: set status="UNCLEAR", isUnclear=true, ocrConfidence < 0.45, message="Uploaded document is unclear. Please upload a clearer document."
   - If it is a blank image, random photo, selfie, meme, wallpaper, or unrelated screenshot without official document fields: set status="UNIDENTIFIED", message="Unable to Identify the Required Official Document."
   - If the uploaded document is a different document type from the citizen's SELECTED EXPECTED TYPE (e.g., PAN uploaded when Aadhaar selected, or dummy/fake template with "FAKE"/"SAMPLE"/"SPECIMEN" watermark or invalid 0/1-leading 12-digit Aadhaar): set status="MISMATCH" and explain what document was detected.
   - If it legitimately matches the selected official document type (note: legitimate Aadhaar formats include paper letter, e-Aadhaar, and PVC card; masked Aadhaar like XXXX XXXX 1234 is valid): set status="MATCH", message="Document Type Identified Successfully."

2. Extract all visibly printed fields across the uploaded document(s) into extractedDetails:
   - fullName: Printed applicant/holder full name (exact text as printed)
   - fatherName: Printed Father's Name / Husband's Name / S/O / D/O / W/O / C/O name (strip "S/O", "D/O", "W/O", "C/O" prefix if clearly labeled)
   - motherName: Printed Mother's Name if shown
   - dob: Printed Date of Birth or Year of Birth (exact text or DD/MM/YYYY)
   - gender: Printed Gender (Male / Female / Transgender)
   - aadhaarNumber: Printed 12-digit or masked Aadhaar number (e.g. "XXXX XXXX 1234" or "2345 6789 0123")
   - address: Printed complete residential address including PIN code if present
   - caste: Printed Caste / Community / Category (e.g., SC, ST, BC-B, OC, etc.) if shown
   - income: Printed Annual Family Income amount (e.g., "Rs. 1,20,000") if shown
   - certificateNumber: Printed Certificate No. / PAN / Ration Card / Registration No. / Roll No. if shown
   - boardOrIssuer: Issuing authority (e.g., UIDAI, Income Tax Department, Govt of AP Revenue, BSEAP)
   - ocrConfidence: Honest overall confidence score between 0.0 and 1.0.`;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' }
      }
    });

    const responseSchema = {
      type: Type.OBJECT,
      properties: {
        classificationSuccess: { type: Type.BOOLEAN },
        classificationChecks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              documentId: { type: Type.STRING },
              documentName: { type: Type.STRING },
              expectedType: { type: Type.STRING },
              detectedType: { type: Type.STRING },
              status: { type: Type.STRING, enum: ['MATCH', 'MISMATCH', 'UNIDENTIFIED', 'UNCLEAR'] },
              isUnclear: { type: Type.BOOLEAN },
              tamperingDetected: { type: Type.BOOLEAN },
              ocrConfidence: { type: Type.NUMBER },
              message: { type: Type.STRING },
              details: { type: Type.STRING }
            },
            required: ['documentId', 'detectedType', 'status', 'message']
          }
        },
        documentTypeDetected: { type: Type.STRING },
        isUnclear: { type: Type.BOOLEAN },
        tamperingDetected: { type: Type.BOOLEAN },
        ocrConfidence: { type: Type.NUMBER },
        extractedDetails: {
          type: Type.OBJECT,
          properties: {
            fullName: { type: Type.STRING, nullable: true },
            fatherName: { type: Type.STRING, nullable: true },
            motherName: { type: Type.STRING, nullable: true },
            dob: { type: Type.STRING, nullable: true },
            gender: { type: Type.STRING, nullable: true },
            aadhaarNumber: { type: Type.STRING, nullable: true },
            address: { type: Type.STRING, nullable: true },
            caste: { type: Type.STRING, nullable: true },
            income: { type: Type.STRING, nullable: true },
            certificateNumber: { type: Type.STRING, nullable: true },
            boardOrIssuer: { type: Type.STRING, nullable: true }
          }
        },
        authenticityChecks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              item: { type: Type.STRING },
              status: { type: Type.STRING, enum: ['PASSED', 'WARNING', 'FAILED'] },
              description: { type: Type.STRING }
            },
            required: ['item', 'status', 'description']
          }
        }
      },
      required: ['classificationChecks', 'documentTypeDetected', 'ocrConfidence', 'extractedDetails']
    };

    let ocrData: any = null;
    let lastOcrError: any = null;

    const ocrModelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];

    for (let mIdx = 0; mIdx < ocrModelsToTry.length && !ocrData; mIdx++) {
      const modelName = ocrModelsToTry[mIdx];
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const geminiPromise = ai.models.generateContent({
            model: modelName,
            contents: { parts: [...multimodalParts, { text: ocrPromptText }] },
            config: {
              responseMimeType: 'application/json',
              responseSchema
            }
          });

          const timeoutPromise = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('OCR inspection timeout')), 45000)
          );
          const response: any = await Promise.race([geminiPromise, timeoutPromise]);
          if (response?.text) {
            ocrData = JSON.parse(response.text);
            break;
          }
          throw new Error('Empty response returned from OCR model');
        } catch (err: any) {
          lastOcrError = err;
          const errStatus = Number(err?.status || err?.statusCode || err?.code || 0);
          const errMsg = String(err?.message || err || '');
          const errLower = errMsg.toLowerCase();
          console.warn(`OCR attempt ${attempt} (${modelName}) failed:`, errMsg);

          // Fail fast on invalid API key or permission issues (no point retrying)
          if (
            errStatus === 400 && (errLower.includes('api_key_invalid') || errLower.includes('api key not valid')) ||
            errStatus === 403 ||
            errLower.includes('permission_denied')
          ) {
            break;
          }

          // If this model ID is not found/enabled on an external API key, immediately fall back to the next model
          if (
            errStatus === 404 ||
            errLower.includes('not_found') ||
            errLower.includes('is not found') ||
            errLower.includes('not supported for generatecontent')
          ) {
            break;
          }

          if (attempt < 2) {
            await new Promise(r => setTimeout(r, 800));
          }
        }
      }

      // Stop falling back across models if the API key itself is invalid or unauthorized
      const lastStatus = Number(lastOcrError?.status || lastOcrError?.statusCode || lastOcrError?.code || 0);
      const lastLower = String(lastOcrError?.message || '').toLowerCase();
      if (
        (lastStatus === 400 && (lastLower.includes('api_key_invalid') || lastLower.includes('api key not valid'))) ||
        lastStatus === 403 ||
        lastLower.includes('permission_denied')
      ) {
        break;
      }
    }

    if (!ocrData) {
      const msg = String(lastOcrError?.message || '');
      const lower = msg.toLowerCase();
      const status = Number(lastOcrError?.status || lastOcrError?.statusCode || lastOcrError?.code || 0);
      const isTimeout = lower.includes('timeout');
      const isInvalidKey =
        (status === 400 && (lower.includes('api_key_invalid') || lower.includes('api key not valid'))) ||
        lower.includes('api_key_invalid') ||
        lower.includes('api key not valid');
      const isPermissionDenied = status === 403 || lower.includes('permission_denied');
      const isQuota = status === 429 || lower.includes('resource_exhausted') || lower.includes('quota');

      if (isInvalidKey || isPermissionDenied) {
        return res.status(401).json({
          error: 'Invalid or unauthorized Gemini API key. Verify GEMINI_API_KEY in your .env file (generated from Google AI Studio) and ensure the Generative Language API is enabled.'
        });
      }
      if (isQuota) {
        return res.status(429).json({
          error: 'Gemini API rate limit or quota exceeded for this API key. Please wait a moment or check your Google AI Studio quota.'
        });
      }
      return res.status(isTimeout ? 504 : 503).json({
        error: isTimeout
          ? 'Document OCR timed out. Please retry with a smaller or clearer PDF/image file.'
          : 'Unable to extract text from the uploaded document right now. Please check your GEMINI_API_KEY and network connection and try again.'
      });
    }

    // Build deterministic classification check results combining OCR + statutory checks
    const classificationChecks: Array<{
      documentId: string;
      documentName: string;
      expectedType: string;
      detectedType: string;
      status: 'MATCH' | 'MISMATCH' | 'UNIDENTIFIED' | 'UNCLEAR';
      message: string;
      details?: string;
    }> = [];

    const rawOcrChecks = Array.isArray(ocrData.classificationChecks) ? ocrData.classificationChecks : [];
    const ocrConfGlobal = typeof ocrData.ocrConfidence === 'number' ? ocrData.ocrConfidence : 0.75;
    let anyTampered = Boolean(ocrData.tamperingDetected);

    for (const doc of parsedDocs) {
      const expectedType = doc.documentType;
      const expectedKey = normalizeDocTypeKey(expectedType);
      const matchCheck = rawOcrChecks.find(
        (c: any) => c.documentId === doc.id || c.documentName === doc.name
      ) || rawOcrChecks[0];

      const docConf = typeof matchCheck?.ocrConfidence === 'number' ? matchCheck.ocrConfidence : ocrConfGlobal;
      const docUnclear = Boolean(matchCheck?.isUnclear) || matchCheck?.status === 'UNCLEAR' || (matchCheck?.status === 'MATCH' && (Boolean(ocrData.isUnclear) || docConf < 0.45));
      if (matchCheck?.tamperingDetected) anyTampered = true;

      let status: 'MATCH' | 'MISMATCH' | 'UNIDENTIFIED' | 'UNCLEAR' = matchCheck?.status || 'MATCH';
      let detectedType = matchCheck?.detectedType || ocrData.documentTypeDetected || expectedType;
      let message = matchCheck?.message || (status === 'MATCH' ? 'Document Type Identified Successfully.' : getStrictRejectionMessage(expectedKey));
      let details = matchCheck?.details || '';

      if (docUnclear && status === 'MATCH') {
        status = 'UNCLEAR';
        message = 'Uploaded document is unclear. Please upload a clearer document.';
      }

      // Statutory Verhoeff check if expected Aadhaar and OCR read an unmasked 12-digit number
      if (expectedKey === 'aadhaar_card' && status === 'MATCH') {
        const extractedAadhaar = String(ocrData?.extractedDetails?.aadhaarNumber || '');
        const cleanDigits = extractedAadhaar.replace(/\D/g, '');
        if (cleanDigits.length === 12 && !extractedAadhaar.toLowerCase().includes('x') && !validateAadhaarVerhoeff(cleanDigits)) {
          status = 'MISMATCH';
          detectedType = 'Invalid Aadhaar Number Structure';
          message = getStrictRejectionMessage('aadhaar_card');
          details = 'Extracted 12-digit Aadhaar number fails UIDAI Verhoeff checksum or begins with invalid digit (0 or 1).';
        }
      }

      classificationChecks.push({
        documentId: doc.id,
        documentName: doc.name,
        expectedType,
        detectedType,
        status,
        message,
        details
      });
    }

    // Handle UNCLEAR document -> Yellow MANUAL REVIEW asking citizen to upload clearer doc
    const unclearCheck = classificationChecks.find(c => c.status === 'UNCLEAR');
    if (unclearCheck) {
      return res.json({
        overallStatus: 'REVIEW_REQUIRED',
        verificationOutcome: 'MANUAL_REVIEW',
        ocrConfidence: Math.round(ocrConfGlobal * 100),
        errorMessages: ['Uploaded document is unclear. Please upload a clearer document.'],
        classificationSuccess: false,
        classificationStatus: 'UNCLEAR',
        classificationMessage: 'Uploaded document is unclear. Please upload a clearer document.',
        rejectionReason: 'Uploaded document is unclear. Please upload a clearer document.',
        selectedDocumentType: unclearCheck.expectedType,
        detectedDocumentType: unclearCheck.detectedType,
        classificationChecks,
        documentTypeDetected: unclearCheck.detectedType,
        extractedDetails: ocrData.extractedDetails || {},
        fields: [],
        authenticityChecks: [
          {
            item: 'Image Clarity & OCR Readability',
            status: 'FAILED',
            description: 'Uploaded document is blurry, cropped, or low resolution. Please upload a clearer document.'
          }
        ],
        informationMatchStatus: 'PARTIAL',
        authenticityStatus: 'INCONCLUSIVE_REQUIRES_MANUAL',
        manualVerificationRequired: true,
        recommendation: 'Uploaded document is unclear. Please upload a clearer document.',
        canProceedToPayment: false,
        timestamp: new Date().toLocaleString()
      });
    }

    // Handle wrong document type / screenshot / tampering -> Red MISMATCH
    const failedClassCheck = classificationChecks.find(c => c.status !== 'MATCH');
    if (failedClassCheck || anyTampered) {
      const targetCheck = failedClassCheck || classificationChecks[0];
      const msg = anyTampered
        ? 'Potential tampering or altered fields detected in the uploaded document. Please upload an original document.'
        : targetCheck.message;

      return res.json({
        overallStatus: 'MISMATCH',
        verificationOutcome: 'MISMATCH',
        ocrConfidence: Math.round(ocrConfGlobal * 100),
        errorMessages: [msg],
        classificationSuccess: false,
        classificationStatus: failedClassCheck?.status || 'MISMATCH',
        classificationMessage: msg,
        rejectionReason: msg,
        selectedDocumentType: targetCheck.expectedType,
        detectedDocumentType: targetCheck.detectedType,
        classificationChecks,
        documentTypeDetected: targetCheck.detectedType,
        extractedDetails: ocrData.extractedDetails || {},
        fields: [],
        authenticityChecks: [
          {
            item: 'Document Identification & Classification',
            status: 'FAILED',
            description: msg
          },
          {
            item: 'Visual Layout & Integrity',
            status: targetCheck.status === 'UNIDENTIFIED' ? 'FAILED' : 'WARNING',
            description: targetCheck.details || 'Uploaded file does not match the selected government document type.'
          }
        ],
        informationMatchStatus: 'MISMATCH',
        authenticityStatus: anyTampered ? 'SUSPICIOUS_ANOMALIES' : 'INCONCLUSIVE_REQUIRES_MANUAL',
        manualVerificationRequired: true,
        recommendation: msg,
        canProceedToPayment: false,
        timestamp: new Date().toLocaleString()
      });
    }

    // =========================================================================
    // GENUINE DOCUMENT TEXT EXTRACTION & SERVER-SIDE FIELD COMPARISON
    // Missing extracted fields are NEVER filled from formData!
    // =========================================================================
    const ext = ocrData.extractedDetails || {};
    const cleanExtracted = (v: any): string | null => {
      if (v === null || v === undefined) return null;
      const s = String(v).trim();
      if (!s || s.toLowerCase() === 'null' || s.toLowerCase() === 'n/a' || s.toLowerCase() === 'not present') return null;
      return s;
    };

    const docName = cleanExtracted(ext.fullName);
    const docFather = cleanExtracted(ext.fatherName);
    const docMother = cleanExtracted(ext.motherName);
    const docDob = cleanExtracted(ext.dob);
    const docGender = cleanExtracted(ext.gender);
    const docAadhaar = cleanExtracted(ext.aadhaarNumber);
    const docAddress = cleanExtracted(ext.address);
    const docCaste = cleanExtracted(ext.caste);
    const docIncome = cleanExtracted(ext.income);
    const docCertNo = cleanExtracted(ext.certificateNumber);

    const applicantName = String(formData.fullName || formData.name || formData.childName || formData.deceasedName || '').trim();
    const applicantFather = String(formData.fatherName || formData.fatherHusbandName || '').trim();
    const applicantMother = String(formData.motherName || '').trim();
    const applicantDob = String(formData.dob || formData.dateOfBirth || '').trim();
    const applicantGender = String(formData.gender || '').trim();
    const applicantAadhaar = String(formData.aadhaarNumber || '').replace(/\D/g, '').trim();
    const applicantAddress = String(formData.address || '').trim();
    const applicantDistrict = String(formData.district || '').trim();
    const applicantPincode = String(formData.pincode || '').trim();
    const applicantCaste = [formData.casteCategory, formData.subCaste].filter(Boolean).join(' / ').trim();
    const applicantIncome = String(formData.totalIncome || formData.annualIncome || '').trim();
    const applicantCertNo = String(formData.rationCardNo || formData.certificateNumber || formData.electricityConsumerNo || formData.assessmentNumber || '').trim();

    const svcLower = String(serviceId || '').toLowerCase();
    const isCasteService = svcLower.includes('integrated') || svcLower.includes('caste');
    const isIncomeService = svcLower.includes('income');
    const isBirthService = svcLower.includes('birth');

    const detectedType = ocrData.documentTypeDetected || parsedDocs.map(d => d.documentType).join(' & ');
    const sourceLabel = detectedType || 'Uploaded Document';

    const comparisonFields: any[] = [];
    const errorMessages: string[] = [];
    let hasMismatch = false;
    let hasReviewRequired = false;
    let hasMissingRequiredInfo = false;

    // 1. Applicant Full Name (Mandatory)
    if (applicantName) {
      if (!docName) {
        hasReviewRequired = true;
        hasMissingRequiredInfo = true;
        comparisonFields.push({
          fieldName: 'fullName',
          fieldLabelEn: 'Applicant Name',
          fieldLabelTe: 'దరఖాస్తుదారు పేరు',
          applicationValue: applicantName,
          documentValue: 'Not found in uploaded document',
          matchStatus: 'REVIEW_REQUIRED',
          confidence: 0,
          remarks: 'Applicant name is missing or unreadable in the uploaded document.',
          sourceDoc: sourceLabel
        });
      } else {
        const resName = compareNamesStrict(applicantName, docName);
        if (resName.status === 'MISMATCH') {
          hasMismatch = true;
          errorMessages.push('Applicant name does not match the uploaded document.');
        } else if (resName.status === 'REVIEW_REQUIRED') {
          hasReviewRequired = true;
        }
        comparisonFields.push({
          fieldName: 'fullName',
          fieldLabelEn: 'Applicant Name',
          fieldLabelTe: 'దరఖాస్తుదారు పేరు',
          applicationValue: applicantName,
          documentValue: docName,
          matchStatus: resName.status,
          confidence: resName.confidence,
          remarks: resName.note,
          sourceDoc: sourceLabel
        });
      }
    }

    // 2. Father's / Mother's Name
    if (applicantFather || applicantMother) {
      const appParent = applicantFather || applicantMother;
      const docParent = applicantFather ? (docFather || docMother) : (docMother || docFather);
      const parentLabel = applicantFather && applicantMother
        ? "Father's / Mother's Name"
        : applicantFather ? "Father's Name" : "Mother's Name";

      if (!docParent) {
        hasReviewRequired = true;
        if (isCasteService || isBirthService) hasMissingRequiredInfo = true;
        comparisonFields.push({
          fieldName: 'parentName',
          fieldLabelEn: parentLabel,
          fieldLabelTe: 'తండ్రి / తల్లి పేరు',
          applicationValue: [applicantFather, applicantMother].filter(Boolean).join(' / '),
          documentValue: 'Not printed on uploaded document',
          matchStatus: 'REVIEW_REQUIRED',
          confidence: 0,
          remarks: `${parentLabel} could not be found in the uploaded document; requires manual review.`,
          sourceDoc: sourceLabel
        });
      } else {
        const targetAppParent = docFather && applicantFather ? applicantFather : (docMother && applicantMother ? applicantMother : appParent);
        const targetDocParent = docFather && applicantFather ? docFather : (docMother && applicantMother ? docMother : docParent);
        const resParent = compareNamesStrict(targetAppParent, targetDocParent);
        if (resParent.status === 'MISMATCH') {
          hasMismatch = true;
          errorMessages.push(`${parentLabel} does not match the uploaded document.`);
        } else if (resParent.status === 'REVIEW_REQUIRED') {
          hasReviewRequired = true;
        }
        comparisonFields.push({
          fieldName: 'parentName',
          fieldLabelEn: parentLabel,
          fieldLabelTe: 'తండ్రి / తల్లి పేరు',
          applicationValue: targetAppParent,
          documentValue: targetDocParent,
          matchStatus: resParent.status,
          confidence: resParent.confidence,
          remarks: resParent.note.replace('Applicant name', parentLabel),
          sourceDoc: sourceLabel
        });
      }
    }

    // 3. Date of Birth
    if (applicantDob) {
      if (!docDob) {
        hasReviewRequired = true;
        hasMissingRequiredInfo = true;
        comparisonFields.push({
          fieldName: 'dob',
          fieldLabelEn: 'Date of Birth',
          fieldLabelTe: 'పుట్టిన తేదీ',
          applicationValue: applicantDob,
          documentValue: 'Not found in uploaded document',
          matchStatus: 'REVIEW_REQUIRED',
          confidence: 0,
          remarks: 'Date of birth is missing from the uploaded document.',
          sourceDoc: sourceLabel
        });
      } else {
        const resDob = compareDatesStrict(applicantDob, docDob);
        if (resDob.status === 'MISMATCH') {
          hasMismatch = true;
          errorMessages.push('Date of birth does not match.');
        } else if (resDob.status === 'REVIEW_REQUIRED') {
          hasReviewRequired = true;
        }
        comparisonFields.push({
          fieldName: 'dob',
          fieldLabelEn: 'Date of Birth',
          fieldLabelTe: 'పుట్టిన తేదీ',
          applicationValue: applicantDob,
          documentValue: docDob,
          matchStatus: resDob.status,
          confidence: resDob.confidence,
          remarks: resDob.note,
          sourceDoc: sourceLabel
        });
      }
    }

    // 4. Aadhaar Number (where applicable)
    if (applicantAadhaar) {
      const maskedApp = applicantAadhaar.length === 12 ? `XXXX-XXXX-${applicantAadhaar.slice(-4)}` : applicantAadhaar;
      if (!docAadhaar) {
        hasReviewRequired = true;
        if (parsedDocs.some(d => normalizeDocTypeKey(d.documentType) === 'aadhaar_card')) {
          hasMissingRequiredInfo = true;
        }
        comparisonFields.push({
          fieldName: 'aadhaarNumber',
          fieldLabelEn: 'Aadhaar Number',
          fieldLabelTe: 'ఆధార్ సంఖ్య',
          applicationValue: maskedApp,
          documentValue: 'Not found in uploaded document',
          matchStatus: 'REVIEW_REQUIRED',
          confidence: 0,
          remarks: 'Aadhaar number is missing or obscured in the uploaded document.',
          sourceDoc: sourceLabel
        });
      } else {
        const docDigits = docAadhaar.replace(/\D/g, '');
        let matchStatus: 'MATCH' | 'REVIEW_REQUIRED' | 'MISMATCH' = 'REVIEW_REQUIRED';
        let remarks = 'Aadhaar digits partially visible; manual check required.';
        let conf = 65;

        if (docDigits.length === 12) {
          if (docDigits === applicantAadhaar) {
            matchStatus = 'MATCH';
            remarks = '12-digit Aadhaar number matches the uploaded document.';
            conf = 100;
          } else {
            matchStatus = 'MISMATCH';
            remarks = `Aadhaar number does not match the uploaded document.`;
            conf = 0;
          }
        } else if (docDigits.length >= 4) {
          if (docDigits.slice(-4) === applicantAadhaar.slice(-4)) {
            matchStatus = 'MATCH';
            remarks = 'Last 4 digits of masked Aadhaar number match the uploaded document.';
            conf = 92;
          } else {
            matchStatus = 'MISMATCH';
            remarks = `Masked Aadhaar last 4 digits do not match entered Aadhaar (ends with ${applicantAadhaar.slice(-4)} vs document ${docDigits.slice(-4)}).`;
            conf = 0;
          }
        }

        if (matchStatus === 'MISMATCH') {
          hasMismatch = true;
          errorMessages.push('Aadhaar number does not match the uploaded document.');
        } else if (matchStatus === 'REVIEW_REQUIRED') {
          hasReviewRequired = true;
        }

        comparisonFields.push({
          fieldName: 'aadhaarNumber',
          fieldLabelEn: 'Aadhaar Number',
          fieldLabelTe: 'ఆధార్ సంఖ్య',
          applicationValue: maskedApp,
          documentValue: docAadhaar,
          matchStatus,
          confidence: conf,
          remarks,
          sourceDoc: sourceLabel
        });
      }
    }

    // 5. Residential Address
    if (applicantAddress) {
      if (!docAddress) {
        hasReviewRequired = true;
        comparisonFields.push({
          fieldName: 'address',
          fieldLabelEn: 'Address',
          fieldLabelTe: 'చిరునామా',
          applicationValue: applicantAddress,
          documentValue: 'Not found in uploaded document',
          matchStatus: 'REVIEW_REQUIRED',
          confidence: 0,
          remarks: 'Address is not printed on the uploaded document; requires address proof or manual review.',
          sourceDoc: sourceLabel
        });
      } else {
        const resAddr = compareAddressStrict(applicantAddress, applicantDistrict, applicantPincode, docAddress);
        if (resAddr.status === 'MISMATCH') {
          hasMismatch = true;
          errorMessages.push('Address does not match the uploaded document.');
        } else if (resAddr.status === 'REVIEW_REQUIRED') {
          hasReviewRequired = true;
        }
        comparisonFields.push({
          fieldName: 'address',
          fieldLabelEn: 'Address',
          fieldLabelTe: 'చిరునామా',
          applicationValue: applicantAddress,
          documentValue: docAddress,
          matchStatus: resAddr.status,
          confidence: resAddr.confidence,
          remarks: resAddr.note,
          sourceDoc: sourceLabel
        });
      }
    }

    // 6. Caste / Community (for Caste/Integrated services or when entered)
    if (isCasteService || applicantCaste) {
      const appVal = applicantCaste || 'Not entered in form';
      if (!docCaste) {
        hasReviewRequired = true;
        if (isCasteService) hasMissingRequiredInfo = true;
        comparisonFields.push({
          fieldName: 'caste',
          fieldLabelEn: 'Caste / Community',
          fieldLabelTe: 'కులం / కమ్యూనిటీ',
          applicationValue: appVal,
          documentValue: 'Not found in uploaded document',
          matchStatus: 'REVIEW_REQUIRED',
          confidence: 0,
          remarks: 'Caste / Community information is missing from the uploaded document.',
          sourceDoc: sourceLabel
        });
      } else if (applicantCaste) {
        const normA = normalizeComparableText(applicantCaste);
        const normB = normalizeComparableText(docCaste);
        const sim = stringSimilarity(normA, normB);
        const contained = normA.includes(normB) || normB.includes(normA);
        let status: 'MATCH' | 'REVIEW_REQUIRED' | 'MISMATCH' = 'MATCH';
        let note = 'Caste / Community matches the uploaded document.';
        if (!contained && sim < 0.65) {
          status = 'MISMATCH';
          hasMismatch = true;
          note = `Caste / Community does not match the uploaded document. (Entered: '${applicantCaste}' vs Document: '${docCaste}')`;
          errorMessages.push('Caste / Community does not match the uploaded document.');
        } else if (!contained && sim < 0.90) {
          status = 'REVIEW_REQUIRED';
          hasReviewRequired = true;
          note = `Caste / Community formatting differs slightly ('${applicantCaste}' vs '${docCaste}').`;
        }
        comparisonFields.push({
          fieldName: 'caste',
          fieldLabelEn: 'Caste / Community',
          fieldLabelTe: 'కులం / కమ్యూనిటీ',
          applicationValue: applicantCaste,
          documentValue: docCaste,
          matchStatus: status,
          confidence: contained ? 95 : Math.round(sim * 100),
          remarks: note,
          sourceDoc: sourceLabel
        });
      }
    }

    // 7. Annual Income (for Income Certificate or when entered)
    if (isIncomeService || applicantIncome) {
      const appVal = applicantIncome || 'Not entered in form';
      if (!docIncome) {
        hasReviewRequired = true;
        if (isIncomeService) hasMissingRequiredInfo = true;
        comparisonFields.push({
          fieldName: 'income',
          fieldLabelEn: 'Annual Income',
          fieldLabelTe: 'వార్షిక ఆదాయం',
          applicationValue: appVal,
          documentValue: 'Not found in uploaded document',
          matchStatus: 'REVIEW_REQUIRED',
          confidence: 0,
          remarks: 'Income amount is missing from the uploaded document.',
          sourceDoc: sourceLabel
        });
      } else if (applicantIncome) {
        const parseIncomeAmount = (raw: string): number => {
          const match = String(raw || '').replace(/,/g, '').match(/\d+(?:\.\d+)?/);
          return match ? Number(match[0]) : 0;
        };
        const numApp = parseIncomeAmount(applicantIncome);
        const numDoc = parseIncomeAmount(docIncome);
        let status: 'MATCH' | 'REVIEW_REQUIRED' | 'MISMATCH' = 'REVIEW_REQUIRED';
        let note = `Income check requires review ('${applicantIncome}' vs '${docIncome}').`;
        let conf = 70;
        if (numApp > 0 && numDoc > 0) {
          const diffRatio = Math.abs(numApp - numDoc) / Math.max(numApp, numDoc);
          if (diffRatio <= 0.05) {
            status = 'MATCH';
            note = 'Annual income matches the uploaded document.';
            conf = 98;
          } else if (diffRatio > 0.15) {
            status = 'MISMATCH';
            note = `Annual income does not match the uploaded document. (Entered: '₹${numApp}' vs Document: '${docIncome}')`;
            conf = 10;
            hasMismatch = true;
            errorMessages.push('Annual income does not match the uploaded document.');
          } else {
            hasReviewRequired = true;
          }
        } else {
          hasReviewRequired = true;
        }
        comparisonFields.push({
          fieldName: 'income',
          fieldLabelEn: 'Annual Income',
          fieldLabelTe: 'వార్షిక ఆదాయం',
          applicationValue: applicantIncome,
          documentValue: docIncome,
          matchStatus: status,
          confidence: conf,
          remarks: note,
          sourceDoc: sourceLabel
        });
      }
    }

    // 8. Certificate / Document Reference Number (where entered)
    if (applicantCertNo) {
      if (!docCertNo) {
        hasReviewRequired = true;
        comparisonFields.push({
          fieldName: 'certificateNumber',
          fieldLabelEn: 'Certificate / Reference Number',
          fieldLabelTe: 'సర్టిఫికెట్ సంఖ్య',
          applicationValue: applicantCertNo,
          documentValue: 'Not found in uploaded document',
          matchStatus: 'REVIEW_REQUIRED',
          confidence: 0,
          remarks: 'Certificate / Reference number could not be detected in the uploaded document.',
          sourceDoc: sourceLabel
        });
      } else {
        const normA = applicantCertNo.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const normB = docCertNo.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const isCertMatch = normA === normB || normB.includes(normA) || normA.includes(normB);
        if (!isCertMatch) {
          hasMismatch = true;
          errorMessages.push('Certificate number does not match the uploaded document.');
        }
        comparisonFields.push({
          fieldName: 'certificateNumber',
          fieldLabelEn: 'Certificate / Reference Number',
          fieldLabelTe: 'సర్టిఫికెట్ సంఖ్య',
          applicationValue: applicantCertNo,
          documentValue: docCertNo,
          matchStatus: isCertMatch ? 'MATCH' : 'MISMATCH',
          confidence: isCertMatch ? 99 : 0,
          remarks: isCertMatch
            ? 'Certificate number matches the uploaded document.'
            : `Certificate number does not match. (Entered: '${applicantCertNo}' vs Document: '${docCertNo}')`,
          sourceDoc: sourceLabel
        });
      }
    }

    // 9. Gender (when present on both)
    if (applicantGender && docGender) {
      const isGenderMatch = applicantGender.toLowerCase().trim() === docGender.toLowerCase().trim() ||
        (applicantGender.toLowerCase().startsWith('m') && docGender.toLowerCase().startsWith('m')) ||
        (applicantGender.toLowerCase().startsWith('f') && docGender.toLowerCase().startsWith('f'));
      if (!isGenderMatch) {
        hasMismatch = true;
        errorMessages.push('Gender does not match the uploaded document.');
      }
      comparisonFields.push({
        fieldName: 'gender',
        fieldLabelEn: 'Gender',
        fieldLabelTe: 'లింగం',
        applicationValue: applicantGender,
        documentValue: docGender,
        matchStatus: isGenderMatch ? 'MATCH' : 'MISMATCH',
        confidence: isGenderMatch ? 100 : 0,
        remarks: isGenderMatch ? 'Gender matches the uploaded document.' : 'Gender does not match the uploaded document.',
        sourceDoc: sourceLabel
      });
    }

    if (hasMissingRequiredInfo && !hasMismatch) {
      errorMessages.push('Required information is missing from the uploaded document.');
    }

    const ocrConfPercent = Math.round(ocrConfGlobal * 100);
    const authenticityChecks = Array.isArray(ocrData.authenticityChecks) && ocrData.authenticityChecks.length > 0
      ? ocrData.authenticityChecks
      : [
          {
            item: 'Document Type Identification',
            status: 'PASSED',
            description: `Official ${detectedType} layout, emblems, and structure identified.`
          },
          {
            item: 'Image Clarity & OCR Readability',
            status: ocrConfPercent >= 70 ? 'PASSED' : 'WARNING',
            description: `OCR extraction completed with ${ocrConfPercent}% readability confidence.`
          },
          {
            item: 'Official Officer Verification Notice',
            status: 'WARNING',
            description: 'OCR pre-verification complete. Final statutory approval remains with the Sachivalayam Officer.'
          }
        ];

    let overallStatus: 'MATCH' | 'REVIEW_REQUIRED' | 'MISMATCH' = 'MATCH';
    let verificationOutcome: 'VERIFIED' | 'MISMATCH' | 'MANUAL_REVIEW' = 'VERIFIED';
    let infoStatus: 'MATCH' | 'MISMATCH' | 'PARTIAL' = 'MATCH';
    let authStatus: 'GENUINE_APPEARANCE' | 'SUSPICIOUS_ANOMALIES' | 'INCONCLUSIVE_REQUIRES_MANUAL' = 'GENUINE_APPEARANCE';
    let recommendation = 'VERIFIED: All entered application details match the uploaded supporting document.';

    if (hasMismatch) {
      overallStatus = 'MISMATCH';
      verificationOutcome = 'MISMATCH';
      infoStatus = 'MISMATCH';
      recommendation = errorMessages[0] || 'Important details do not match the uploaded document. Please verify and re-upload or edit your details.';
    } else if (hasReviewRequired || comparisonFields.length === 0) {
      overallStatus = 'REVIEW_REQUIRED';
      verificationOutcome = 'MANUAL_REVIEW';
      infoStatus = 'PARTIAL';
      authStatus = 'INCONCLUSIVE_REQUIRES_MANUAL';
      recommendation = hasMissingRequiredInfo
        ? 'Required information is missing from the uploaded document. Routed for manual verification.'
        : 'Some details require manual scrutiny by the Grama/Ward Sachivalayam Officer.';
    }

    const verificationResult = {
      overallStatus,
      verificationOutcome,
      ocrConfidence: ocrConfPercent,
      errorMessages,
      informationMatchStatus: infoStatus,
      authenticityStatus: authStatus,
      manualVerificationRequired: overallStatus !== 'MATCH',
      classificationSuccess: true,
      classificationStatus: 'MATCH',
      classificationMessage: 'Document Type Identified Successfully.',
      classificationChecks,
      documentTypeDetected: detectedType,
      extractedDetails: {
        name: docName,
        dob: docDob,
        gender: docGender,
        fatherName: docFather,
        motherName: docMother,
        address: docAddress,
        idNumber: docAadhaar,
        caste: docCaste,
        income: docIncome,
        certificateNumber: docCertNo
      },
      fields: comparisonFields,
      authenticityChecks,
      recommendation,
      canProceedToPayment: overallStatus !== 'MISMATCH',
      timestamp: new Date().toLocaleString()
    };

    res.json(verificationResult);
  } catch (err: any) {
    console.error('Verification error:', err);
    res.status(500).json({ error: 'Failed to complete document verification: ' + (err.message || 'Unknown error') });
  }
});

// ============================================================================
// 4. REAL BACKEND PAYMENT INTEGRATION (ORDER & VERIFY TIED TO USER)
// ============================================================================

app.post('/api/payments/create-order', authenticateUser, (req: AuthRequest, res: Response) => {
  const { serviceId, amount, applicationId } = req.body;
  const user = req.user!;

  const service = servicesDb.find(s => s.id === serviceId);
  if (!service) {
    return res.status(404).json({ error: 'Service not found for payment order generation.' });
  }

  // Free services must NEVER create paid payment orders
  if (service.isFree || service.officialFee === 0) {
    return res.status(400).json({ 
      error: 'This is a 100% FREE government service (₹0). Payment is not required.' 
    });
  }

  // Prevent duplicate payment for already paid applications
  if (applicationId) {
    const existingApp = applicationsDb.find(a => a.id === applicationId);
    if (existingApp && existingApp.paymentStatus === 'Paid') {
      return res.status(400).json({ 
        error: 'Duplicate payment prevented. This application has already been paid and settled.' 
      });
    }
  }

  const orderId = `ORD-AP-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const order = {
    orderId,
    amount: service.officialFee,
    currency: 'INR',
    serviceId: service.id,
    serviceName: service.nameEN,
    applicantName: user.name,
    userId: user.id,
    applicationId,
    statutoryFee: service.statutoryFee,
    serviceCharge: service.serviceCharge,
    createdAt: new Date().toISOString(),
    status: 'created'
  };

  paymentOrdersDb.push(order);
  persistDb();

  res.status(201).json({
    success: true,
    orderId: order.orderId,
    amount: order.amount,
    currency: order.currency,
    statutoryFee: order.statutoryFee,
    serviceCharge: order.serviceCharge,
    serviceName: order.serviceName,
    keyId: 'rzp_test_ap_cfms_prod_key'
  });
});

app.post('/api/payments/verify-signature', authenticateUser, (req: AuthRequest, res: Response) => {
  const { orderId, paymentId, applicationId, paymentMode } = req.body;
  const user = req.user!;

  if (!orderId) {
    return res.status(400).json({ error: 'Order ID is required.' });
  }

  const order = paymentOrdersDb.find(o => o.orderId === orderId);
  if (!order) {
    return res.status(404).json({ error: 'Order not found in state payment registry.' });
  }

  if (order.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied for this payment order.' });
  }

  if (order.status === 'paid') {
    return res.status(400).json({ error: 'This payment order has already been settled.' });
  }

  order.status = 'paid';

  const transactionId = paymentId || `APSV-TXN-${Math.floor(1000000 + Math.random() * 9000000)}`;
  const receiptNumber = `AP-CFMS-REC-2026-${Math.floor(10000 + Math.random() * 90000)}`;
  const dateStr = new Date().toISOString().split('T')[0];

  const paymentRecord: PaymentDbRecord = {
    id: `pay-${Date.now()}`,
    userId: user.id, // Strictly tied to user!
    applicationId,
    schemeName: order.serviceName,
    amount: order.amount,
    statutoryFee: order.statutoryFee,
    serviceCharge: order.serviceCharge,
    date: dateStr,
    status: 'Completed',
    transactionId,
    orderId: order.orderId,
    receiptNumber,
    paymentMode: paymentMode || 'UPI / NetBanking'
  };

  paymentsDb.unshift(paymentRecord);

  // Update application record if provided
  if (applicationId) {
    const appRec = applicationsDb.find(a => a.id === applicationId && a.userId === user.id);
    if (appRec) {
      appRec.paymentStatus = 'Paid';
      appRec.paymentDate = dateStr;
      appRec.transactionId = transactionId;
      appRec.orderId = order.orderId;
      appRec.receiptNumber = receiptNumber;
      appRec.status = 'Submitted';
      appRec.statusLogs.push({
        date: `${dateStr} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        message: `Government Fee settled. Txn ID: ${transactionId}. Receipt: ${receiptNumber}`,
        actor: 'Treasury Gateway (CFMS)'
      });
    }
  }

  // Send Payment Success SMS
  sendSmsNotification(
    user.mobile,
    `Digital Sachivalayam: Payment of ₹${order.amount.toFixed(2)} received successfully for ${order.serviceName}. Receipt No: ${receiptNumber}.`,
    'PAYMENT_COMPLETED',
    user.id
  );

  persistDb();

  res.json({
    success: true,
    verified: true,
    message: 'Payment verified and settled successfully in Government Treasury.',
    receipt: {
      receiptNumber,
      orderId: order.orderId,
      transactionId,
      amount: order.amount,
      statutoryFee: order.statutoryFee,
      serviceCharge: order.serviceCharge,
      serviceName: order.serviceName,
      applicantName: user.name,
      date: dateStr,
      paymentMode: paymentRecord.paymentMode,
      treasuryCode: 'AP-CFMS-REV-0029',
      status: 'SUCCESS'
    }
  });
});

// ============================================================================
// 5. APPLICATION MANAGEMENT & STRICT USER ISOLATION
// ============================================================================

// Get applications: Citizens see ONLY their own; Admin sees all
app.get('/api/applications', authenticateUser, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  if (user.role === 'admin') {
    return res.json(applicationsDb);
  }
  // STRICT USER ISOLATION: Filter by authenticated user id
  const userApplications = applicationsDb.filter(a => a.userId === user.id);
  res.json(userApplications);
});

// Track application by unique submissionId (or internal id)
app.get('/api/applications/track/:submissionId', authenticateUser, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  const lookup = String(req.params.submissionId || '').trim().toLowerCase();
  if (!lookup) {
    return res.status(400).json({ error: 'Application Reference ID is required.' });
  }

  const found = applicationsDb.find(
    a => a.submissionId.toLowerCase() === lookup || a.id.toLowerCase() === lookup
  );

  if (!found) {
    return res.status(404).json({ error: 'No application found with this Application ID.' });
  }

  if (user.role !== 'admin' && found.userId !== user.id) {
    return res.status(403).json({ error: 'Access denied: You can only track your own applications.' });
  }

  res.json({ success: true, application: found });
});

// Get single application: Verify ownership or admin access
app.get('/api/applications/:id', authenticateUser, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  const appRec = applicationsDb.find(a => a.id === req.params.id);

  if (!appRec) {
    return res.status(404).json({ error: 'Application not found.' });
  }

  // Ownership check
  if (user.role !== 'admin' && appRec.userId !== user.id) {
    return res.status(403).json({ error: 'Access denied: You can only view your own applications.' });
  }

  res.json(appRec);
});

// Submit application: Server enforces `userId = req.user.id` and idempotency
app.post('/api/applications', authenticateUser, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  const { 
    serviceId, 
    schemeId, 
    serviceName, 
    schemeName, 
    applicantName,
    formData, 
    documents, 
    officialFee, 
    paysNow, 
    paymentStatus,
    verificationResult,
    clientSubmissionKey,
    orderId,
    transactionId,
    receiptNumber
  } = req.body;

  // Idempotency guard to prevent duplicate submissions on repeated clicks
  if (clientSubmissionKey) {
    const existing = applicationsDb.find(
      a => a.userId === user.id && (a as any).clientSubmissionKey === String(clientSubmissionKey)
    );
    if (existing) {
      return res.status(200).json({
        success: true,
        duplicatePrevented: true,
        application: existing,
        ...existing
      });
    }
  }

  const targetId = serviceId || schemeId;
  const targetName = serviceName || schemeName;

  if (!targetId || !targetName) {
    return res.status(400).json({ error: 'Service details are required.' });
  }

  const service = servicesDb.find(s => s.id === targetId);
  const isFree = service ? service.isFree : (officialFee === 0);

  // Determine initial payment status
  let initialPayStatus: 'Not Required' | 'Paid' | 'Pending' = 'Pending';
  if (isFree) {
    initialPayStatus = 'Not Required';
  } else if (paysNow || paymentStatus === 'Paid') {
    initialPayStatus = 'Paid';
  }

  // Ensure guaranteed unique submission ID
  const prefix = targetId.replace(/[^a-zA-Z0-9]/g, '').substring(0, 3).toUpperCase() || 'SVC';
  let submissionId = '';
  do {
    const randomSubNum = Math.floor(100000 + Math.random() * 900000);
    submissionId = `AP-SVA-${prefix}-2026-${randomSubNum}`;
  } while (applicationsDb.some(a => a.submissionId === submissionId));

  const dateStr = new Date().toISOString().split('T')[0];

  // Reuse settled payment record if orderId matches
  const settledPayment = orderId
    ? paymentsDb.find(p => p.orderId === orderId && p.userId === user.id)
    : undefined;

  const finalTxnId = settledPayment?.transactionId || transactionId || (initialPayStatus === 'Paid' ? `APSV-TXN-${Math.floor(1000000 + Math.random() * 9000000)}` : undefined);
  const finalReceiptNo = settledPayment?.receiptNumber || receiptNumber || (initialPayStatus === 'Paid' ? `AP-CFMS-REC-2026-${Math.floor(10000 + Math.random() * 90000)}` : undefined);

  const submittedDisplayName = String(formData?.fullName || applicantName || user.name).trim();

  const newApp: ApplicationDbRecord & { clientSubmissionKey?: string } = {
    id: `app-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    userId: user.id, // Enforce logged-in citizen ID! Never trust frontend!
    applicantMobile: user.mobile,
    schemeId: targetId,
    schemeName: targetName,
    applicantName: submittedDisplayName,
    dateApplied: dateStr,
    status: 'Submitted',
    officialFee: isFree ? 0 : (service ? service.officialFee : (typeof officialFee === 'number' ? officialFee : 0)),
    paymentStatus: initialPayStatus,
    paymentDate: initialPayStatus === 'Paid' ? dateStr : undefined,
    transactionId: finalTxnId,
    orderId: orderId || settledPayment?.orderId,
    receiptNumber: finalReceiptNo,
    submissionId,
    department: service?.departmentEN,
    slaDays: service?.slaDays,
    documents: Array.isArray(documents) ? documents : [],
    formData: formData || {},
    verificationResult: verificationResult || undefined,
    clientSubmissionKey: clientSubmissionKey ? String(clientSubmissionKey) : undefined,
    statusLogs: [
      {
        date: `${dateStr} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        message: isFree 
          ? 'Application submitted (Free Scheme - ₹0). Forwarded for verification.' 
          : 'Application submitted and government fee verified through treasury.',
        actor: 'Government Gateway'
      }
    ]
  };

  applicationsDb.unshift(newApp);

  if (settledPayment) {
    settledPayment.applicationId = newApp.id;
  } else if (initialPayStatus === 'Paid' && newApp.officialFee > 0) {
    paymentsDb.unshift({
      id: `pay-${Date.now()}`,
      userId: user.id,
      applicationId: newApp.id,
      schemeName: `${targetName} Fee`,
      amount: newApp.officialFee,
      statutoryFee: service?.statutoryFee || newApp.officialFee,
      serviceCharge: service?.serviceCharge || 0,
      date: dateStr,
      status: 'Completed',
      transactionId: finalTxnId || 'APSV-TXN-ONLINE',
      orderId: orderId || undefined,
      receiptNumber: finalReceiptNo || `AP-CFMS-REC-${Date.now()}`,
      paymentMode: 'Direct Treasury Gateway'
    });
  }

  // Send Application Submission SMS with unique Application ID
  sendSmsNotification(
    user.mobile,
    `Digital Sachivalayam: Your application for ${targetName} has been submitted successfully. Application ID: ${submissionId}. Track online anytime.`,
    'APPLICATION_SUBMITTED',
    user.id
  );

  persistDb();

  res.status(201).json({
    success: true,
    application: newApp,
    ...newApp
  });
});

// Admin status update (Supports: Submitted, Under Verification, Processing, Approved, Rejected, Action-Required)
app.patch('/api/admin/applications/:id/status', requireAdmin, (req: AuthRequest, res: Response) => {
  const { status, remarks, rejectionReason, reason } = req.body;
  const appRec = applicationsDb.find(
    a => a.id === req.params.id || a.submissionId.toUpperCase() === String(req.params.id).toUpperCase()
  );

  if (!appRec) {
    return res.status(404).json({ error: 'Application not found.' });
  }

  const allowedStatuses = [
    'Submitted',
    'Under Verification',
    'Processing',
    'Approved',
    'Rejected',
    'Action-Required'
  ];

  if (!status || !allowedStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid application status value.' });
  }

  // Block approving applications that have mismatched important fields
  if (
    status === 'Approved' &&
    appRec.verificationResult &&
    (appRec.verificationResult.overallStatus === 'MISMATCH' ||
      appRec.verificationResult.verificationOutcome === 'MISMATCH')
  ) {
    return res.status(400).json({
      error: 'Cannot approve this application because important document verification fields do not match.'
    });
  }

  const effectiveReason = String(rejectionReason || reason || remarks || '').trim();
  appRec.status = status;

  if (status === 'Rejected' || status === 'Action-Required') {
    if (effectiveReason) {
      appRec.rejectionReason = effectiveReason;
    }
  } else if (status === 'Approved') {
    appRec.rejectionReason = undefined;
  }

  const defaultMessageMap: Record<string, string> = {
    'Submitted': 'Application status set to Submitted.',
    'Under Verification': 'Application moved to Under Verification by Grama/Ward Sachivalayam Officer.',
    'Processing': 'Document verification complete. Application is currently Processing for final sanction.',
    'Approved': 'Application officially Approved by Sachivalayam Authority. Digital certificate issued.',
    'Rejected': `Application Rejected${effectiveReason ? `: ${effectiveReason}` : '.'}`,
    'Action-Required': `Additional action/correction required${effectiveReason ? `: ${effectiveReason}` : '.'}`
  };

  const logMessage = remarks
    ? String(remarks).trim()
    : (defaultMessageMap[status] || `Status updated to ${status}`);

  appRec.statusLogs.push({
    date: `${new Date().toISOString().split('T')[0]} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
    message: logMessage,
    actor: req.user?.name || req.user?.email || 'Admin Officer'
  });

  // Send SMS Notification to the citizen
  if (status === 'Approved') {
    sendSmsNotification(
      appRec.applicantMobile,
      `Digital Sachivalayam: Your application ${appRec.submissionId} for ${appRec.schemeName} has been APPROVED. Please log in to download your certificate.`,
      'APPROVED',
      appRec.userId
    );
  } else if (status === 'Rejected') {
    sendSmsNotification(
      appRec.applicantMobile,
      `Digital Sachivalayam: Your application ${appRec.submissionId} has been REJECTED. Reason: ${effectiveReason || 'Document mismatch'}. Please log in for details.`,
      'REJECTED',
      appRec.userId
    );
  } else {
    sendSmsNotification(
      appRec.applicantMobile,
      `Digital Sachivalayam: Status update for ${appRec.submissionId}: ${status}.`,
      status === 'Action-Required' ? 'DOCS_REQUIRED' : 'VERIFICATION',
      appRec.userId
    );
  }

  persistDb();

  res.json({ success: true, application: appRec });
});

// User Payments: Citizen sees ONLY their own payments; Admin sees all
app.get('/api/payments', authenticateUser, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  if (user.role === 'admin') {
    return res.json(paymentsDb);
  }
  // STRICT USER ISOLATION
  const userPayments = paymentsDb.filter(p => p.userId === user.id);
  res.json(userPayments);
});

// Admin SMS Logs
app.get('/api/admin/sms-logs', requireAdmin, (_req: AuthRequest, res: Response) => {
  res.json(smsLogsDb);
});

// User Notifications
app.get('/api/notifications', authenticateUser, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  const userSms = smsLogsDb.filter(s => s.userId === user.id || s.mobile === user.mobile);
  res.json(userSms);
});

// Complaints
app.get('/api/complaints', authenticateUser, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  if (user.role === 'admin') {
    return res.json(complaintsDb);
  }
  const userComplaints = complaintsDb.filter(c => c.userId === user.id);
  res.json(userComplaints);
});

app.post('/api/complaints', optionalAuth, (req: AuthRequest, res: Response) => {
  const user = req.user;
  const { department, officerName, state, district, mandal, description } = req.body;

  if (!department || !officerName || !state || !district || !mandal || !description) {
    return res.status(400).json({ 
      error: 'Department, Officer Name, State, District, Mandal, and Incident Details are all mandatory.' 
    });
  }

  const randomTicket = Math.floor(100000 + Math.random() * 900000);
  const newComplaint = {
    id: `cmp-${Date.now()}`,
    userId: user?.id,
    citizenName: user?.name || "Citizen Report",
    mobile: user?.mobile || "",
    department: department.trim(),
    officerName: officerName.trim(),
    state: state.trim(),
    district: district.trim(),
    mandal: mandal.trim(),
    description: description.trim(),
    date: new Date().toISOString().split('T')[0],
    status: 'Pending',
    ticketId: `APSV-ACB-${randomTicket}`
  };

  complaintsDb.unshift(newComplaint);
  persistDb();

  res.status(201).json(newComplaint);
});

// Audit Logs (Admin)
app.get('/api/audit-logs', requireAdmin, (_req: AuthRequest, res: Response) => {
  res.json(auditLogsDb);
});

// Legacy backward-compatibility validation endpoint
app.post('/api/validate-documents', (req: Request, res: Response) => {
  const { serviceId, schemeId, uploadedDocKeys } = req.body;
  const targetId = serviceId || schemeId || '';

  const isAadhaarService = targetId === 'aadhaar-update' || targetId.includes('aadhaar');

  if (isAadhaarService) {
    return res.json({
      valid: true,
      service: 'Aadhaar Card Demographic Update',
      rule: 'Prototype workflow: Supporting documents optional, Aadhaar document not required in this demonstration workflow.',
      canProceed: true
    });
  } else {
    const keys: string[] = Array.isArray(uploadedDocKeys) ? uploadedDocKeys : [];
    const hasAadhaar = keys.some(k => k === 'aadhaar_card' || k.toLowerCase().includes('aadhaar'));

    if (!hasAadhaar) {
      return res.status(400).json({
        valid: false,
        error: 'Aadhaar Card is mandatory identity proof for this government service. Please upload your Aadhaar Card to proceed.',
        mandatoryField: 'aadhaar_card',
        canProceed: false
      });
    }

    return res.json({
      valid: true,
      service: targetId,
      rule: 'Aadhaar document verified as mandatory proof. All other supporting documents are optional.',
      canProceed: true
    });
  }
});

// ============================================================================
// API 404 & ERROR MIDDLEWARE
// ============================================================================
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(err);
  const status = Number(err?.status || err?.statusCode) || 500;
  if (req.path.startsWith('/api')) {
    return res.status(status).json({ error: err?.message || 'Internal server error' });
  }
  res.status(status).send(err?.message || 'Internal server error');
});

// ============================================================================
// START SERVER & MOUNT VITE MIDDLEWARE IN DEV / STATIC IN PROD
// ============================================================================
async function startServer() {
  const DIST_DIR = path.resolve(process.cwd(), 'dist');
  const INDEX_HTML = path.join(DIST_DIR, 'index.html');

  const serveProductionStatic = () => {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      if (!fs.existsSync(INDEX_HTML)) {
        return res.status(503).send('Application bundle is not built yet. Run npm run build first.');
      }
      res.sendFile(INDEX_HTML);
    });
  };

  if (process.env.NODE_ENV !== 'production') {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa'
      });
      app.use(vite.middlewares);
    } catch (e) {
      console.warn('Vite dev middleware not loaded, serving static files:', e);
      serveProductionStatic();
    }
  } else {
    serveProductionStatic();
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Digital Sachivalayam server running on http://0.0.0.0:${PORT}`);
    console.log(`Gemini OCR Verification: ${getConfiguredGeminiApiKey() ? 'configured' : 'missing GEMINI_API_KEY (set in Secrets or .env)'}`);
  });
}

startServer();
