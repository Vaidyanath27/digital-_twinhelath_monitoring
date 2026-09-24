import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AlertTriangle, Heart, Activity, Droplets, User, Download, Shield, Moon, Bell, Sparkles, Box, FileText, Mic, Volume2, VolumeX, Radio, CheckCircle2, TrendingDown } from 'lucide-react';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { auth, database } from './HealthMonitoringSystem';
import { ref, onValue, get, query, orderByKey, limitToLast, onChildAdded } from 'firebase/database';
import ManualInputPage from './ManualInputPage';
import DigitalTwinAvatar from './DigitalTwinAvatar';
import SimulationSandbox from './SimulationSandbox';
import ClinicalReportModal from './ClinicalReportModal';
import { voiceAssistant } from './services/voiceAssistant';

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);

  const [currentData, setCurrentData] = useState({
    HeartRate: 72,
    SpO2: 98,
    anomaly: false,
    arrhythmia: 0,
    bradycardia: 0,
    tachycardia: 0,
    prediction: "Normal",
    recommendation: "All vitals are within normal range.",
    timestamp: Date.now(),
    news2: { score: 0, risk_level: "Normal", clinical_action: "Stable physiological parameters." },
    forecast: { trajectory: "Stable", message: "Vitals are physiologically stable." },
    vitals_analysis: { stress_score: 28, stress_category: "Normal / Balanced", hrv_rmssd: 42.0 },
    caregiver_ack: { acknowledged: false }
  });
  const [historicalData, setHistoricalData] = useState([]);
  const [view, setView] = useState('dashboard');
  const [chartData, setChartData] = useState([]);
  const [darkMode, setDarkMode] = useState(true);
  const [notificationCount, setNotificationCount] = useState(0);
  const [logsRange, setLogsRange] = useState({ start: null, end: null });

  // Advanced Clinical Features State
  const [showReportModal, setShowReportModal] = useState(false);
  const [voiceActive, setVoiceActive] = useState(true);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceDialog, setVoiceDialog] = useState(null);



  // 🔐 STEP 5: AUTH GUARD
// This checks if a user is logged in
// If not logged in, it redirects to login page
  useEffect(() => {
    if (!auth) return;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        window.location.href = '/';
      } else {
        setUser(user);
      }
    });

    return () => unsubscribe();
  }, []);

