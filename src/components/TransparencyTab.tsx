import React, { useState } from 'react';
import { ComplaintRecord } from '../types';
import { AP_DISTRICTS } from '../data/andhraLocations';
import { 
  ShieldAlert, 
  Scale, 
  AlertOctagon, 
  Send,
  CheckCircle,
  AlertCircle
} from 'lucide-react';

interface TransparencyTabProps {
  complaints: ComplaintRecord[];
  onAddComplaint: (complaint: ComplaintRecord) => void;
  lang: 'EN' | 'TE';
}

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Telangana",
  "Karnataka",
  "Tamil Nadu",
  "Odisha",
  "Kerala",
  "Maharashtra",
  "Chhattisgarh",
  "Delhi",
  "Other State"
];

export default function TransparencyTab({ complaints, onAddComplaint, lang }: TransparencyTabProps) {
  // Report form states
  const [dept, setDept] = useState('Revenue & Certificates Department');
  const [officerName, setOfficerName] = useState('');
  const [state, setState] = useState('Andhra Pradesh');
  const [district, setDistrict] = useState(AP_DISTRICTS[0].district);
  const [mandal, setMandal] = useState(AP_DISTRICTS[0].mandals[0]?.name || 'Visakhapatnam Urban');
  const [desc, setDesc] = useState('');
  
  const [validationError, setValidationError] = useState<string | null>(null);
  const [successTicket, setSuccessTicket] = useState<string | null>(null);

  // Available mandals for currently selected district
  const selectedDistrictObj = AP_DISTRICTS.find(d => d.district === district) || AP_DISTRICTS[0];
  const mandalsList = selectedDistrictObj.mandals;

  const handleDistrictChange = (newDistrict: string) => {
    setDistrict(newDistrict);
    const dObj = AP_DISTRICTS.find(d => d.district === newDistrict);
    if (dObj && dObj.mandals.length > 0) {
      setMandal(dObj.mandals[0].name);
    }
  };

  const handleComplaintSub = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Mandatory Field Validations
    if (!dept.trim()) {
      setValidationError(lang === 'EN' ? "Please select the Department." : "దయచేసి సంబంధిత శాఖను ఎంచుకోండి.");
      return;
    }

    if (!officerName.trim()) {
      setValidationError(lang === 'EN' ? "Officer Name is mandatory. Please provide the officer's name." : "అధికారి పేరు తప్పనిసరి. దయచేసి అధికారి పేరును నమోదు చేయండి.");
      return;
    }

    if (!state.trim()) {
      setValidationError(lang === 'EN' ? "State is mandatory. Please select a State." : "రాష్ట్రం తప్పనిసరి. దయచేసి రాష్ట్రాన్ని ఎంచుకోండి.");
      return;
    }

    if (!district.trim()) {
      setValidationError(lang === 'EN' ? "District is mandatory. Please select a District." : "జిల్లా తప్పనిసరి. దయచేసి జిల్లాను ఎంచుకోండి.");
      return;
    }

    if (!mandal.trim()) {
      setValidationError(lang === 'EN' ? "Mandal is mandatory. Please select a Mandal." : "మండలం తప్పనిసరి. దయచేసి మండలాన్ని ఎంచుకోండి.");
      return;
    }

    if (!desc.trim()) {
      setValidationError(lang === 'EN' ? "Incident Details are mandatory. Please describe what happened in detail." : "సంఘటన వివరాలు తప్పనిసరి. దయచేసి పూర్తి వివరాలను వివరించండి.");
      return;
    }

    const ticketId = 'APSV-ACB-' + Math.floor(100000 + Math.random() * 900000);
    const newRecord: ComplaintRecord = {
      id: `cmp-${Date.now()}`,
      citizenName: "Citizen Report",
      mobile: "",
      department: dept.trim(),
      officerName: officerName.trim(),
      state: state.trim(),
      district: district.trim(),
      mandal: mandal.trim(),
      description: desc.trim(),
      date: new Date().toISOString().split('T')[0],
      status: 'Pending',
      ticketId
    };

    onAddComplaint(newRecord);
    setSuccessTicket(ticketId);
    setDesc('');
    setOfficerName('');
    setValidationError(null);
  };

  const t = {
    EN: {
      antiTitle: "Report Portal Fraud & Corruption",
      antiSub: "Help us build a transparent, corruption-free public service. Report any fraudulent activity, bribery demands, or harassment.",
      complaintHeader: "Report Corruption or Misuse of Power",
      formDept: "Department *",
      formOfficer: "Officer Name *",
      formState: "State *",
      formDistrict: "District *",
      formMandal: "Mandal *",
      formDetails: "Incident Details *",
      formDescriptionPlaceholder: "Elaborate what happened in detail (Date, time, location, requested amount or improper demand)...",
      formBtn: "Submit Complaint",
      ticketSuccess: "Complaint Registered Successfully!",
      ticketNo: "Reference Ticket Number",
      ticketNote: "Your complaint has been recorded with local administrative vigilance. Keep this ticket reference number for follow-up.",
      historyTitle: "Registered Complaints History"
    },
    TE: {
      antiTitle: "అక్రమాలు & లంచాలపై ఫిర్యాదు (Report Corruption)",
      antiSub: "పారదర్శక, అవినీతి రహిత ప్రజా పాలన కోసం లంచం లేదా అధికార దుర్వినియోగం జరిగినప్పుడు ఇక్కడ నివేదించండి.",
      complaintHeader: "అవినీతి లేదా అధికార దుర్వినియోగం పై ఫిర్యాదు",
      formDept: "సంబంధిత ప్రభుత్వ శాఖ *",
      formOfficer: "అధికారి పేరు *",
      formState: "రాష్ట్రం *",
      formDistrict: "జిల్లా *",
      formMandal: "మండలం *",
      formDetails: "సంఘటన వివరాలు *",
      formDescriptionPlaceholder: "ఏమి జరిగిందో పూర్తి వివరంగా వివరించండి (తేదీ, ప్రదేశం, డిమాండ్ చేసిన లంచం మొదలైనవి)...",
      formBtn: "ఫిర్యాదు సమర్పించండి",
      ticketSuccess: "ఫిర్యాదు విజయవంతంగా నమోదైంది!",
      ticketNo: "ఫిర్యాదు టికెట్ నెంబర్",
      ticketNote: "మీ ఫిర్యాదు నిఘా పరిశీలన కోసం రికార్డు చేయబడింది. భవిష్యత్తు ట్రాకింగ్ కోసం ఈ నంబర్‌ను భద్రపరుచుకోండి.",
      historyTitle: "నమోదైన ఫిర్యాదుల చరిత్ర"
    }
  }[lang];

  return (
    <div className="space-y-8 animate-fade-in max-w-2xl mx-auto" id="transparency-tab-root">
      
      {/* Banner introduction */}
      <section className="bg-gradient-to-r from-red-800 to-rose-950 text-white rounded-2xl p-6 md:p-8 flex items-center justify-between shadow-lg border-b-4 border-red-500">
        <div className="space-y-2 text-left">
          <h2 className="text-xl md:text-2xl font-extrabold tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
            {t.antiTitle}
          </h2>
          <p className="text-xs md:text-sm text-rose-100 font-medium leading-relaxed">
            {t.antiSub}
          </p>
        </div>
        <div className="hidden sm:block shrink-0">
          <Scale className="w-12 h-12 opacity-30 text-rose-100" />
        </div>
      </section>

      {/* Dynamic Corruption grievance Report Section */}
      <div className="space-y-6">
        <section className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-md text-left space-y-5">
          <h3 className="text-slate-900 font-extrabold text-base border-b border-slate-150 pb-3 m-0 flex items-center gap-2 text-red-700">
            <AlertOctagon className="w-5 h-5 text-red-600" />
            <span>{t.complaintHeader}</span>
          </h3>

          {/* Validation error display */}
          {validationError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-bold flex items-center gap-2 animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{validationError}</span>
            </div>
          )}

          {successTicket ? (
            <div className="bg-emerald-50 border-2 border-emerald-200 rounded-xl p-6 text-center space-y-4 animate-fade-in">
              <CheckCircle className="w-12 h-12 text-emerald-600 mx-auto" />
              <div>
                <h4 className="font-extrabold text-base text-emerald-950">{t.ticketSuccess}</h4>
                <p className="text-xs text-slate-500 font-mono mt-1.5">{t.ticketNo}: <strong className="text-slate-900 font-bold">{successTicket}</strong></p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed font-normal">
                {t.ticketNote}
              </p>
              <button
                onClick={() => setSuccessTicket(null)}
                className="px-5 py-2 bg-white border border-emerald-300 text-xs text-emerald-800 rounded-xl cursor-pointer hover:bg-emerald-50 transition font-bold"
              >
                File Another Complaint
              </button>
            </div>
          ) : (
            <form onSubmit={handleComplaintSub} className="space-y-4 text-xs font-semibold">
              {/* 1. Department Selection (Mandatory) */}
              <div className="space-y-1.5">
                <label className="text-slate-700 block text-xs font-bold">
                  {t.formDept}
                </label>
                <select 
                  value={dept} 
                  onChange={(e) => setDept(e.target.value)}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500 text-slate-800 font-medium cursor-pointer"
                >
                  <option value="Revenue & Certificates Department">Revenue & Certificates Department</option>
                  <option value="Civil Supplies (Ration Cards)">Civil Supplies (Ration Cards)</option>
                  <option value="Social Welfare Bureau (Pensions)">Social Welfare Bureau (Pensions)</option>
                  <option value="Municipal Planning & Lands">Municipal Planning & Lands</option>
                  <option value="Grama Sachivalayam Volunteer Network">Grama Sachivalayam Volunteer Network</option>
                  <option value="Panchayat Raj & Rural Development">Panchayat Raj & Rural Development</option>
                  <option value="Energy & Utilities Department">Energy & Utilities Department</option>
                </select>
              </div>

              {/* 2. Officer Name (Mandatory) */}
              <div className="space-y-1.5">
                <label className="text-slate-700 block text-xs font-bold">
                  {t.formOfficer}
                </label>
                <input
                  type="text"
                  placeholder="Enter the officer's or staff member's name"
                  value={officerName}
                  onChange={(e) => setOfficerName(e.target.value)}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500 placeholder-slate-400 font-medium text-slate-900"
                />
              </div>

              {/* 3. Incident Location: State, District, Mandal (Mandatory) */}
              <div className="space-y-1.5 pt-1">
                <label className="text-slate-700 block text-xs font-bold">
                  {t.formState}
                </label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  required
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500 text-slate-800 font-medium cursor-pointer"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* District */}
                <div className="space-y-1.5">
                  <label className="text-slate-700 block text-xs font-bold">
                    {t.formDistrict}
                  </label>
                  <select
                    value={district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    required
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500 text-slate-800 font-medium cursor-pointer"
                  >
                    {AP_DISTRICTS.map((d) => (
                      <option key={d.district} value={d.district}>
                        {d.district} ({d.districtTe})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Mandal */}
                <div className="space-y-1.5">
                  <label className="text-slate-700 block text-xs font-bold">
                    {t.formMandal}
                  </label>
                  <select
                    value={mandal}
                    onChange={(e) => setMandal(e.target.value)}
                    required
                    className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500 text-slate-800 font-medium cursor-pointer"
                  >
                    {mandalsList.map((m) => (
                      <option key={m.name} value={m.name}>
                        {m.name} ({m.nameTe})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 4. Incident Details (Mandatory) */}
              <div className="space-y-1.5">
                <label className="text-slate-700 block text-xs font-bold">
                  {t.formDetails}
                </label>
                <textarea
                  placeholder={t.formDescriptionPlaceholder}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  required
                  rows={4}
                  className="w-full border border-slate-250 rounded-xl bg-slate-50 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500 placeholder-slate-400 font-medium text-slate-900"
                />
              </div>

              {/* Red Report Button */}
              <button
                type="submit"
                className="w-full py-3 bg-red-650 hover:bg-red-700 text-white rounded-xl shadow-lg font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition duration-150 text-xs"
                id="submit-complaint-btn"
              >
                <Send className="w-4 h-4" />
                <span>{t.formBtn}</span>
              </button>
            </form>
          )}
        </section>

        {/* Active complaints logs list */}
        {complaints.length > 0 && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-md text-left space-y-4 animate-fade-in">
            <h3 className="text-slate-900 font-extrabold text-sm border-b border-slate-150 pb-2.5 m-0 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              <span>{t.historyTitle}</span>
            </h3>

            <div className="space-y-3">
              {complaints.map((item) => (
                <div key={item.id} className="p-4 border border-slate-150 rounded-xl space-y-2 text-xs bg-slate-50/50">
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-[10px] text-slate-400 font-bold">
                      REF: {item.ticketId}
                    </span>
                    <span className="text-[10px] py-0.5 px-2.5 font-bold uppercase rounded-full bg-red-50 border border-red-200 text-red-700">
                      {item.status}
                    </span>
                  </div>
                  
                  <div>
                    <p className="font-bold text-slate-900 m-0 text-xs">{item.department}</p>
                    {item.officerName && (
                      <p className="text-[11px] text-red-800 font-semibold m-0 mt-0.5">
                        Officer: {item.officerName} {item.district ? `(${item.mandal}, ${item.district}, ${item.state || 'AP'})` : ''}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-600 m-0 mt-1 leading-relaxed font-normal">{item.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
