import React, { useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine } from 'recharts';
import { Play, Sparkles, Activity, AlertTriangle, CheckCircle2, Sliders, Shield, Pill, Coffee, Mountain, RefreshCw } from 'lucide-react';

const SCENARIOS = [
  {
    id: 'cardio_exercise',
    name: 'Cardio Exercise',
    icon: Activity,
    desc: 'Simulates elevated metabolic rate, exercise tachycardia, and post-workout recovery curves.',
    defaultParams: { intensity: 'moderate', duration: 30 }
  },
  {
    id: 'beta_blocker',
    name: 'Beta-Blocker Dose',
    icon: Pill,
    desc: 'Simulates sympathetic nervous system down-regulation, lowering HR and stabilizing workload.',
    defaultParams: { dose: 'standard', duration: 45 }
  },
  {
    id: 'caffeine_stimulant',
    name: 'Caffeine / Stimulant',
    icon: Coffee,
    desc: 'Simulates acute stimulant absorption, temporary HR spike, and elevated arrhythmia vulnerability.',
    defaultParams: { cups: 3, duration: 30 }
  },
  {
    id: 'high_altitude_hypoxia',
    name: 'Altitude / Hypoxia',
    icon: Mountain,
    desc: 'Simulates thin air oxygen desaturation and compensatory cardiovascular response.',
    defaultParams: { altitude: 3800, duration: 40 }
  },
  {
    id: 'custom',
    name: 'Custom Physiological Stress',
    icon: Sliders,
    desc: 'Custom parameter offsets to stress-test arbitrary vital trajectories.',
    defaultParams: { hr_shift: 35, spo2_shift: -5, duration: 30 }
  }
];

