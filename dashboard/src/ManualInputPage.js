import { useState, useEffect } from 'react';
import { Activity, Heart, Droplets, Thermometer, Gauge, Wind, Sparkles, ShieldCheck, RotateCcw, Radio } from 'lucide-react';

const initialForm = {
  PatientName: '',
  PatientID: '',
  HeartRate: '',
  SpO2: '',
  BodyTemperature: '',
  BloodPressure: '',
  Humidity: '',
  AirQualityIndex: '',
  ECGValue: '',
  Prediction: '',
  Recommendation: ''
};

export default function ManualInputPage({ darkMode, defaultPatientName = '', defaultPatientId = '' }) {
  const [formData, setFormData] = useState(() => ({
    ...initialForm,
    PatientName: defaultPatientName,
    PatientID: defaultPatientId
  }));
  const [manualMode, setManualMode] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (defaultPatientName || defaultPatientId) {
      setFormData((prev) => ({
        ...prev,
        PatientName: prev.PatientName || defaultPatientName,
        PatientID: prev.PatientID || defaultPatientId
      }));
    }
  }, [defaultPatientName, defaultPatientId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatusMessage('');

    try {
      const response = await fetch('http://localhost:5000/api/manual-input', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to send data.');

      await fetch('http://localhost:5000/api/manual-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: manualMode })
      });

      const mqttMsg = result.mqtt_published ? ' & published to HiveMQ Cloud MQTT Broker (TLS 8883)' : '';
      setStatusMessage(`Manual values submitted successfully${mqttMsg}.`);
      setFormData({
        ...initialForm,
        PatientName: defaultPatientName,
        PatientID: defaultPatientId
      });
    } catch (error) {
      setStatusMessage(error.message || 'Submission failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData({
      ...initialForm,
      PatientName: defaultPatientName,
      PatientID: defaultPatientId
    });
    setStatusMessage('Form cleared.');
  };

  const downloadReport = () => {
    const reportText = `=========================================
PATIENT VITALS SIMULATION REPORT
Generated on: ${new Date().toLocaleString()}
=========================================

Patient Name:      ${formData.PatientName || 'N/A'}
Patient ID:        ${formData.PatientID || 'N/A'}

VITAL SIGNS:
-----------------------------------------
Heart Rate:        ${formData.HeartRate ? formData.HeartRate + ' BPM' : 'N/A'}
SpO2 Level:        ${formData.SpO2 ? formData.SpO2 + '%' : 'N/A'}
Body Temp:         ${formData.BodyTemperature ? formData.BodyTemperature + ' °C' : 'N/A'}
Blood Pressure:    ${formData.BloodPressure || 'N/A'}
Humidity:          ${formData.Humidity ? formData.Humidity + '%' : 'N/A'}
Air Quality Index: ${formData.AirQualityIndex || 'N/A'}
ECG Value:         ${formData.ECGValue ? formData.ECGValue + ' mV' : 'N/A'}

DIAGNOSIS & ANOMALIES:
-----------------------------------------
Prediction:        ${formData.Prediction || 'Normal (No anomalies detected)'}
Recommendation:    ${formData.Recommendation || 'All parameters appear stable.'}

=========================================
End of Report
=========================================`;

    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Patient_Report_${formData.PatientID || 'Vitals'}.txt`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleToggle = async (value) => {
    setManualMode(value);
    try {
      await fetch('http://localhost:5000/api/manual-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: value })
      });
    } catch (error) {
      console.error('Manual mode toggle failed:', error);
    }
  };

  return (
    <div className={`rounded-2xl shadow-2xl border ${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900 border-gray-700' : 'bg-white border-gray-200'} p-6 lg:p-8`}>
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              <Activity size={22} />
            </div>
            <h2 className={`text-2xl font-semibold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Manual Input</h2>
          </div>
          <p className={`${darkMode ? 'text-gray-400' : 'text-gray-600'} mb-2`}>Enter patient data to override the live dataset when manual mode is enabled.</p>
          <div className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500">
            <Radio size={13} className="animate-pulse" />
            <span>Connected to HiveMQ Cloud MQTT Broker (TLS 8883)</span>
          </div>
        </div>

        <div className={`flex items-center gap-3 rounded-full px-4 py-2 border ${darkMode ? 'bg-gray-700/70 border-gray-600 text-gray-100' : 'bg-gray-100 border-gray-200 text-gray-700'}`}>
          <span className="text-sm font-medium">Manual Mode</span>
          <button
            type="button"
            onClick={() => handleToggle(!manualMode)}
            className={`relative inline-flex h-6 w-12 items-center rounded-full transition ${manualMode ? 'bg-emerald-500' : 'bg-gray-400'}`}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${manualMode ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
          <span className={`text-sm font-semibold ${manualMode ? 'text-emerald-400' : 'text-gray-500'}`}>{manualMode ? 'ON' : 'OFF'}</span>
        </div>
      </div>

      {statusMessage && (
        <div className={`mb-6 rounded-xl border px-4 py-3 text-sm ${darkMode ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-200' : 'border-indigo-200 bg-indigo-50 text-indigo-700'}`}>
          {statusMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Patient Name" name="PatientName" value={formData.PatientName} onChange={handleChange} icon={<UserIcon />} darkMode={darkMode} />
          <Field label="Patient ID" name="PatientID" value={formData.PatientID} onChange={handleChange} icon={<ShieldCheck size={18} />} darkMode={darkMode} />
        </div>

        <Field label="Heart Rate" name="HeartRate" type="number" value={formData.HeartRate} onChange={handleChange} icon={<Heart size={18} />} darkMode={darkMode} />
        <Field label="SpO2" name="SpO2" type="number" value={formData.SpO2} onChange={handleChange} icon={<Droplets size={18} />} darkMode={darkMode} />
        <Field label="Body Temperature" name="BodyTemperature" type="number" step="0.1" value={formData.BodyTemperature} onChange={handleChange} icon={<Thermometer size={18} />} darkMode={darkMode} />
        <Field label="Blood Pressure" name="BloodPressure" value={formData.BloodPressure} onChange={handleChange} icon={<Gauge size={18} />} darkMode={darkMode} />
        <Field label="Humidity" name="Humidity" type="number" value={formData.Humidity} onChange={handleChange} icon={<Wind size={18} />} darkMode={darkMode} />
        <Field label="Air Quality Index" name="AirQualityIndex" type="number" value={formData.AirQualityIndex} onChange={handleChange} icon={<Sparkles size={18} />} darkMode={darkMode} />
        <Field label="ECG Value" name="ECGValue" type="number" step="0.01" value={formData.ECGValue} onChange={handleChange} icon={<Activity size={18} />} darkMode={darkMode} />

        <div className="md:col-span-2">
          <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>Prediction</label>
          <input
            name="Prediction"
            value={formData.Prediction}
            onChange={handleChange}
            className={`w-full rounded-xl border px-4 py-3 outline-none transition ${darkMode ? 'border-gray-600 bg-gray-700/70 text-white placeholder-gray-400 focus:border-indigo-400' : 'border-gray-300 bg-white text-gray-800 placeholder-gray-400 focus:border-indigo-400'}`}
            placeholder="e.g. Stable"
          />
        </div>

        <div className="md:col-span-2">
          <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>Recommendation</label>
          <textarea
            name="Recommendation"
            value={formData.Recommendation}
            onChange={handleChange}
            rows="3"
            className={`w-full rounded-xl border px-4 py-3 outline-none transition ${darkMode ? 'border-gray-600 bg-gray-700/70 text-white placeholder-gray-400 focus:border-indigo-400' : 'border-gray-300 bg-white text-gray-800 placeholder-gray-400 focus:border-indigo-400'}`}
            placeholder="Add a short medical recommendation"
          />
        </div>

        <div className="md:col-span-2 flex flex-col sm:flex-row gap-3 pt-2">
          <button type="submit" disabled={isSubmitting} className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 font-semibold text-white shadow-lg transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70">
            {isSubmitting ? 'Submitting...' : 'Submit'}
          </button>
          <button 
            type="button" 
            onClick={downloadReport} 
            className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 font-semibold transition ${darkMode ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20' : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}
          >
            Download Report
          </button>
          <button type="button" onClick={handleReset} className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 font-semibold transition ${darkMode ? 'border-gray-600 bg-gray-700/70 text-gray-100 hover:bg-gray-600/80' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-100'}`}>
            <RotateCcw size={18} /> Reset
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, name, value, onChange, type = 'text', step, icon, darkMode }) {
  return (
    <div>
      <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>{label}</label>
      <div className={`flex items-center rounded-xl border px-3 py-3 transition ${darkMode ? 'border-gray-600 bg-gray-700/70 focus-within:border-indigo-400' : 'border-gray-300 bg-white focus-within:border-indigo-400'}`}>
        <span className={darkMode ? 'text-gray-300' : 'text-gray-500'}>{icon}</span>
        <input
          type={type}
          name={name}
          value={value}
          step={step}
          onChange={onChange}
          className={`ml-2 w-full bg-transparent outline-none ${darkMode ? 'text-white placeholder-gray-400' : 'text-gray-800 placeholder-gray-400'}`}
          placeholder={label}
        />
      </div>
    </div>
  );
}

function UserIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19a3 3 0 0 0-6 0" /><circle cx="12" cy="8" r="3" /></svg>;
}
