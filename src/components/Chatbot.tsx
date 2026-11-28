import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Landmark, HelpCircle, ArrowRight } from 'lucide-react';

interface ChatbotProps {
  lang: 'EN' | 'TE';
  onQuickNavigate: (schemeId: string) => void;
}

interface Message {
  id: string;
  text: string;
  sender: 'bot' | 'user';
  timestamp: string;
}

export default function Chatbot({ lang, onQuickNavigate }: ChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: lang === 'EN' 
        ? "Hello! I am your Digital Sachivalayam Assistant. How can I help you today?" 
        : "నమస్కారం! నేను మీ డిజిటల్ సచివాలయం సహాయకుడిని. ఈరోజు మీకు ఏ సేవ గురించి సహాయం కావాలి?",
      sender: 'bot',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const questions = {
    EN: [
      { text: "How do I split my parent Rice Card?", tag: "ration" },
      { text: "What documents are required for Income certificate?", tag: "income" },
      { text: "Is there any fee for Pension schemes?", tag: "pension" },
      { text: "How to report if someone requests a bribe?", tag: "report" }
    ],
    TE: [
      { text: "రేషన్ కార్డు విభజన చేయడం ఎలా?", tag: "ration" },
      { text: "ఆదాయ సర్టిఫికేట్‌కు ఏ డాక్యుమెంట్లు కావాలి?", tag: "income" },
      { text: "పెన్షన్ల దరఖాస్తుకు రుసుము ఎంత?", tag: "pension" },
      { text: "ఎవరైనా లంచం అడిగితే ఎలా ఫిర్యాదు చేయాలి?", tag: "report" }
    ]
  }[lang];

  const handleSend = (text: string, tag?: string) => {
    if (!text.trim()) return;

    const userMsg: Message = {
      id: Math.random().toString(),
      text,
      sender: 'user',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');

    // Bot response logic
    setTimeout(() => {
      let responseText = '';
      
      const normalized = (tag || text).toLowerCase();

      if (normalized.includes('ration') || normalized.includes('రేషన్')) {
        responseText = lang === 'EN'
          ? "To split your parent Rice Card, click 'Details' on 'New Smart Rice Card Enrollment' from home. You need to upload split residential proofs and Aadhaar cards of splitting members. Portal fee is just ₹40.00."
          : "మీ పాత రేషన్ కార్డు నుండి విభజన కోసం హోమ్ పేజీలో 'న్యూ స్మార్ట్ రైస్ కార్డ్ నమోదు' క్లిక్ చేయండి. కొత్త నివాస చిరునామా మరియు సభ్యుల ఆధార్ కార్డులు అప్‌లోడ్ చేయాల్సి ఉంటుంది. రుసుము కేవలం ₹40.00.";
      } else if (normalized.includes('income') || normalized.includes('ఆదాయ')) {
        responseText = lang === 'EN'
          ? "Income Certificates require: 1) Self-declaration income proof from employer or Grama Revenue block, 2) Aadhaar card. Keep spelling identical! Standard official government rate is ₹35.00."
          : "ఆదాయ సర్టిఫికేట్ కోసం: 1) ఉపాధి సంస్థ లేదా విఆర్ఓ ద్వారా ధృవీకరించిన ఆదాయ స్వయం ప్రకటన పత్రం, 2) ఆధార్ కార్డు కాపీ కావాలి. ప్రభుత్వ సర్వీస్ రుసుము కేవలం ₹35.00.";
      } else if (normalized.includes('pension') || normalized.includes('పెన్షన్')) {
        responseText = lang === 'EN'
          ? "All social welfare pensions (Old Age, Widow, SADAREM Disabled) are 100% FREE! There is absolutely no government application charge (₹0.00). Keep away from intermediate agents."
          : "సచివాలయ పోర్టల్‌లో అన్ని రకాల పెన్షన్ దరఖాస్తులు 100% ఉచితం (₹0.00). లబ్ధిదారులు ఎవరికీ ఎటువంటి ఫీజు చెల్లించవలసిన అవసరం లేదు.";
      } else if (normalized.includes('report') || normalized.includes('లంచం')) {
        responseText = lang === 'EN'
          ? "Corruption is strictly prohibited. Go to 'Transparency Desk' navigation tab and file an alert under the Anti-Corruption vigilance Form. Your identity is fully encrypted."
          : "నిజాయితీ గల సేవలే మా ధ్యేయం. ఎవరైనా లంచం అడిగితే ఈ పోర్టల్ పైన ఉన్న 'పారదర్శకత వేదిక' ట్యాబ్‌కు వెళ్లి వెంటనే విజిలెన్స్ బ్యూరోకు ఆన్‌లైన్ ఫిర్యాదు చేయండి.";
      } else {
        responseText = lang === 'EN'
          ? "I am glad to guide you. You can browse our dedicated categories for Identity, Revenue Certificates, Ration Cards, Pensions, or Housing schemes on the Home Screen."
          : "నేను మీకు సహాయం చేయడానికి సిద్ధంగా ఉన్నాను. మా సచివాలయ సేవలైన ఆధార్ సవరణ, రెవెన్యూ పత్రాలు, రేషన్ కార్డు, పెన్షన్ లేదా ఉచిత ఇళ్ల పథకాల వివరాలు హోమ్ స్క్రీన్‌పై శాఖల వారీగా లభిస్తాయి.";
      }

      const botMsg: Message = {
        id: Math.random().toString(),
        text: responseText,
        sender: 'bot',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, botMsg]);
    }, 1000);
  };

  return (
    <div className="fixed bottom-6 right-6 z-55 flex flex-col items-end" id="citizen-assistant-chatbot">
      {/* Bot Floating Indicator */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="w-14 h-14 bg-gradient-to-tr from-blue-700 to-blue-800 text-white rounded-full flex items-center justify-center shadow-2xl cursor-pointer hover:scale-105 active:scale-95 duration-200 transform border-2 border-white animate-pulse-subtle"
          title="Citizen Chat Assistant"
          id="btn-chatbot-float"
        >
          <MessageSquare className="w-6 h-6" />
        </button>
      )}

      {/* Expanded Interactive chat overlay card */}
      {isOpen && (
        <div className="bg-white rounded-2xl w-80 md:w-96 h-[480px] shadow-2xl border border-slate-200 flex flex-col justify-between overflow-hidden animate-fade-in">
          {/* Box Header */}
          <div className="bg-blue-800 text-white p-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1 px-2 rounded-lg bg-emerald-500 text-slate-950 font-bold font-mono text-[10px]">
                HELP
              </div>
              <div>
                <h4 className="font-extrabold text-xs">Sachivalayam Assistant</h4>
                <p className="text-[10px] text-sky-200">Online support desk</p>
              </div>
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-full hover:bg-blue-750 text-blue-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Chats content scrolled */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50 text-xs">
            {messages.map((msg) => (
              <div 
                key={msg.id} 
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div className={`p-3 rounded-2xl max-w-[85%] leading-relaxed ${
                  msg.sender === 'user' 
                    ? 'bg-blue-800 text-white rounded-tr-none' 
                    : 'bg-white text-slate-800 border border-slate-200 shadow-xs rounded-tl-none'
                }`}>
                  <p className="m-0 font-medium">{msg.text}</p>
                </div>
                <span className="text-[9px] text-slate-400 font-mono mt-1 px-1">{msg.timestamp}</span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Preset Questions help */}
          <div className="p-2 border-t border-slate-100 bg-white space-y-1.5 shrink-0">
            <p className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest pl-1 m-0">Suggested Questions</p>
            <div className="flex flex-wrap gap-1">
              {questions.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(q.text, q.tag)}
                  className="px-2 py-1 bg-slate-50 border border-slate-200 text-slate-705 hover:bg-slate-100 transition rounded text-[10px] text-ellipsis truncate max-w-full font-medium cursor-pointer"
                >
                  {q.text}
                </button>
              ))}
            </div>
          </div>

          {/* Inputs Bar */}
          <div className="p-3 bg-slate-55 border-t border-slate-100 flex items-center shrink-0">
            <input
              type="text"
              placeholder={lang === 'EN' ? "Type citizen question..." : "ప్రశ్నను నమోదు చేయండి..."}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend(inputValue)}
              className="w-full px-3 py-2 bg-white text-slate-800 border border-slate-200 rounded-xl focus:border-blue-800 focus:outline-none text-xs"
            />
            <button
              onClick={() => handleSend(inputValue)}
              className="p-2 bg-blue-800 hover:bg-blue-850 text-white rounded-xl ml-2 shadow-xs cursor-pointer inline-flex items-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