export default function SimulationSandbox({ baselineHr = 72, baselineSpo2 = 98, darkMode = true }) {
  const [selectedScenario, setSelectedScenario] = useState('cardio_exercise');
  const [intensity, setIntensity] = useState('moderate');
  const [duration, setDuration] = useState(30);
  const [dose, setDose] = useState('standard');
  const [cups, setCups] = useState(3);
  const [altitude, setAltitude] = useState(3800);
  const [hrShift, setHrShift] = useState(30);
  const [spo2Shift, setSpo2Shift] = useState(-4);

  const [loading, setLoading] = useState(false);
  const [simulationResult, setSimulationResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const runSimulation = async () => {
    setLoading(true);
    setErrorMessage('');

    let params = { duration };
    if (selectedScenario === 'cardio_exercise') params.intensity = intensity;
    if (selectedScenario === 'beta_blocker') params.dose = dose;
    if (selectedScenario === 'caffeine_stimulant') params.cups = cups;
    if (selectedScenario === 'high_altitude_hypoxia') params.altitude = altitude;
    if (selectedScenario === 'custom') {
      params.hr_shift = hrShift;
      params.spo2_shift = spo2Shift;
    }

    try {
      const response = await fetch('http://localhost:5000/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario: selectedScenario,
          baseline_hr: baselineHr,
          baseline_spo2: baselineSpo2,
          params: params
        })
      });

      if (!response.ok) {
        throw new Error(`Simulation failed with status ${response.status}`);
      }

      const data = await response.json();
      setSimulationResult(data);
    } catch (err) {
      console.error("Simulation error:", err);
      setErrorMessage('Could not connect to simulation engine. Please verify the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-gradient-to-r from-blue-900/30 to-purple-900/30 border-blue-800/40 text-white' : 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200 text-gray-900'} shadow-xl`}>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="text-blue-400" size={24} />
              <h2 className="text-2xl font-bold tracking-tight">"What-If" Predictive Simulation Engine</h2>
            </div>
            <p className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
              Model future physiological states without physical risk • Evaluated in real time by 4 Scikit-learn ML models
            </p>
          </div>

          <div className="flex items-center gap-3 bg-black/30 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 text-xs">
            <div>
              <span className="text-gray-400">Current Baseline:</span>{' '}
              <span className="font-bold text-red-400">{baselineHr} BPM</span> •{' '}
              <span className="font-bold text-cyan-400">{baselineSpo2}% SpO2</span>
            </div>
          </div>
        </div>
      </div>

      {/* Scenario Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {SCENARIOS.map((sc) => {
          const Icon = sc.icon;
          const isSelected = selectedScenario === sc.id;
          return (
            <button
              key={sc.id}
              onClick={() => setSelectedScenario(sc.id)}
              className={`p-4 rounded-xl text-left border transition-all flex flex-col justify-between ${
                isSelected
                  ? 'border-blue-500 bg-blue-600/15 shadow-md shadow-blue-500/20 ring-1 ring-blue-500'
                  : darkMode
                  ? 'border-gray-700 bg-gray-800/60 hover:bg-gray-800'
                  : 'border-gray-200 bg-white hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-lg ${isSelected ? 'bg-blue-500 text-white' : 'bg-gray-700/40 text-gray-300'}`}>
                  <Icon size={18} />
                </div>
                {isSelected && <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">Selected</span>}
              </div>
              <div>
                <h4 className={`font-semibold text-sm ${darkMode ? 'text-white' : 'text-gray-900'}`}>{sc.name}</h4>
                <p className={`text-[11px] mt-1 line-clamp-2 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{sc.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Parameter Controls & Run Action */}
      <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-gray-850 bg-gray-900/80 border-gray-700 text-white' : 'bg-white border-gray-200 text-gray-900'} shadow-lg`}>
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-700/40">
          <h3 className="font-semibold text-base flex items-center gap-2">
            <Sliders size={18} className="text-blue-400" />
            <span>Scenario Parameters & Physiological Controls</span>
          </h3>
          <span className="text-xs text-gray-400">Horizon: {duration} Minutes</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Duration Slider */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 block mb-2">
              Timeline Duration: {duration} Mins
            </label>
            <input
              type="range"
              min="10"
              max="60"
              step="5"
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
            />
            <div className="flex justify-between text-[11px] text-gray-500 mt-1">
              <span>10m</span>
              <span>30m</span>
              <span>60m</span>
            </div>
          </div>

          {/* Scenario Specific Controls */}
          {selectedScenario === 'cardio_exercise' && (
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 block mb-2">
                Exertion Intensity
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['light', 'moderate', 'vigorous'].map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setIntensity(lvl)}
                    className={`py-1.5 px-3 rounded-lg text-xs font-semibold capitalize border transition-all ${
                      intensity === lvl
                        ? 'bg-blue-600 text-white border-blue-500'
                        : darkMode
                        ? 'bg-gray-800 text-gray-300 border-gray-700'
                        : 'bg-gray-100 text-gray-700 border-gray-300'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedScenario === 'beta_blocker' && (
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 block mb-2">
                Medication Dosage
              </label>
              <div className="grid grid-cols-3 gap-2">
                {['low', 'standard', 'high'].map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setDose(lvl)}
                    className={`py-1.5 px-3 rounded-lg text-xs font-semibold capitalize border transition-all ${
                      dose === lvl
                        ? 'bg-indigo-600 text-white border-indigo-500'
                        : darkMode
                        ? 'bg-gray-800 text-gray-300 border-gray-700'
                        : 'bg-gray-100 text-gray-700 border-gray-300'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedScenario === 'caffeine_stimulant' && (
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 block mb-2">
                Caffeine Servings: {cups} Cups
              </label>
              <input
                type="range"
                min="1"
                max="5"
                step="1"
                value={cups}
                onChange={(e) => setCups(Number(e.target.value))}
                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
              <div className="flex justify-between text-[11px] text-gray-500 mt-1">
                <span>1 Cup (~80mg)</span>
                <span>3 Cups</span>
                <span>5 Cups (~400mg)</span>
              </div>
            </div>
          )}

          {selectedScenario === 'high_altitude_hypoxia' && (
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-gray-400 block mb-2">
                Elevation: {altitude} Meters
              </label>
              <input
                type="range"
                min="2000"
                max="5000"
                step="250"
                value={altitude}
                onChange={(e) => setAltitude(Number(e.target.value))}
                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500"
              />
              <div className="flex justify-between text-[11px] text-gray-500 mt-1">
                <span>2000m (Base)</span>
                <span>3500m</span>
                <span>5000m (Extreme)</span>
              </div>
            </div>
          )}

          {selectedScenario === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-gray-400 block mb-1">HR Shift (BPM)</label>
                <input
                  type="number"
                  value={hrShift}
                  onChange={(e) => setHrShift(Number(e.target.value))}
                  className={`w-full px-3 py-1.5 rounded-lg border text-sm ${
                    darkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-gray-50 border-gray-300'
                  }`}
                />
              </div>
              <div>
                <label className="text-[11px] text-gray-400 block mb-1">SpO2 Shift (%)</label>
                <input
                  type="number"
                  value={spo2Shift}
                  onChange={(e) => setSpo2Shift(Number(e.target.value))}
                  className={`w-full px-3 py-1.5 rounded-lg border text-sm ${
                    darkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-gray-50 border-gray-300'
                  }`}
                />
              </div>
            </div>
          )}

          {/* Trigger Button */}
          <div className="flex items-end">
            <button
              onClick={runSimulation}
              disabled={loading}
              className="w-full py-2.5 px-5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw size={18} className="animate-spin" />
                  <span>Computing Simulation...</span>
                </>
              ) : (
                <>
                  <Play size={18} />
                  <span>Run Physiological Simulation</span>
                </>
              )}
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/20 border border-red-500/30 text-red-400 text-sm">
            {errorMessage}
          </div>
        )}
      </div>

      {/* Results & Trajectory Charts */}
      {simulationResult && (
        <div className="space-y-6">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`p-4 rounded-xl border ${darkMode ? 'bg-gray-800/80 border-gray-700' : 'bg-white border-gray-200'} shadow-md`}>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Simulated Peak HR</p>
              <p className="text-2xl font-bold text-red-400 mt-1">{simulationResult.peak_hr} BPM</p>
              <span className="text-[11px] text-gray-400">Baseline: {baselineHr} BPM</span>
            </div>

            <div className={`p-4 rounded-xl border ${darkMode ? 'bg-gray-800/80 border-gray-700' : 'bg-white border-gray-200'} shadow-md`}>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Simulated Min SpO2</p>
              <p className="text-2xl font-bold text-cyan-400 mt-1">{simulationResult.min_spo2}%</p>
              <span className="text-[11px] text-gray-400">Baseline: {baselineSpo2}%</span>
            </div>

            <div className={`p-4 rounded-xl border ${darkMode ? 'bg-gray-800/80 border-gray-700' : 'bg-white border-gray-200'} shadow-md`}>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">ML Alert Episodes</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">{simulationResult.alerts_triggered?.length || 0}</p>
              <span className="text-[11px] text-gray-400">Scikit-learn model triggers</span>
            </div>

            <div className={`p-4 rounded-xl border ${darkMode ? 'bg-gray-800/80 border-gray-700' : 'bg-white border-gray-200'} shadow-md`}>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Digital Twin Status</p>
              <p className={`text-xl font-bold mt-1.5 ${
                simulationResult.alerts_triggered?.length > 0 ? 'text-red-400' : 'text-emerald-400'
              }`}>
                {simulationResult.alerts_triggered?.length > 0 ? 'Physiological Strain' : 'Well Tolerated'}
              </p>
            </div>
          </div>

          {/* Interactive Projected Trajectory Chart */}
          <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'} shadow-xl`}>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-6">
              <div>
                <h3 className={`text-lg font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                  Projected Physiological Trajectory (Next {duration} Minutes)
                </h3>
                <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                  Time-series projection showing predicted Heart Rate (red) and Blood Oxygen (cyan) curves
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5 text-red-400">
                  <span className="w-3 h-0.5 bg-red-500 inline-block"></span> Heart Rate (BPM)
                </span>
                <span className="flex items-center gap-1.5 text-cyan-400">
                  <span className="w-3 h-0.5 bg-cyan-400 inline-block"></span> SpO2 (%)
                </span>
              </div>
            </div>

            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={simulationResult.trajectory} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? "#374151" : "#e5e7eb"} opacity={0.5} />
                  <XAxis dataKey="minute" label={{ value: 'Minutes Elapsed', position: 'insideBottomRight', offset: -5, fill: darkMode ? '#9ca3af' : '#6b7280' }} stroke={darkMode ? "#9ca3af" : "#6b7280"} />
                  <YAxis yAxisId="left" domain={[30, 200]} stroke="#f87171" label={{ value: 'BPM', angle: -90, position: 'insideLeft', fill: '#f87171' }} />
                  <YAxis yAxisId="right" orientation="right" domain={[60, 100]} stroke="#38bdf8" label={{ value: '% SpO2', angle: 90, position: 'insideRight', fill: '#38bdf8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: darkMode ? '#111827' : '#ffffff',
                      borderColor: darkMode ? '#374151' : '#e5e7eb',
                      borderRadius: '0.75rem',
                      color: darkMode ? '#ffffff' : '#000000',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)'
                    }}
                  />
                  <ReferenceLine yAxisId="left" y={100} stroke="#ef4444" strokeDasharray="4 4" label={{ value: 'Tachycardia (100 BPM)', fill: '#ef4444', fontSize: 10 }} />
                  <ReferenceLine yAxisId="left" y={60} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: 'Bradycardia (60 BPM)', fill: '#f59e0b', fontSize: 10 }} />
                  <ReferenceLine yAxisId="right" y={90} stroke="#818cf8" strokeDasharray="4 4" label={{ value: 'Hypoxia (90%)', fill: '#818cf8', fontSize: 10 }} />
                  <Line yAxisId="left" type="monotone" dataKey="HeartRate" stroke="#ef4444" strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
                  <Line yAxisId="right" type="monotone" dataKey="SpO2" stroke="#06b6d4" strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* AI Clinical Prognosis & Triggered Anomalies */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* AI Prognosis */}
            <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-gradient-to-br from-indigo-950/40 to-gray-900 border-indigo-800/40' : 'bg-gradient-to-br from-indigo-50 to-white border-indigo-200'} shadow-lg`}>
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="text-indigo-400" size={20} />
                <h4 className={`font-bold text-base ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                  AI Twin Clinical Prognosis
                </h4>
              </div>
              <p className={`text-sm leading-relaxed ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                {simulationResult.clinical_prognosis}
              </p>
              <div className="mt-4 pt-3 border-t border-indigo-700/30 flex items-center justify-between text-xs text-indigo-400">
                <span>Evaluated via Gemini & Scikit-Learn Engine</span>
                <span className="flex items-center gap-1 font-semibold">
                  <Shield size={14} /> Medical Sandbox Safe
                </span>
              </div>
            </div>

            {/* Triggered ML Alerts List */}
            <div className={`p-6 rounded-2xl border ${darkMode ? 'bg-gray-900 border-gray-700' : 'bg-white border-gray-200'} shadow-lg`}>
              <div className="flex items-center justify-between mb-3">
                <h4 className={`font-bold text-base flex items-center gap-2 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                  <AlertTriangle size={18} className="text-amber-400" />
                  <span>Timeline Anomaly Markers</span>
                </h4>
                <span className="text-xs text-gray-400">
                  {simulationResult.alerts_triggered?.length || 0} events
                </span>
              </div>

              {simulationResult.alerts_triggered?.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {simulationResult.alerts_triggered.map((alert, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-400 font-medium flex items-center gap-2"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                      <span>{alert}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 flex flex-col items-center justify-center text-center text-gray-400 text-sm">
                  <CheckCircle2 size={32} className="text-emerald-400 mb-2" />
                  <p>No abnormal physiological thresholds breached.</p>
                  <span className="text-xs text-gray-500">Simulation remained within normal parameters throughout.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
