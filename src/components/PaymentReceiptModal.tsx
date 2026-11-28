import React from 'react';
import { PaymentReceipt } from '../types';
import SachivalayamLogo from './SachivalayamLogo';
import { Printer, CheckCircle2, X, Download, ShieldCheck, Building2 } from 'lucide-react';

interface PaymentReceiptModalProps {
  receipt: PaymentReceipt;
  onClose: () => void;
  lang: 'EN' | 'TE';
}

export default function PaymentReceiptModal({ receipt, onClose, lang }: PaymentReceiptModalProps) {
  const handlePrint = () => {
    window.print();
  };

  const t = {
    EN: {
      title: "Government of Andhra Pradesh - Treasury e-Receipt",
      sub: "Comprehensive Financial Management System (CFMS) • Cyber Treasury",
      receiptNo: "Receipt / Challan No",
      orderId: "Government Order ID",
      txnId: "Bank Transaction ID",
      service: "Citizen Service",
      citizen: "Applicant / Payer Name",
      date: "Payment Timestamp",
      mode: "Payment Channel",
      statutory: "Statutory Government Fee",
      serviceCharge: "Sachivalayam Service Charge",
      totalPaid: "Total Amount Received",
      status: "Transaction Status",
      successText: "COMPLETED / RECONCILED WITH STATE TREASURY",
      printBtn: "Print / Save Receipt",
      closeBtn: "Close Receipt",
      notice: "This is a computer-generated official payment voucher verified with digital treasury signatures. No physical signature is required under IT Act Section 4."
    },
    TE: {
      title: "ఆంధ్రప్రదేశ్ ప్రభుత్వం - ట్రెజరీ ఇ-రశీదు",
      sub: "సమగ్ర ఆర్థిక నిర్వహణ వ్యవస్థ (CFMS) • సైబర్ ట్రెజరీ",
      receiptNo: "రశీదు / చలానా నంబర్",
      orderId: "ప్రభుత్వ ఆర్డర్ ఐడీ",
      txnId: "బ్యాంక్ లావాదేవీ సంఖ్య (Txn ID)",
      service: "పౌర సేవ పేరు",
      citizen: "చెల్లింపుదారుని పేరు",
      date: "చెల్లించిన సమయం",
      mode: "చెల్లింపు విధానం",
      statutory: "చట్టబద్ధ ప్రభుత్వ రుసుము",
      serviceCharge: "సచివాలయ పోర్టల్ నిర్వహణ ఛార్జీ",
      totalPaid: "మొత్తం జమ అయిన మొత్తం",
      status: "లావాదేవీ స్థితి",
      successText: "విజయవంతం / ప్రభుత్వ ఖజానాకు చేరినది",
      printBtn: "రశీదు ప్రింట్ / సేవ్ చేయండి",
      closeBtn: "మూసివేయండి",
      notice: "ఇది కంప్యూటర్ ద్వారా రూపొందించబడిన అధికారిక ప్రభుత్వ చెల్లింపు రశీదు. భౌతిక సంతకం అవసరం లేదు."
    }
  }[lang];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto animate-fade-in" id="receipt-modal-backdrop">
      <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden my-6">
        
        {/* Top Header */}
        <div className="bg-gradient-to-r from-emerald-800 via-emerald-900 to-teal-950 text-white p-5 sm:p-6 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white p-1.5 rounded-full hover:bg-white/10 transition cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="flex items-center justify-center gap-3 mb-2">
            <SachivalayamLogo size="md" className="w-12 h-12 bg-white rounded-full p-0.5" />
            <div className="text-left">
              <h3 className="text-base sm:text-lg font-black tracking-tight leading-tight">
                {t.title}
              </h3>
              <p className="text-[11px] text-emerald-200 font-medium">
                {t.sub}
              </p>
            </div>
          </div>
          
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-700/60 border border-emerald-400/30 text-emerald-100 text-xs font-bold mt-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
            <span>{t.successText}</span>
          </div>
        </div>

        {/* Printable Challan Body */}
        <div className="p-6 space-y-6 text-left" id="printable-challan-voucher">
          
          {/* Key Identifiers Grid */}
          <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200/80 text-xs">
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {t.receiptNo}
              </span>
              <span className="font-mono font-extrabold text-slate-900 text-sm">
                {receipt.receiptNumber}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {t.txnId}
              </span>
              <span className="font-mono font-extrabold text-slate-900 text-sm">
                {receipt.transactionId}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {t.orderId}
              </span>
              <span className="font-mono font-semibold text-slate-700">
                {receipt.orderId}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                {t.date}
              </span>
              <span className="font-semibold text-slate-700">
                {receipt.date}
              </span>
            </div>
          </div>

          {/* Citizen & Service Details */}
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">{t.citizen}</span>
              <span className="font-bold text-slate-900">{receipt.applicantName}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">{t.service}</span>
              <span className="font-bold text-slate-900">{receipt.serviceName}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">{t.mode}</span>
              <span className="font-semibold text-slate-800">{receipt.paymentMode}</span>
            </div>
          </div>

          {/* Itemized Fee Breakdown Table */}
          <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
            <div className="bg-slate-100 px-4 py-2 font-bold text-slate-700 text-[11px] uppercase tracking-wider">
              Itemized Government Account Heads
            </div>
            <div className="p-4 space-y-2">
              <div className="flex justify-between text-slate-600">
                <span>{t.statutory} (Head 0029-Land Rev/Statutory)</span>
                <span className="font-mono font-bold">₹{receipt.statutoryFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{t.serviceCharge} (GSWS e-Portal User Charges)</span>
                <span className="font-mono font-bold">₹{receipt.serviceCharge.toFixed(2)}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between font-extrabold text-sm text-slate-900">
                <span>{t.totalPaid}</span>
                <span className="font-mono text-emerald-700 text-base">₹{receipt.amount.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* QR Code and Government Seal */}
          <div className="flex items-center justify-between p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-100">
            <div className="flex items-center gap-3">
              {/* Simulated QR Code box */}
              <div className="w-14 h-14 bg-white p-1 rounded-lg border border-slate-300 shadow-xs flex flex-col justify-between items-center text-[7px] font-mono text-slate-500 text-center">
                <div className="grid grid-cols-4 gap-0.5 w-full h-full p-0.5">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <div key={i} className={`${i % 2 === 0 ? 'bg-slate-900' : 'bg-white'}`} />
                  ))}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-mono font-black text-emerald-900 uppercase block">
                  AP-CFMS VERIFIED CHALAN
                </span>
                <span className="text-[10px] text-slate-600 block">
                  Digital Treasury Seal Attached
                </span>
              </div>
            </div>
            <ShieldCheck className="w-8 h-8 text-emerald-600 shrink-0" />
          </div>

          <p className="text-[10px] text-slate-400 italic text-center">
            {t.notice}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex flex-col sm:flex-row gap-3">
          <button
            onClick={handlePrint}
            className="flex-1 py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{t.printBtn}</span>
          </button>
          <button
            onClick={onClose}
            className="py-2.5 px-5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
          >
            {t.closeBtn}
          </button>
        </div>

      </div>
    </div>
  );
}