useEffect(() => {
  if (!user) return;

  const name = userProfile?.name || user.displayName || (user.email ? user.email.split('@')[0] : "Patient");
  fetch(`http://localhost:5000/set-user/${user.uid}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name })
  });
}, [user, userProfile]);


// 👤 STEP 11B: Fetch user profile from Firebase Database
useEffect(() => {
  if (!user || !database) return;

  const userRef = ref(database, `users/${user.uid}/profile`);


  const unsubscribe = onValue(userRef, (snapshot) => {
    setUserProfile(snapshot.val());
  });

  return () => {
    unsubscribe();
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [user]);



// 🚪 STEP 6A: Logout function
// Logs user out from Firebase Authentication
const handleLogout = async () => {
  try {
    await signOut(auth);      // Firebase logout
    localStorage.clear();    // Clear local storage
    window.location.href = "/"; // Redirect to login/home
  } catch (error) {
    console.error("Logout failed:", error);
  }
};



  // Subscribe to real-time data (USER SPECIFIC)
useEffect(() => {
  if (!database || !user) return;

  const realtimeRef = ref(
    database,
    `user_data/${user.uid}/realtime_data`
  );

  const unsubRealtime = onValue(realtimeRef, (snap) => {
    const data = snap.val();
    if (data) handleRealtimeData(data);
  });

  // 👇 PASS USER ID HERE
  initLogsListener(user.uid);

  return () => {
    unsubRealtime();
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [user]);

  useEffect(() => {
    if (!user) return;

    const fetchLiveData = async () => {
      try {
        const pName = userProfile?.name || user?.displayName || (user?.email ? user.email.split('@')[0] : "Patient");
        const response = await fetch(`http://localhost:5000/api/live-data?patient_name=${encodeURIComponent(pName)}`);
        const data = await response.json();
        if (response.ok) {
          handleRealtimeData({
            HeartRate: data.HeartRate,
            SpO2: data.SpO2,
            anomaly: data.anomaly || false,
            arrhythmia: data.arrhythmia || 0,
            bradycardia: data.bradycardia || 0,
            tachycardia: data.tachycardia || 0,
            prediction: data.Prediction || data.prediction || 'Normal',
            recommendation: data.Recommendation || data.recommendation || 'All vitals are within normal range.',
            timestamp: data.timestamp || new Date().toISOString(),
            news2: data.news2,
            forecast: data.forecast,
            vitals_analysis: data.vitals_analysis,
            caregiver_ack: data.caregiver_ack,
            patient_name: data.patient_name
          });
        }
      } catch (error) {
        console.error('Failed to fetch live data:', error);
      }
    };

    fetchLiveData();
    const interval = setInterval(fetchLiveData, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, userProfile?.name]);

  const initLogsListener = async (uid) => {
      if (!database) return;
      try {
        const logsQuery = query(
  ref(database, `user_data/${user.uid}/logs`),
  orderByKey(),
  limitToLast(100)
);
        const snap = await get(logsQuery);
        let base = [];
        if (snap.exists()) {
          const data = snap.val();
          base = Object.keys(data).map(key => {
            const entry = data[key] || {};
            const ts = entry.timestamp || entry.server_timestamp || entry.sensor_timestamp || null;
            const numeric = ts ? new Date(ts).getTime() : Date.now();
            return {
              id: key,
              rawTimestamp: ts,
              serverTimestamp: entry.server_timestamp || null,
              timestamp: numeric,
              HeartRate: entry.HeartRate,
              SpO2: entry.SpO2,
              anomaly: entry.anomaly,
              arrhythmia: entry.arrhythmia,
              bradycardia: entry.bradycardia,
              tachycardia: entry.tachycardia,
              prediction: entry.prediction,
              recommendation: entry.recommendation,
              scenario: entry.scenario || ''
            };
          });
          // Sort descending: today/newest first, older data previously
          base.sort((a,b) => b.timestamp - a.timestamp);
        }
        setHistoricalData(base);
        updateLogsRange(base);
  
        const logsRef = query(
  ref(database, `user_data/${uid}/logs`),
  orderByKey()
);
        onChildAdded(logsRef, (snapItem) => {
          const key = snapItem.key;
          const entry = snapItem.val() || {};
          setHistoricalData(prev => {
            if (prev.some(r => r.id === key)) return prev;
            const ts = entry.timestamp || entry.server_timestamp || entry.sensor_timestamp || null;
            const numeric = ts ? new Date(ts).getTime() : Date.now();
            const newEntry = {
              id: key,
              rawTimestamp: ts,
              serverTimestamp: entry.server_timestamp || null,
              timestamp: numeric,
              HeartRate: entry.HeartRate,
              SpO2: entry.SpO2,
              anomaly: entry.anomaly,
              arrhythmia: entry.arrhythmia,
              bradycardia: entry.bradycardia,
              tachycardia: entry.tachycardia,
              prediction: entry.prediction,
              recommendation: entry.recommendation,
              scenario: entry.scenario || ''
            };
            // Keep latest first (descending)
            const merged = [newEntry, ...prev].sort((a,b) => b.timestamp - a.timestamp);
            const trimmed = merged.slice(0, 100);
            updateLogsRange(trimmed);
            return trimmed;
          });
        });
      } catch (e) {
        console.error("initLogsListener failed", e);
      }
    };
  
    const updateLogsRange = (arr) => {
      if (!arr || arr.length === 0) {
        setLogsRange({ start: null, end: null });
        return;
      }
      const sorted = [...arr].sort((a,b) => a.timestamp - b.timestamp);
      setLogsRange({ start: new Date(sorted[0].timestamp), end: new Date(sorted[sorted.length-1].timestamp) });
    };
  
    const handleRealtimeData = (data) => {
      const newData = {
        HeartRate: data.HeartRate || 72,
        SpO2: data.SpO2 || 98,
        anomaly: data.anomaly || false,
        arrhythmia: data.arrhythmia || 0,
        bradycardia: data.bradycardia || 0,
        tachycardia: data.tachycardia || 0,
        prediction: data.prediction || "Normal",
        recommendation: data.recommendation || "All vitals are within normal range.",
        timestamp: data.timestamp || new Date().toISOString(),
        news2: data.news2 || currentData.news2,
        forecast: data.forecast || currentData.forecast,
        vitals_analysis: data.vitals_analysis || currentData.vitals_analysis,
        caregiver_ack: data.caregiver_ack || currentData.caregiver_ack,
        patient_name: data.patient_name || userProfile?.name || 'Patient'
      };
      setCurrentData(newData);
  
      setChartData(prev => {
        const nd = [...prev, {
          time: new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit', second:'2-digit'}),
          HeartRate: newData.HeartRate,
          SpO2: newData.SpO2
        }];
        if (nd.length > 20) return nd.slice(nd.length-20);
        return nd;
      });
  
      const isAbnormal = newData.anomaly || newData.arrhythmia === 1 || newData.bradycardia === 1 || newData.tachycardia === 1 || newData.SpO2 < 92 || (newData.news2 && newData.news2.score >= 5);
      if (isAbnormal) {
        setNotificationCount(n => n + 1);
        if (voiceActive) {
          const pName = userProfile?.name || user?.displayName || 'Patient';
          voiceAssistant.speakEmergencyGuidance(pName, newData.prediction, newData.HeartRate, newData.SpO2);
        }
      }
    };

    const handleVoiceMicClick = () => {
      if (voiceListening) {
        voiceAssistant.stopListening();
        setVoiceListening(false);
        return;
      }

      setVoiceListening(true);
      setVoiceDialog({ query: 'Listening... (Speak now: e.g. "What is my heart rate?")', response: '' });

      voiceAssistant.startListening({
        currentVitals: {
          ...currentData,
          patient_name: userProfile?.name || user?.displayName || 'Patient'
        },
        onResult: ({ transcript, response }) => {
          setVoiceListening(false);
          setVoiceDialog({ query: `You said: "${transcript}"`, response });
          setTimeout(() => setVoiceDialog(null), 12000);
        },
        onError: (err) => {
          setVoiceListening(false);
          setVoiceDialog({ query: 'Voice Input', response: typeof err === 'string' ? err : 'Speech could not be detected.' });
          setTimeout(() => setVoiceDialog(null), 6000);
        },
        onEnd: () => {
          setVoiceListening(false);
        }
      });
    };
  
    const downloadCSV = () => {
      if (historicalData.length === 0) return;
      const headers = ['Timestamp','Heart Rate','SpO2','Anomaly','Arrhythmia','Bradycardia','Tachycardia','Scenario','Prediction','Recommendation'];
      const rows = historicalData.map(log => [
        log.rawTimestamp ? new Date(log.rawTimestamp).toISOString() : (log.serverTimestamp ? new Date(log.serverTimestamp).toISOString() : ''),
        log.HeartRate,
        log.SpO2,
        log.anomaly ? 'Yes' : 'No',
        log.arrhythmia,
        log.bradycardia,
        log.tachycardia,
        log.scenario || '',
        log.prediction || '',
        `"${(log.recommendation || '').replace(/"/g,'""')}"`
      ]);
      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `health_logs_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

  // Get status color
  const getStatusColor = (value, type) => {
    if (type === 'heart') {
      if (value < 60 || value > 100) return "text-red-500";
      else if (value < 65 || value > 95) return "text-yellow-500";
      return "text-emerald-500";
    } else if (type === 'spo2') {
      if (value < 90) return "text-red-500";
      else if (value < 95) return "text-yellow-500";
      return "text-emerald-500";
    }
    return "text-emerald-500";
  };

  // Get prediction badge color
  const getPredictionColor = (prediction) => {
    if (!prediction) return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
    if (prediction.toLowerCase().includes('anomaly') || prediction.toLowerCase().includes('detected') || prediction.toLowerCase().includes('tachy') || prediction.toLowerCase().includes('brady')) {
      return "bg-red-500/20 text-red-400 border-red-500/30";
    }
    return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
  };

  // helper to format range text
  const formatRange = () => {
    if (!logsRange.start || !logsRange.end) return '-';
    return `${logsRange.start.toLocaleString()}  —  ${logsRange.end.toLocaleString()}`;
  };

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-gradient-to-br from-slate-900 to-gray-900' : 'bg-gradient-to-br from-blue-50 to-indigo-50'} transition-all duration-300`}>
      {/* Header */}
      <header className="bg-gradient-to-r from-violet-600 to-indigo-700 py-4 px-6 shadow-xl">
        <div className="container mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold flex items-center">
            <Activity className="mr-2 text-emerald-300" size={28} /> 
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-white to-emerald-300">
               Health Monitoring System
            </span>
          </h1>
          <div className="flex items-center space-x-3">
            {/* Clinical PDF Report Modal Button */}
            <button
              onClick={() => setShowReportModal(true)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 flex items-center gap-1.5 transition-all shadow-sm"
              title="Generate 1-Click Printable Clinical Telehealth PDF Summary Report"
            >
              <FileText size={15} />
              <span>Clinical PDF</span>
            </button>

            {/* Hands-Free Voice Assistant Mic Button */}
            <button
              onClick={handleVoiceMicClick}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-all shadow-sm ${
                voiceListening
                  ? 'bg-red-500 text-white border-red-400 animate-pulse'
                  : 'bg-white/15 text-white hover:bg-white/25 border-white/30'
              }`}
              title={voiceListening ? "Listening... Speak now" : "Hands-Free Voice Health Assistant (Click to ask your vitals)"}
            >
              <Mic size={15} className={voiceListening ? 'animate-bounce' : ''} />
              <span>{voiceListening ? 'Listening...' : 'Voice AI'}</span>
            </button>

            {/* Voice Guidance Mute Toggle */}
            <button
              onClick={() => {
                const next = !voiceActive;
                setVoiceActive(next);
                voiceAssistant.setVoiceEnabled(next);
                if (next) voiceAssistant.speak("Voice guidance enabled.");
              }}
              className="p-2 rounded-full hover:bg-white/10 transition-all text-white"
              title={voiceActive ? "Voice Guidance Active (Click to mute)" : "Voice Guidance Muted (Click to enable)"}
            >
              {voiceActive ? <Volume2 size={18} className="text-emerald-300" /> : <VolumeX size={18} className="text-gray-400" />}
            </button>

            <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-full hover:bg-white/10 transition-all">
              <Moon size={20} className="text-white" />
            </button>

            <div className="relative">
              <button className="p-2 rounded-full hover:bg-white/10 transition-all">
                <Bell size={20} className="text-white" />
                {notificationCount > 0 && (
                  <span className="absolute top-0 right-0 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {notificationCount}
                  </span>
                )}
              </button>
            </div>

            <nav className="flex space-x-2">
              <button 
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-all ${view === 'dashboard' ? 'bg-white/20 text-white shadow-lg' : 'hover:bg-white/10 text-white/80'}`}
                onClick={() => setView('dashboard')}
              >
                Dashboard
              </button>
              <button 
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${view === 'twin' ? 'bg-white/20 text-white shadow-lg' : 'hover:bg-white/10 text-white/80'}`}
                onClick={() => setView('twin')}
              >
                <Box size={16} />
                <span>3D Digital Twin</span>
              </button>
              <button 
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${view === 'simulation' ? 'bg-white/20 text-white shadow-lg' : 'hover:bg-white/10 text-white/80'}`}
                onClick={() => setView('simulation')}
              >
                <Sparkles size={16} />
                <span>What-If Simulation</span>
              </button>
              <button 
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-all ${view === 'manual' ? 'bg-white/20 text-white shadow-lg' : 'hover:bg-white/10 text-white/80'}`}
                onClick={() => setView('manual')}
              >
                Manual Input
              </button>
              <button 
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-all ${view === 'logs' ? 'bg-white/20 text-white shadow-lg' : 'hover:bg-white/10 text-white/80'}`}
                onClick={() => setView('logs')}
              >
                Logs
              </button>
            </nav>
            {/* Logout button */}
            <button
              onClick={handleLogout}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white transition-all text-sm font-medium"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Voice Assistant Interaction Floating Banner */}
      {voiceDialog && (
        <div className="container mx-auto px-6 pt-4">
          <div className="p-3.5 rounded-xl bg-indigo-950/90 border border-indigo-500/40 text-white flex items-center justify-between text-xs shadow-xl animate-pulse">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-500/30 text-indigo-300">
                <Mic size={18} />
              </div>
              <div>
                <p className="font-semibold text-indigo-200">{voiceDialog.query}</p>
                {voiceDialog.response && (
                  <p className="text-white mt-0.5 text-xs font-medium">🤖 {voiceDialog.response}</p>
                )}
              </div>
            </div>
            <button 
              onClick={() => setVoiceDialog(null)}
              className="text-gray-400 hover:text-white text-xs px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 transition-all"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="container mx-auto p-6">
        {view === 'dashboard' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Patient Info */}
            <div className="col-span-12 bg-gradient-to-r from-indigo-600/10 to-purple-600/10 rounded-xl shadow-xl overflow-hidden border border-indigo-700/30 p-6 flex items-center justify-between">
              <div className="flex items-center">
                <div className="h-14 w-14 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg">
                  <User className="text-white" size={28} />
                </div>
                <div className="ml-4">
                  <h2 className={`font-bold text-xl ${darkMode ? 'text-white' : 'text-gray-800'}`}>
                    Patient: {userProfile?.name || user?.displayName || (user?.email ? user.email.split('@')[0] : "Patient")}</h2>

                  <p className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                    Age: 65 • ID: IOT-2025-001 • Last Check: {new Date(currentData.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className={`px-3 py-1 rounded-full ${getPredictionColor(currentData.prediction)} text-sm font-medium border`}>
                {currentData.prediction}
              </div>
            </div>

            {/* Vitals Cards */}
            <div className="col-span-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Heart Rate */}
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl overflow-hidden border ${darkMode ? 'border-gray-700' : 'border-gray-200'} p-6 hover:scale-105 transition-all duration-300`}>
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center">
                    <div className="p-2 bg-red-500/20 rounded-lg mr-3">
                      <Heart className="text-red-500" size={24} />
                    </div>
                    <h2 className={`text-lg font-medium ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>Heart Rate</h2>
                  </div>
                </div>
                <div className="flex items-baseline mt-6">
                  <h3 className={`text-4xl font-bold ${getStatusColor(currentData.HeartRate, 'heart')}`}>
                    {currentData.HeartRate}
                  </h3>
                  <span className={`ml-2 text-lg ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>BPM</span>
                </div>
                <p className={`text-xs mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Normal: 60-100 BPM</p>
              </div>

              {/* SpO2 */}
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl overflow-hidden border ${darkMode ? 'border-gray-700' : 'border-gray-200'} p-6 hover:scale-105 transition-all duration-300`}>
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center">
                    <div className="p-2 bg-blue-500/20 rounded-lg mr-3">
                      <Droplets className="text-blue-500" size={24} />
                    </div>
                    <h2 className={`text-lg font-medium ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>Blood Oxygen</h2>
                  </div>
                </div>
                <div className="flex items-baseline mt-6">
                  <h3 className={`text-4xl font-bold ${getStatusColor(currentData.SpO2, 'spo2')}`}>
                    {currentData.SpO2}
                  </h3>
                  <span className={`ml-2 text-lg ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>%</span>
                </div>
                <p className={`text-xs mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Normal: 95-100%</p>
              </div>

              {/* Predicted (new) */}
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl overflow-hidden border ${darkMode ? 'border-gray-700' : 'border-gray-200'} p-6 hover:scale-105 transition-all duration-300`}>
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center">
                    <div className="p-2 bg-indigo-500/20 rounded-lg mr-3">
                      <Shield className="text-indigo-500" size={24} />
                    </div>
                    <h2 className={`text-lg font-medium ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>Predicted</h2>
                  </div>
                </div>
                <div className="mt-6">
                  <div className={`px-3 py-2 rounded-md ${getPredictionColor(currentData.prediction)} font-semibold inline-block`}>
                    {currentData.prediction}
                  </div>
                </div>
                <p className={`text-xs mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Latest model prediction</p>
              </div>
            </div>

            {/* ML Predictions (existing grid) */}
            <div className="col-span-12 grid grid-cols-1 md:grid-cols-4 gap-6">
              {/* Anomaly */}
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl p-6 border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <AlertTriangle className={currentData.anomaly ? "text-red-500" : "text-emerald-500"} size={24} />
                  <span className={`text-xs px-2 py-1 rounded-full ${currentData.anomaly ? 'bg-red-500/20 text-red-500' : 'bg-emerald-500/20 text-emerald-500'}`}>
                    {currentData.anomaly ? 'Detected' : 'Normal'}
                  </span>
                </div>
                <h3 className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Anomaly</h3>
                <p className={`text-sm mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Pattern detection</p>
              </div>

              {/* Arrhythmia */}
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl p-6 border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <Activity className={currentData.arrhythmia ? "text-red-500" : "text-emerald-500"} size={24} />
                  <span className={`text-xs px-2 py-1 rounded-full ${currentData.arrhythmia ? 'bg-red-500/20 text-red-500' : 'bg-emerald-500/20 text-emerald-500'}`}>
                    {currentData.arrhythmia ? 'Detected' : 'Normal'}
                  </span>
                </div>
                <h3 className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Arrhythmia</h3>
                <p className={`text-sm mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Heart rhythm</p>
              </div>

              {/* Bradycardia */}
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl p-6 border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <Heart className={currentData.bradycardia ? "text-yellow-500" : "text-emerald-500"} size={24} />
                  <span className={`text-xs px-2 py-1 rounded-full ${currentData.bradycardia ? 'bg-yellow-500/20 text-yellow-500' : 'bg-emerald-500/20 text-emerald-500'}`}>
                    {currentData.bradycardia ? 'Detected' : 'Normal'}
                  </span>
                </div>
                <h3 className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Bradycardia</h3>
                <p className={`text-sm mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Low heart rate</p>
              </div>

              {/* Tachycardia */}
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl p-6 border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <div className="flex items-center justify-between mb-2">
                  <Heart className={currentData.tachycardia ? "text-orange-500" : "text-emerald-500"} size={24} />
                  <span className={`text-xs px-2 py-1 rounded-full ${currentData.tachycardia ? 'bg-orange-500/20 text-orange-500' : 'bg-emerald-500/20 text-emerald-500'}`}>
                    {currentData.tachycardia ? 'Detected' : 'Normal'}
                  </span>
                </div>
                <h3 className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Tachycardia</h3>
                <p className={`text-sm mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>High heart rate</p>
              </div>
            </div>

            {/* 🌟 CLINICAL INTELLIGENCE: NEWS2 & AUTONOMIC STRESS PROFILE */}
            <div className="col-span-12 grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Card 1: Clinical NEWS2 & Trend-to-Criticality Forecasting */}
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl p-6 border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400">
                      <Shield size={22} />
                    </div>
                    <div>
                      <h3 className={`text-base font-bold ${darkMode ? 'text-white' : 'text-gray-800'}`}>
                        Clinical Deterioration (NEWS2)
                      </h3>
                      <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        UK NHS National Early Warning Matrix
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span 
                      className="px-3 py-1 rounded-full text-xs font-bold border"
                      style={{
                        backgroundColor: `${currentData.news2?.badge_color || '#10b981'}20`,
                        color: currentData.news2?.badge_color || '#10b981',
                        borderColor: `${currentData.news2?.badge_color || '#10b981'}50`
                      }}
                    >
                      {currentData.news2?.risk_level || 'Normal'} Risk
                    </span>
                    <p className={`text-xs font-mono font-bold mt-1 ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                      Score: {currentData.news2?.score ?? 0}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div className={`p-3 rounded-lg border ${
                    currentData.forecast?.time_to_hypoxia_min
                      ? 'bg-red-500/10 border-red-500/30 text-red-300'
                      : darkMode ? 'bg-gray-700/40 border-gray-600/40 text-gray-300' : 'bg-gray-50 border-gray-200 text-gray-700'
                  }`}>
                    <div className="flex items-center gap-2 font-semibold mb-1">
                      {currentData.forecast?.time_to_hypoxia_min ? (
                        <TrendingDown size={16} className="text-red-400 animate-bounce" />
                      ) : (
                        <CheckCircle2 size={16} className="text-emerald-400" />
                      )}
                      <span>Trajectory: {currentData.forecast?.trajectory || 'Stable'}</span>
                    </div>
                    <p className="leading-relaxed">
                      {currentData.forecast?.message || 'Physiological readings are within baseline equilibrium.'}
                    </p>
                  </div>

                  <p className={`text-[11px] leading-relaxed italic ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                    Clinical Protocol: {currentData.news2?.clinical_action || 'Routine monitoring.'}
                  </p>
                </div>
              </div>

              {/* Card 2: Autonomic Nervous System & Stress Index */}
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl p-6 border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400">
                      <Activity size={22} />
                    </div>
                    <div>
                      <h3 className={`text-base font-bold ${darkMode ? 'text-white' : 'text-gray-800'}`}>
                        Autonomic Tone & Stress Index
                      </h3>
                      <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        Heart Rate Variability (HRV - RMSSD)
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span 
                      className="px-3 py-1 rounded-full text-xs font-bold border"
                      style={{
                        backgroundColor: `${currentData.vitals_analysis?.badge_color || '#3b82f6'}20`,
                        color: currentData.vitals_analysis?.badge_color || '#3b82f6',
                        borderColor: `${currentData.vitals_analysis?.badge_color || '#3b82f6'}50`
                      }}
                    >
                      {currentData.vitals_analysis?.stress_category || 'Normal / Balanced'}
                    </span>
                    <p className={`text-xs font-mono font-bold mt-1 ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                      {currentData.vitals_analysis?.stress_score ?? 28} / 100
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-gray-700/40 rounded-full h-2.5 overflow-hidden mb-3">
                  <div 
                    className="h-2.5 rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.max(5, currentData.vitals_analysis?.stress_score ?? 28))}%`,
                      backgroundColor: currentData.vitals_analysis?.badge_color || '#3b82f6'
                    }}
                  ></div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                  <div className={`p-2.5 rounded-lg ${darkMode ? 'bg-gray-700/30' : 'bg-gray-50'}`}>
                    <span className="text-[11px] text-gray-400 block">HRV RMSSD</span>
                    <span className="font-bold text-sm text-indigo-400">
                      {currentData.vitals_analysis?.hrv_rmssd || 42} ms
                    </span>
                  </div>
                  <div className={`p-2.5 rounded-lg ${darkMode ? 'bg-gray-700/30' : 'bg-gray-50'}`}>
                    <span className="text-[11px] text-gray-400 block">Vagal Recovery Tone</span>
                    <span className={`font-semibold text-xs ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                      {currentData.vitals_analysis?.parasympathetic_tone || 'Optimal Recovery'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 3: Caregiver Remote Telegram Link & Acknowledgment Banner */}
              <div className={`col-span-1 md:col-span-2 p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs ${
                currentData.caregiver_ack?.acknowledged
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : darkMode ? 'bg-blue-900/20 border-blue-700/40 text-blue-300' : 'bg-blue-50 border-blue-200 text-blue-800'
              }`}>
                <div className="flex items-center gap-2.5">
                  <Radio size={18} className="animate-pulse flex-shrink-0" />
                  <div>
                    <span className="font-bold">Two-Way Telegram Caregiver Dispatch: </span>
                    {currentData.caregiver_ack?.acknowledged ? (
                      <span>Alert acknowledged remotely by caregiver <b>{currentData.caregiver_ack.by}</b> at {new Date(currentData.caregiver_ack.timestamp).toLocaleTimeString()}</span>
                    ) : (
                      <span>Connected & Standby. Caregivers can send <b>/vitals</b>, <b>/status</b>, or <b>/ack</b> via Telegram bot anytime.</span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setShowReportModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-all flex items-center gap-1.5 flex-shrink-0"
                >
                  <FileText size={14} />
                  <span>Clinical Report</span>
                </button>
              </div>

            </div>

            {/* Recommendation */}
            <div className="col-span-12">
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl p-6 border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <h2 className={`text-xl font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-800'} flex items-center`}>
                  <Shield className="mr-2 text-indigo-500" size={24} />
                  Health Recommendation
                </h2>
                <div className={`p-4 rounded-lg ${darkMode ? 'bg-gray-700/50' : 'bg-gray-100'}`}>
                  <p className={`${darkMode ? 'text-gray-200' : 'text-gray-700'} leading-relaxed`}>
                    {currentData.recommendation}
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Access Digital Twin & Simulation Banners */}
            <div className="col-span-12 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div 
                onClick={() => setView('twin')}
                className={`p-5 rounded-xl border cursor-pointer transition-all hover:scale-[1.01] flex items-center justify-between ${
                  darkMode ? 'bg-gradient-to-r from-blue-900/40 to-indigo-900/30 border-blue-700/50 text-white' : 'bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200 text-gray-900'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="p-3 rounded-xl bg-blue-500/20 text-blue-400">
                    <Box size={26} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">3D Bio-Twin Hologram</h3>
                    <p className={`text-xs ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                      Watch real-time WebGL organ-level heartbeat pulsing & free alarms
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow">
                  Explore 3D Twin →
                </span>
              </div>

              <div 
                onClick={() => setView('simulation')}
                className={`p-5 rounded-xl border cursor-pointer transition-all hover:scale-[1.01] flex items-center justify-between ${
                  darkMode ? 'bg-gradient-to-r from-purple-900/40 to-pink-900/30 border-purple-700/50 text-white' : 'bg-gradient-to-r from-purple-50 to-pink-50 border-purple-200 text-gray-900'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="p-3 rounded-xl bg-purple-500/20 text-purple-400">
                    <Sparkles size={26} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">"What-If" Simulation Engine</h3>
                    <p className={`text-xs ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                      Simulate cardio exercise, beta-blockers & stress trajectories
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white shadow">
                  Run Sandbox →
                </span>
              </div>
            </div>

            {/* Chart */}
            <div className="col-span-12">
              <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl p-6 border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <h2 className={`text-xl font-semibold mb-6 ${darkMode ? 'text-white' : 'text-gray-800'}`}>
                  Real-Time Monitoring
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#374151' : '#e5e7eb'} />
                      <XAxis dataKey="time" stroke={darkMode ? '#9ca3af' : '#6b7280'} />
                      <YAxis yAxisId="left" stroke={darkMode ? '#9ca3af' : '#6b7280'} domain={[40, 150]} />
                      <YAxis yAxisId="right" orientation="right" stroke={darkMode ? '#9ca3af' : '#6b7280'} domain={[85, 100]} />
                      <Tooltip contentStyle={{ backgroundColor: darkMode ? '#1f2937' : '#ffffff', borderColor: darkMode ? '#4b5563' : '#e5e7eb' }} />
                      <Legend />
                      <Line yAxisId="left" type="monotone" dataKey="HeartRate" stroke="#ef4444" strokeWidth={2} />
                      <Line yAxisId="right" type="monotone" dataKey="SpO2" stroke="#3b82f6" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'twin' && (
          <div className="grid grid-cols-1 gap-6">
            <DigitalTwinAvatar
              heartRate={currentData.HeartRate}
              spo2={currentData.SpO2}
              anomaly={currentData.anomaly}
              arrhythmia={currentData.arrhythmia}
              bradycardia={currentData.bradycardia}
              tachycardia={currentData.tachycardia}
              prediction={currentData.prediction}
              darkMode={darkMode}
              patientName={userProfile?.name || user?.displayName || (user?.email ? user.email.split('@')[0] : "Patient")}
              news2={currentData.news2}
              vitalsAnalysis={currentData.vitals_analysis}
              forecast={currentData.forecast}
            />
          </div>
        )}

        {view === 'simulation' && (
          <div className="grid grid-cols-1 gap-6">
            <SimulationSandbox
              baselineHr={currentData.HeartRate}
              baselineSpo2={currentData.SpO2}
              darkMode={darkMode}
            />
          </div>
        )}

        {view === 'manual' && (
          <div className="grid grid-cols-1 gap-6">
            <ManualInputPage 
              darkMode={darkMode} 
              defaultPatientName={userProfile?.name || user?.displayName || (user?.email ? user.email.split('@')[0] : "")}
              defaultPatientId={user?.uid || ""}
            />
          </div>
        )}

        {view === 'logs' && (
          <div className="grid grid-cols-1 gap-6">
            <div className={`${darkMode ? 'bg-gradient-to-br from-gray-800 to-gray-900' : 'bg-white'} rounded-xl shadow-xl p-6 border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className={`text-xl font-semibold ${darkMode ? 'text-white' : 'text-gray-800'}`}>Health Data Logs</h2>
                  <p className={`text-sm mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Showing {historicalData.length} records • Sorted: Newest (Today) → Oldest • Range: {formatRange()}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setShowReportModal(true)} 
                    className="flex items-center px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-md shadow-emerald-600/30 font-medium text-sm"
                  >
                    <FileText size={18} className="mr-2" /> Clinical PDF Report
                  </button>
                  <button onClick={downloadCSV} className="flex items-center px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-all font-medium text-sm">
                    <Download size={18} className="mr-2" /> Download CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-700">
                  <thead className={darkMode ? 'bg-gray-700/30' : 'bg-gray-50'}>
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Timestamp</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Scenario</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">HR</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">SpO2</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Anomaly</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Arrhythmia</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Brady</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Tachy</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Prediction</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Recommendation</th>
                    </tr>
                  </thead>
                  <tbody className={darkMode ? 'divide-y divide-gray-700' : 'divide-y divide-gray-200'}>
                    {historicalData.map((log, index) => (
                      <tr key={log.id || index} className={index % 2 === 0 ? (darkMode ? 'bg-gray-800/30' : 'bg-white') : (darkMode ? 'bg-gray-800/60' : 'bg-gray-50')}>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm ${darkMode ? 'text-gray-300' : 'text-gray-900'}`}>{log.rawTimestamp ? new Date(log.rawTimestamp).toLocaleString() : (log.serverTimestamp ? new Date(log.serverTimestamp).toLocaleString() : '')}</td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm ${darkMode ? 'text-gray-300' : 'text-gray-900'}`}>{log.scenario || '-'}</td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm font-medium ${getStatusColor(log.HeartRate, 'heart')}`}>{log.HeartRate}</td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm font-medium ${getStatusColor(log.SpO2, 'spo2')}`}>{log.SpO2}%</td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm ${log.anomaly ? 'text-red-500' : 'text-emerald-500'}`}>{log.anomaly ? 'Yes' : 'No'}</td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm ${log.arrhythmia ? 'text-red-500' : 'text-emerald-500'}`}>{log.arrhythmia ? 'Yes' : 'No'}</td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm ${log.bradycardia ? 'text-yellow-500' : 'text-emerald-500'}`}>{log.bradycardia ? 'Yes' : 'No'}</td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm ${log.tachycardia ? 'text-orange-500' : 'text-emerald-500'}`}>{log.tachycardia ? 'Yes' : 'No'}</td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>{log.prediction}</td>
                        <td className={`px-6 py-4 whitespace-nowrap text-sm ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>{log.recommendation}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </div>
          </div>
        )}
      </main>

      <footer className={`py-4 px-6 ${darkMode ? 'bg-gray-900 text-gray-400' : 'bg-gray-100 text-gray-600'}`}>
        <div className="container mx-auto flex justify-between items-center">
          <p className="text-sm">© 2025 IoT Health Monitoring System</p>
          <div className="flex items-center space-x-4 text-sm">
            <button type="button" className="hover:underline bg-transparent border-0 p-0 text-inherit cursor-pointer">Privacy Policy</button>
            <button type="button" className="hover:underline bg-transparent border-0 p-0 text-inherit cursor-pointer">Terms of Service</button>
            <button type="button" className="hover:underline bg-transparent border-0 p-0 text-inherit cursor-pointer">Contact Support</button>
          </div>
        </div>
      </footer>

      {/* 📄 Clinical Telehealth PDF Summary Report Modal */}
      <ClinicalReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        patientName={userProfile?.name || user?.displayName || (user?.email ? user.email.split('@')[0] : 'Patient')}
        patientId={user?.uid || 'IOT-2025-001'}
        historicalData={historicalData}
        currentData={currentData}
        news2={currentData.news2 || {}}
        vitalsAnalysis={currentData.vitals_analysis || {}}
        darkMode={darkMode}
      />
    </div>
  );
}

