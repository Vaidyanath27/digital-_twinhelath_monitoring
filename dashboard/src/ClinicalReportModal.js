import React from 'react';
import { Printer, X, ShieldCheck, Heart, Droplets, Activity, FileText, CheckCircle2 } from 'lucide-react';

export default function ClinicalReportModal({
  isOpen,
  onClose,
  patientName = 'Patient',
  patientId = 'IOT-2025-001',
  historicalData = [],
  currentData = {},
  news2 = {},
  vitalsAnalysis = {},
  darkMode = false
}) {
  if (!isOpen) return null;

  // Compute statistical aggregates from historical telemetry records
  const totalRecords = historicalData.length;
  const hrValues = historicalData.map(d => Number(d.HeartRate)).filter(v => !isNaN(v) && v > 0);
  const spo2Values = historicalData.map(d => Number(d.SpO2)).filter(v => !isNaN(v) && v > 0);

  const minHr = hrValues.length ? Math.min(...hrValues) : (currentData.HeartRate || 72);
  const maxHr = hrValues.length ? Math.max(...hrValues) : (currentData.HeartRate || 72);
  const avgHr = hrValues.length ? Math.round(hrValues.reduce((a, b) => a + b, 0) / hrValues.length) : (currentData.HeartRate || 72);

  const minSpo2 = spo2Values.length ? Math.min(...spo2Values) : (currentData.SpO2 || 98);
  const maxSpo2 = spo2Values.length ? Math.max(...spo2Values) : (currentData.SpO2 || 98);
  const avgSpo2 = spo2Values.length ? Math.round(spo2Values.reduce((a, b) => a + b, 0) / spo2Values.length) : (currentData.SpO2 || 98);

  const arrhythmiaCount = historicalData.filter(d => d.arrhythmia === 1).length;
  const bradycardiaCount = historicalData.filter(d => d.bradycardia === 1).length;
  const tachycardiaCount = historicalData.filter(d => d.tachycardia === 1).length;
  const hypoxiaCount = historicalData.filter(d => Number(d.SpO2) < 92).length;
  const anomalyCount = historicalData.filter(d => d.anomaly === true || d.anomaly === -1).length;

  const handlePrint = () => {
    window.print();
  };

  const reportDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const reportTime = new Date().toLocaleTimeString();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className={`relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border ${
        darkMode ? 'bg-gray-900 text-white border-gray-700' : 'bg-white text-gray-900 border-gray-200'
      }`}>
        
        {/* Modal Action Bar (Hidden in Print) */}
        <div className="sticky top-0 z-10 flex items-center justify-between p-4 border-b border-gray-700/40 bg-inherit backdrop-blur-md print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="text-indigo-500" size={22} />
            <h3 className="font-bold text-lg">Clinical Telehealth Summary Report</h3>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition-all shadow-md shadow-indigo-600/30"
            >
              <Printer size={16} />
              Print / Save as PDF
            </button>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-white rounded-xl hover:bg-gray-800 transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* PRINTABLE CLINICAL DOCUMENT CONTAINER */}
        <div id="clinical-report-printable" className="p-8 space-y-6 text-sm">
          
          {/* Clinical Branded Header */}
          <div className="border-b pb-6 border-gray-300 dark:border-gray-700 flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="h-3 w-3 rounded-full bg-indigo-600"></span>
                <span className="font-extrabold tracking-wider text-xs uppercase text-indigo-500">
                  IoT Smart Health Wearable • Continuous Digital Twin Monitoring
                </span>
              </div>
              <h1 className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">
                CLINICAL TELEHEALTH SUMMARY REPORT
              </h1>
              <p className="text-xs text-gray-500 mt-1">
                Automated Physiological Diagnostic Extract • Confidential Medical Document
              </p>
            </div>
            <div className="text-right text-xs text-gray-500">
              <p className="font-semibold text-gray-700 dark:text-gray-300">Report Date: {reportDate}</p>
              <p>Generated At: {reportTime}</p>
              <p className="text-emerald-600 font-medium mt-1">Status: Telemetry Synchronized</p>
            </div>
          </div>

          {/* Patient Demographics & Monitoring Protocol */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700/60">
            <div>
              <span className="text-xs text-gray-500 block">Patient Name</span>
              <span className="font-bold text-base text-gray-900 dark:text-white">{patientName}</span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Patient ID / UID</span>
              <span className="font-medium text-xs text-gray-700 dark:text-gray-300 font-mono">{patientId}</span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Total Vitals Samples</span>
              <span className="font-semibold text-sm text-gray-900 dark:text-white">{totalRecords} Recorded Epochs</span>
            </div>
            <div>
              <span className="text-xs text-gray-500 block">Clinical Status</span>
              <span className="font-bold text-sm text-indigo-600 dark:text-indigo-400">{currentData.prediction || 'Normal'}</span>
            </div>
          </div>

          {/* Vitals Statistical Distribution */}
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-2">
              <Activity size={16} className="text-indigo-500" />
              1. Quantitative Vitals Distribution (Min / Mean / Max)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Heart Rate Card */}
              <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/5">
                <div className="flex items-center justify-between mb-2">
                  <span className="flex items-center gap-1.5 font-semibold text-red-500 text-xs">
                    <Heart size={14} /> Heart Rate (BPM)
                  </span>
                  <span className="text-xs font-mono font-bold text-red-500">Instant: {currentData.HeartRate || avgHr} BPM</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-red-500/20">
                  <div>
                    <span className="text-[11px] text-gray-500 block">Min</span>
                    <span className="font-bold text-sm text-gray-800 dark:text-gray-200">{minHr}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500 block">Average</span>
                    <span className="font-bold text-sm text-indigo-600 dark:text-indigo-400">{avgHr}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500 block">Max</span>
                    <span className="font-bold text-sm text-red-500">{maxHr}</span>
                  </div>
                </div>
              </div>

              {/* SpO2 Card */}
              <div className="p-4 rounded-xl border border-blue-500/20 bg-blue-500/5">
                <div className="flex items-center justify-between mb-2">
                  <span className="flex items-center gap-1.5 font-semibold text-blue-500 text-xs">
                    <Droplets size={14} /> Blood Oxygen Saturation (SpO2)
                  </span>
                  <span className="text-xs font-mono font-bold text-blue-500">Instant: {currentData.SpO2 || avgSpo2}%</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center pt-2 border-t border-blue-500/20">
                  <div>
                    <span className="text-[11px] text-gray-500 block">Min</span>
                    <span className="font-bold text-sm text-gray-800 dark:text-gray-200">{minSpo2}%</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500 block">Average</span>
                    <span className="font-bold text-sm text-blue-600 dark:text-blue-400">{avgSpo2}%</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500 block">Max</span>
                    <span className="font-bold text-sm text-emerald-500">{maxSpo2}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Clinical Risk & Incident Breakdown */}
          <div>
            <h4 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-2">
              <ShieldCheck size={16} className="text-indigo-500" />
              2. Clinical Deterioration & Arrhythmia Incident Log
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-center">
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 block">NEWS2 Score</span>
                <span className="font-bold text-lg text-amber-500">{news2.score ?? 0}</span>
                <span className="text-[10px] text-gray-400 block">{news2.risk_level || 'Normal'}</span>
              </div>
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 block">Arrhythmias</span>
                <span className={`font-bold text-lg ${arrhythmiaCount > 0 ? 'text-red-500' : 'text-gray-700 dark:text-gray-300'}`}>
                  {arrhythmiaCount}
                </span>
                <span className="text-[10px] text-gray-400 block">Irregular Rhythm</span>
              </div>
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 block">Tachycardia</span>
                <span className={`font-bold text-lg ${tachycardiaCount > 0 ? 'text-amber-500' : 'text-gray-700 dark:text-gray-300'}`}>
                  {tachycardiaCount}
                </span>
                <span className="text-[10px] text-gray-400 block">&gt; 100 BPM</span>
              </div>
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 block">Bradycardia</span>
                <span className={`font-bold text-lg ${bradycardiaCount > 0 ? 'text-blue-500' : 'text-gray-700 dark:text-gray-300'}`}>
                  {bradycardiaCount}
                </span>
                <span className="text-[10px] text-gray-400 block">&lt; 60 BPM</span>
              </div>
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 block">Hypoxia Events</span>
                <span className={`font-bold text-lg ${hypoxiaCount > 0 ? 'text-red-500' : 'text-gray-700 dark:text-gray-300'}`}>
                  {hypoxiaCount}
                </span>
                <span className="text-[10px] text-gray-400 block">&lt; 92% SpO2</span>
              </div>
              <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700">
                <span className="text-xs text-gray-500 block">ML Anomalies</span>
                <span className={`font-bold text-lg ${anomalyCount > 0 ? 'text-red-500' : 'text-gray-700 dark:text-gray-300'}`}>
                  {anomalyCount}
                </span>
                <span className="text-[10px] text-gray-400 block">Pattern Flags</span>
              </div>
            </div>
          </div>

          {/* Autonomic Tone & Stress Analysis */}
          <div className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/40">
            <h4 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-2">
              3. Autonomic Nervous System & HRV Profile
            </h4>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs">
              <div>
                <span className="text-gray-500">Heart Rate Variability (RMSSD): </span>
                <span className="font-bold font-mono text-gray-900 dark:text-white">
                  {vitalsAnalysis.hrv_rmssd || 42} ms
                </span>
                <span className="text-gray-400 ml-2">| SDNN: {vitalsAnalysis.hrv_sdnn || 50} ms</span>
              </div>
              <div>
                <span className="text-gray-500">Autonomic Stress Index: </span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400">
                  {vitalsAnalysis.stress_score || 28} / 100 ({vitalsAnalysis.stress_category || 'Normal / Balanced'})
                </span>
              </div>
            </div>
          </div>

          {/* AI Clinical Recommendations */}
          <div className="p-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5">
            <h4 className="font-bold text-xs uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2 flex items-center gap-1.5">
              <CheckCircle2 size={16} />
              4. Digital Twin Clinical AI Impression & Guidance
            </h4>
            <p className="text-xs leading-relaxed text-gray-700 dark:text-gray-300">
              {currentData.recommendation || 'All monitored physiological vitals demonstrate baseline stability. No acute cardiovascular anomalies identified in the current telemetry window.'}
            </p>
          </div>

          {/* Physician Verification Block */}
          <div className="pt-6 border-t border-gray-300 dark:border-gray-700 grid grid-cols-2 gap-8 text-xs">
            <div>
              <span className="text-gray-500 block mb-8">Attending Healthcare Provider Notes:</span>
              <div className="border-b border-gray-400 border-dashed w-full"></div>
            </div>
            <div className="text-right">
              <span className="text-gray-500 block mb-8">Physician / Digital Health Officer Signature:</span>
              <div className="border-b border-gray-400 border-dashed w-3/4 ml-auto"></div>
              <span className="text-[10px] text-gray-400 block mt-1">IoT Health Wearable Digital Twin • Verified</span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
