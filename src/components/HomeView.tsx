import React, { useState, useEffect, useRef } from 'react';
import { SchemeObj } from '../types';
import SachivalayamLogo from './SachivalayamLogo';
import { 
  Search, 
  ArrowRight, 
  ShieldCheck, 
  Clock, 
  CreditCard, 
  HelpCircle, 
  HeartPulse, 
  Award, 
  Fingerprint, 
  Coins, 
  Utensils, 
  Building, 
  LayoutGrid, 
  FileText, 
  Info,
  X
} from 'lucide-react';

interface HomeViewProps {
  schemes: SchemeObj[];
  lang: 'EN' | 'TE';
  selectedSchemeId?: string | null;
  onHighlightScheme?: (schemeId: string) => void;
  onLogoClick?: () => void;
  onSelectScheme: (scheme: SchemeObj, mode?: 'view' | 'apply') => void;
}

export default function HomeView({ schemes, lang, onHighlightScheme, onLogoClick, onSelectScheme }: HomeViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [suggestions, setSuggestions] = useState<SchemeObj[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // Multi-language translations
  const t = {
    EN: {
      heroTitle: "Citizen Service, Awareness and Tracking Platform",
      heroSub: "Official Government of Andhra Pradesh Grama/Ward Sachivalayam Portal. Apply for citizen services, verify required documents transparently, track processing timelines, and make digital payments straight from home.",
      searchPlaceholder: "Search for services (e.g. Income, Aadhaar, Rice Card, Pension, Water Tax, PAN...)",
      searchBtn: "Search Services",
      categories: "Select Service Category",
      all: "All Services",
      popular: "Current Andhra Pradesh Government Services",
      viewEligibility: "View Eligibility",
      applyNow: "Apply Now",
      freeStatus: "FREE – ₹0",
      paidStatus: "PAID",
      slaLabel: "Expected Processing",
      requiredDocsLabel: "Required Documents",
      howItWorks: "How Digital Sachivalayam Solves Citizen Inconvenience",
      step1Title: "1. Transparent Awareness",
      step1Desc: "Find exact eligibility criteria, verified government fees, and mandatory documents in simple Telugu & English before applying.",
      step2Title: "2. AI Document Verification",
      step2Desc: "Upload documents with intelligent AI OCR verification before payment. Mismatches are flagged to prevent office rejections.",
      step3Title: "3. Direct Settlement & Tracking",
      step3Desc: "Free services are completely ₹0. Paid services route 100% through state cyber treasury with official receipts and SMS alerts.",
      foundResults: "services available",
      noResults: "No matching services found.",
      recentSuggestions: "Matching Suggestions"
    },
    TE: {
      heroTitle: "పౌర సేవ, అవగాహన మరియు ట్రాకింగ్ వేదిక",
      heroSub: "ఆంధ్రప్రదేశ్ ప్రభుత్వం - గ్రామ/వార్డు సచివాలయం అధికారిక పోర్టల్. ఇళ్ల వద్ద నుండే సేవల కొరకు దరఖాస్తు చేసుకోండి, అవసరమైన పత్రాలను సులభంగా తెలుసుకోండి, గడువు తేదీలను ట్రాక్ చేయండి మరియు ఆన్‌లైన్ రుసుములు చెల్లించండి.",
      searchPlaceholder: "సేవలు లేదా పథకాల కొరకు వెతకండి (ఆదాయం, ఆధార్, రేషన్ కార్డు, పింఛను, పన్ను, పాన్...)",
      searchBtn: "శోధించండి",
      categories: "సేవా విభాగాన్ని ఎంచుకోండి",
      all: "అన్ని రకాల సేవలు",
      popular: "ప్రస్తుత ఆంధ్రప్రదేశ్ ప్రభుత్వ పౌర సేవలు",
      viewEligibility: "అర్హతలు చూడండి",
      applyNow: "దరఖాస్తు చేయండి",
      freeStatus: "ఉచితం – ₹0",
      paidStatus: "చెల్లింపు",
      slaLabel: "పరిష్కార గడువు",
      requiredDocsLabel: "కావలసిన పత్రాలు",
      howItWorks: "డిజిటల్ సచివాలయం మీ సమస్యలను ఎలా పరిష్కరిస్తుంది",
      step1Title: "1. సంపూర్ణ అవగాహన",
      step1Desc: "కార్యాలయాల చుట్టూ తిరగకుండా అవసరమైన పత్రాలు, ప్రభుత్వ ఫీజులు మరియు అర్హతల వివరాలను స్పష్టంగా తెలుసుకోండి.",
      step2Title: "2. AI డాక్యుమెంట్ వెరిఫికేషన్",
      step2Desc: "ఫీజు చెల్లించే ముందే పత్రాలను AI ద్వారా తనిఖీ చేసి తప్పులను సరిదిద్దుకోవచ్చు.",
      step3Title: "3. ట్రెజరీ చెల్లింపు & ట్రాకింగ్",
      step3Desc: "ఉచిత సేవలకు ₹0. చెల్లింపు సేవలకు ప్రభుత్వ సైబర్ ట్రెజరీ ద్వారా నేరుగా రశీదు మరియు ఎస్ఎంఎస్ అప్‌డేట్‌లు.",
      foundResults: "సేవలు అందుబాటులో ఉన్నాయి",
      noResults: "మీ శోధనకు తగిన సేవలు ఏవీ లభించలేదు.",
      recentSuggestions: "సరిపోలే సేవలు"
    }
  }[lang];

  // The 6 official Andhra Pradesh GSWS categories
  const categories = [
    { 
      id: 'AadhaarIdentity', 
      labelEn: 'A. Aadhaar & Identity', 
      labelTe: 'ఆధార్ & గుర్తింపు సేవలు', 
      icon: Fingerprint,
      accent: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' }
    },
    { 
      id: 'RevenueCertificates', 
      labelEn: 'B. Revenue & Certificates', 
      labelTe: 'రెవెన్యూ & ధృవీకరణ పత్రాలు', 
      icon: Award,
      accent: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' }
    },
    { 
      id: 'CivilSupplies', 
      labelEn: 'C. Civil Supplies & Rice Card', 
      labelTe: 'పౌర సరఫరాలు & రైస్ కార్డ్', 
      icon: Utensils,
      accent: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' }
    },
    { 
      id: 'BirthDeath', 
      labelEn: 'D. Birth & Death Services', 
      labelTe: 'జనన & మరణ సేవలు', 
      icon: HeartPulse,
      accent: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' }
    },
    { 
      id: 'WelfareSchemes', 
      labelEn: 'E. Welfare & Pension Schemes', 
      labelTe: 'సంక్షేమ పథకాలు & పింఛన్లు', 
      icon: Coins,
      accent: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' }
    },
    { 
      id: 'MunicipalUtility', 
      labelEn: 'F. Municipal & Utility Services', 
      labelTe: 'మునిసిపల్ & యుటిలిటీ సేవలు', 
      icon: Building,
      accent: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' }
    },
    { 
      id: 'All', 
      labelEn: 'All Public Services', 
      labelTe: 'అన్ని రకాల సేవలు', 
      icon: LayoutGrid,
      accent: { bg: 'bg-slate-100', text: 'text-slate-800', border: 'border-slate-300' }
    }
  ];

  // Dynamic Autocomplete search logic while typing
  useEffect(() => {
    const trimmed = searchTerm.trim().toLowerCase();
    if (trimmed.length > 0) {
      const matches = schemes.filter(s => {
        return (
          s.nameEN.toLowerCase().includes(trimmed) ||
          s.nameTE.toLowerCase().includes(trimmed) ||
          s.category.toLowerCase().includes(trimmed) ||
          s.descEN.toLowerCase().includes(trimmed) ||
          s.descTE.toLowerCase().includes(trimmed) ||
          s.departmentEN.toLowerCase().includes(trimmed) ||
          s.departmentTE.toLowerCase().includes(trimmed) ||
          s.id.toLowerCase().includes(trimmed)
        );
      });
      setSuggestions(matches.slice(0, 6));
      setShowSuggestions(true);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  }, [searchTerm, schemes]);

  // Close suggestions when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter schemes for grid based on search text and selected category
  const filteredSchemes = schemes.filter(scheme => {
    const matchesCategory = selectedCategory === 'All' || scheme.category === selectedCategory;
    const searchLow = searchTerm.toLowerCase().trim();
    if (!searchLow) return matchesCategory;

    const nameEnMatch = scheme.nameEN.toLowerCase().includes(searchLow);
    const nameTeMatch = scheme.nameTE.toLowerCase().includes(searchLow);
    const descEnMatch = scheme.descEN.toLowerCase().includes(searchLow);
    const descTeMatch = scheme.descTE.toLowerCase().includes(searchLow);
    const deptEnMatch = (scheme.departmentEN || '').toLowerCase().includes(searchLow);
    const deptTeMatch = (scheme.departmentTE || '').toLowerCase().includes(searchLow);
    const idMatch = scheme.id.toLowerCase().includes(searchLow);
    
    const matchesSearch = nameEnMatch || nameTeMatch || descEnMatch || descTeMatch || deptEnMatch || deptTeMatch || idMatch;

    return matchesCategory && matchesSearch;
  });

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setShowSuggestions(false);
    // Smooth scroll down to the filtered results section
    const el = document.getElementById('schemes-grid-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectSuggestion = (scheme: SchemeObj) => {
    setSearchTerm(lang === 'EN' ? scheme.nameEN : scheme.nameTE);
    setShowSuggestions(false);
    onSelectScheme(scheme, 'view');
  };

  return (
    <div className="space-y-10" id="home-view-container">
      
      {/* ========================================================================= */}
      {/* 1. HERO BANNER WITH FUNCTIONAL SEARCH & AUTOCOMPLETE                      */}
      {/* ========================================================================= */}
      <section 
        className="bg-gradient-to-tr from-blue-900 via-blue-950 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 md:p-10 lg:p-12 shadow-xl relative overflow-hidden border-b-4 border-emerald-600/60" 
        id="home-hero"
      >
        <div className="absolute -left-12 -top-12 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -right-12 -bottom-12 w-80 h-80 bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 md:gap-10">
          
          {/* LEFT SIDE: Official Andhra Pradesh Government Emblem Logo */}
          <button
            type="button"
            onClick={() => {
              if (onLogoClick) onLogoClick();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex flex-col items-center justify-center shrink-0 group cursor-pointer bg-transparent border-0 p-0"
            id="banner-sachivalayam-logo"
            title="Digital Sachivalayam Home"
          >
            <div className="relative p-2 rounded-full bg-white shadow-2xl group-hover:scale-105 transition-transform duration-300 ring-4 ring-emerald-400/40">
              <SachivalayamLogo size="xl" />
            </div>
            <div className="mt-3 text-center">
              <span className="text-[11px] font-black uppercase tracking-widest text-emerald-300 block">
                ఆంధ్రప్రదేశ్ ప్రభుత్వం
              </span>
              <span className="text-[10px] font-bold tracking-wider text-sky-200 block">
                GOVERNMENT OF ANDHRA PRADESH
              </span>
            </div>
          </button>

          {/* RIGHT SIDE: Banner Text and Search Bar */}
          <div className="flex-1 text-center md:text-left space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-700/40 border border-emerald-400/30 text-emerald-200 text-[10px] sm:text-xs font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              100% Corruption-Free Citizen Services Portal
            </div>

            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              {t.heroTitle}
            </h2>

            <p className="text-xs md:text-sm text-blue-100/90 leading-relaxed font-medium">
              {t.heroSub}
            </p>

            {/* Main Search Bar Form with Autocomplete */}
            <div className="relative mt-3 w-full max-w-xl mx-auto md:mx-0" ref={searchContainerRef} id="search-bar-wrapper">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-3.5 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input 
                    type="text"
                    placeholder={t.searchPlaceholder}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onFocus={() => {
                      if (searchTerm.trim().length > 0) setShowSuggestions(true);
                    }}
                    className="w-full bg-white text-slate-800 rounded-2xl pl-11 pr-9 py-3 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xl text-xs placeholder-slate-400 font-bold border border-slate-200"
                    id="homepage-service-search-input"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm('');
                        setSuggestions([]);
                        setShowSuggestions(false);
                      }}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 p-0.5"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-2xl shadow-lg transition flex items-center gap-1.5 cursor-pointer uppercase tracking-wider shrink-0"
                  id="homepage-service-search-btn"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.searchBtn}</span>
                </button>
              </form>

              {/* Autocomplete Suggestions Dropdown */}
              {showSuggestions && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-50 text-left animate-fade-in divide-y divide-slate-100">
                  <div className="bg-slate-50 px-4 py-2 text-[10px] font-black uppercase text-slate-400 tracking-wider">
                    {t.recentSuggestions} ({suggestions.length})
                  </div>
                  {suggestions.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      {t.noResults}
                    </div>
                  ) : (
                    suggestions.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => handleSelectSuggestion(item)}
                        className="p-3.5 hover:bg-blue-50 transition cursor-pointer flex items-center justify-between gap-3 group"
                      >
                        <div className="overflow-hidden">
                          <h5 className="font-extrabold text-slate-900 text-xs group-hover:text-blue-800 truncate">
                            {lang === 'EN' ? item.nameEN : item.nameTE}
                          </h5>
                          <p className="text-[11px] text-slate-500 truncate">
                            {lang === 'EN' ? item.departmentEN : item.departmentTE}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                          item.isFree ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-50 text-blue-800'
                        }`}>
                          {item.isFree ? 'FREE' : `₹${item.officialFee}`}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1 text-[11px] text-blue-200/90">
              <span className="bg-white/10 px-2.5 py-1 rounded-lg border border-white/10">🏛️ Grama/Ward Direct</span>
              <span className="bg-white/10 px-2.5 py-1 rounded-lg border border-white/10">🛡️ AI Pre-Verification</span>
              <span className="bg-white/10 px-2.5 py-1 rounded-lg border border-white/10">⚡ Direct Bank Settlement</span>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 2. SELECT CATEGORY TILES                                                  */}
      {/* ========================================================================= */}
      <section className="space-y-4" id="category-scroller">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest border-l-4 border-blue-800 pl-3">
            {t.categories}
          </h3>
          <span className="text-xs text-slate-400 font-medium">
            {filteredSchemes.length} {t.foundResults}
          </span>
        </div>
        
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all duration-200 flex flex-col justify-between h-28 shadow-xs hover:-translate-y-1 ${
                  isSelected 
                    ? 'border-blue-800 bg-blue-50 text-blue-900 ring-4 ring-blue-800/10 shadow-md' 
                    : 'border-slate-200 bg-white hover:border-slate-350 text-slate-800 hover:shadow-md'
                }`}
                id={`cat-tile-${cat.id}`}
                title={lang === 'EN' ? cat.labelEn : cat.labelTe}
              >
                <div className={`p-2 rounded-xl w-fit border transition-colors ${
                  isSelected 
                    ? 'bg-blue-800 text-white border-blue-900 shadow-xs' 
                    : `${cat.accent.bg} ${cat.accent.text} ${cat.accent.border}`
                }`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`text-[11px] uppercase tracking-wider font-extrabold leading-tight line-clamp-2 ${
                  isSelected ? 'text-blue-950 font-black' : 'text-slate-800'
                }`}>
                  {lang === 'EN' ? cat.labelEn : cat.labelTe}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 3. SERVICE CARDS WITH DUAL ACTIONS                                        */}
      {/* ========================================================================= */}
      <section className="space-y-4" id="schemes-grid-section">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest border-l-4 border-blue-800 pl-3">
            {t.popular}
          </h3>
          {(selectedCategory !== 'All' || searchTerm) && (
            <button 
              onClick={() => {
                setSelectedCategory('All');
                setSearchTerm('');
              }} 
              className="text-xs text-blue-700 hover:text-blue-900 font-bold cursor-pointer hover:underline animate-fade-in"
            >
              Reset Filters
            </button>
          )}
        </div>

        {filteredSchemes.length === 0 ? (
          <div className="bg-white rounded-2xl py-12 px-6 border border-slate-200 text-center text-slate-500 text-sm animate-fade-in">
            <HelpCircle className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="font-bold">{t.noResults}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
            {filteredSchemes.map((scheme) => {
              const isFree = scheme.isFree || scheme.officialFee === 0;
              const isAadhaarService = scheme.id === 'aadhaar-update' || scheme.nameEN.toLowerCase().includes('aadhaar demographic');

              return (
                <div 
                  key={scheme.id}
                  onClick={() => onHighlightScheme && onHighlightScheme(scheme.id)}
                  className="bg-white border border-slate-200 rounded-2xl shadow-xs transition-all duration-200 ease-out flex flex-col justify-between overflow-hidden group cursor-pointer hover:bg-blue-50/75 hover:border-blue-600 hover:shadow-xl hover:scale-[1.02]"
                  id={`scheme-card-${scheme.id}`}
                >
                  <div className={`h-1.5 w-full ${
                    scheme.category === 'AadhaarIdentity' ? 'bg-blue-600' :
                    scheme.category === 'RevenueCertificates' ? 'bg-emerald-600' :
                    scheme.category === 'CivilSupplies' ? 'bg-amber-600' :
                    scheme.category === 'BirthDeath' ? 'bg-rose-600' :
                    scheme.category === 'WelfareSchemes' ? 'bg-purple-600' : 'bg-teal-600'
                  }`} />

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      {/* Fee Badge (Pointer-only hover highlight, no permanent selection) */}
                      <div className="flex items-center justify-end pb-2 gap-2">
                        <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full font-mono shrink-0 shadow-xs ${
                          isFree 
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                            : 'bg-blue-50 text-blue-800 border border-blue-200'
                        }`}>
                          {isFree ? t.freeStatus : `₹${scheme.officialFee.toFixed(2)}`}
                        </span>
                      </div>

                      {/* Service Name */}
                      <h4 className="duration-200 transition-colors text-base leading-snug font-extrabold text-slate-900 group-hover:text-blue-800">
                        {lang === 'EN' ? scheme.nameEN : scheme.nameTE}
                      </h4>

                      {/* Short Description */}
                      <p className="text-slate-600 text-xs mt-2 line-clamp-2 leading-relaxed font-normal">
                        {lang === 'EN' ? scheme.descEN : scheme.descTE}
                      </p>

                      {/* Metadata Row */}
                      <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-[11px]">
                        <div className="flex items-center justify-between text-slate-500">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {t.slaLabel}:
                          </span>
                          <span className="font-bold text-slate-800">
                            {lang === 'EN' ? (scheme.slaTextEN || `${scheme.slaDays} Days`) : (scheme.slaTextTE || `${scheme.slaDays} రోజులు`)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-slate-500">
                          <span className="flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-slate-400" />
                            {t.requiredDocsLabel}:
                          </span>
                          <span className="font-bold text-slate-800">
                            {isAadhaarService 
                              ? (lang === 'EN' ? 'Prototype: Optional' : 'ప్రోటోటైప్: ఐచ్ఛికం')
                              : (lang === 'EN' ? 'Aadhaar Mandatory' : 'ఆధార్ తప్పనిసరి')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons: View Eligibility and Apply Now */}
                    <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onHighlightScheme && onHighlightScheme(scheme.id);
                          onSelectScheme(scheme, 'view');
                        }}
                        className="flex-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-all duration-200 hover:scale-[1.02] flex items-center justify-center gap-1.5 cursor-pointer"
                        id={`btn-view-${scheme.id}`}
                      >
                        <Info className="w-3.5 h-3.5 text-slate-500" />
                        <span>{t.viewEligibility}</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onHighlightScheme && onHighlightScheme(scheme.id);
                          onSelectScheme(scheme, 'apply');
                        }}
                        className="flex-1 py-2 px-3 bg-blue-800 hover:bg-blue-900 text-white font-extrabold text-xs rounded-xl shadow-sm hover:shadow-md transition-all duration-200 hover:scale-[1.02] flex items-center justify-center gap-1.5 cursor-pointer"
                        id={`btn-apply-${scheme.id}`}
                      >
                        <span>{t.applyNow}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Explanatory 3-Step Banner */}
      <section className="bg-slate-100/70 border border-slate-200/80 rounded-2xl p-6 md:p-10 animate-fade-in" id="explanation-banner">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest text-center pb-8 flex items-center justify-center gap-2 font-mono">
          <Clock className="w-4 h-4 text-slate-400" />
          {t.howItWorks}
        </h3>

        <div className="max-w-3xl mx-auto relative pl-8 md:pl-12 border-l-2 border-slate-200/80 space-y-10">
          <div className="relative group">
            <span className="absolute -left-[45px] md:-left-[57px] top-1.5 w-8 h-8 rounded-full bg-blue-800 text-white font-extrabold text-sm flex items-center justify-center shadow-md border-2 border-white group-hover:scale-110 transition-transform">
              1
            </span>
            <div className="bg-white p-6 rounded-2xl border border-slate-150 shadow-xs hover:shadow-md transition-all text-left">
              <h4 className="text-slate-900 font-extrabold text-base mb-2 flex items-center gap-2">
                <Search className="w-4.5 h-4.5 text-blue-700" />
                {t.step1Title}
              </h4>
              <p className="text-slate-600 text-xs md:text-sm leading-relaxed">{t.step1Desc}</p>
            </div>
          </div>

          <div className="relative group">
            <span className="absolute -left-[45px] md:-left-[57px] top-1.5 w-8 h-8 rounded-full bg-blue-800 text-white font-extrabold text-sm flex items-center justify-center shadow-md border-2 border-white group-hover:scale-110 transition-transform">
              2
            </span>
            <div className="bg-white p-6 rounded-2xl border border-slate-150 shadow-xs hover:shadow-md transition-all text-left">
              <h4 className="text-slate-900 font-extrabold text-base mb-2 flex items-center gap-2">
                <ShieldCheck className="w-4.5 h-4.5 text-blue-700" />
                {t.step2Title}
              </h4>
              <p className="text-slate-600 text-xs md:text-sm leading-relaxed">{t.step2Desc}</p>
            </div>
          </div>

          <div className="relative group">
            <span className="absolute -left-[45px] md:-left-[57px] top-1.5 w-8 h-8 rounded-full bg-blue-800 text-white font-extrabold text-sm flex items-center justify-center shadow-md border-2 border-white group-hover:scale-110 transition-transform">
              3
            </span>
            <div className="bg-white p-6 rounded-2xl border border-slate-150 shadow-xs hover:shadow-md transition-all text-left">
              <h4 className="text-slate-900 font-extrabold text-base mb-2 flex items-center gap-2">
                <CreditCard className="w-4.5 h-4.5 text-blue-700" />
                {t.step3Title}
              </h4>
              <p className="text-slate-600 text-xs md:text-sm leading-relaxed">{t.step3Desc}</p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
