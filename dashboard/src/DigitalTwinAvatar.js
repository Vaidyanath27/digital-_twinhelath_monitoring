import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { Heart, Droplets, Volume2, VolumeX, Bell, AlertTriangle, Send } from 'lucide-react';

export default function DigitalTwinAvatar({
  heartRate = 72,
  spo2 = 98,
  anomaly = false,
  arrhythmia = 0,
  bradycardia = 0,
  tachycardia = 0,
  prediction = 'Normal',
  darkMode = true,
  patientName = 'Patient',
  news2 = null,
  vitalsAnalysis = null,
  forecast = null
}) {
  const mountRef = useRef(null);
  const audioCtxRef = useRef(null);
  const [audioAlertsEnabled, setAudioAlertsEnabled] = useState(false);
  const [browserNotificationsEnabled, setBrowserNotificationsEnabled] = useState(false);
  const [telegramSending, setTelegramSending] = useState(false);
  const [telegramMsg, setTelegramMsg] = useState('');
  const [botUsername, setBotUsername] = useState('HealthTwinAlert_bot');
  const lastAlertTimeRef = useRef(0);

  useEffect(() => {
    fetch('http://localhost:5000/api/telegram/status')
      .then((r) => r.json())
      .then((d) => {
        if (d?.bot_username) setBotUsername(d.bot_username);
      })
      .catch(() => {});
  }, []);

  const sendTelegramTest = async () => {
    setTelegramSending(true);
    setTelegramMsg('');
    try {
      const res = await fetch('http://localhost:5000/api/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_name: patientName })
      });
      const data = await res.json();
      if (data?.bot_username) setBotUsername(data.bot_username);
      if (res.ok) {
        setTelegramMsg(`✅ Real-time alert for ${patientName} dispatched to Telegram!`);
      } else {
        setTelegramMsg(data.message || `Please open @${data?.bot_username || botUsername} in Telegram and click Start first.`);
      }
    } catch (e) {
      setTelegramMsg('Backend error. Make sure app.py is running.');
    } finally {
      setTelegramSending(false);
      setTimeout(() => setTelegramMsg(''), 9000);
    }
  };

  // Sound generator using native Web Audio API (100% Free, zero dependencies)
  const playAlertSound = useCallback((type = 'warning') => {
    if (!audioAlertsEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'critical') {
        // High-pitched urgent double beep
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.35);
      } else {
        // Subtle cardiac monitor blip
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.2);
      }
    } catch (e) {
      console.warn("Audio alert error:", e);
    }
  }, [audioAlertsEnabled]);

  // Free Browser Desktop Notification
  const requestNotificationPermission = async () => {
    if (!("Notification" in window)) {
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        setBrowserNotificationsEnabled(true);
        new Notification("Digital Twin Monitoring Active", {
          body: "Free real-time health anomaly notifications enabled.",
          icon: "/favicon.ico"
        });
      } else {
        setBrowserNotificationsEnabled(false);
      }
    } catch (err) {
      console.warn("Notification error:", err);
    }
  };

  // Trigger alerts on abnormal condition
  useEffect(() => {
    const isAbnormal = anomaly || arrhythmia === 1 || bradycardia === 1 || tachycardia === 1 || spo2 < 92;
    const now = Date.now();
    // Debounce alerts to once every 12 seconds
    if (isAbnormal && now - lastAlertTimeRef.current > 12000) {
      lastAlertTimeRef.current = now;
      playAlertSound(tachycardia || arrhythmia || spo2 < 90 ? 'critical' : 'warning');

      if (browserNotificationsEnabled && Notification.permission === "granted") {
        new Notification("🚨 Health Anomaly Alert!", {
          body: `Detected: ${prediction}. HR: ${heartRate} BPM, SpO2: ${spo2}%.`,
          tag: "health-alert"
        });
      }
    }
  }, [heartRate, spo2, anomaly, arrhythmia, bradycardia, tachycardia, prediction, browserNotificationsEnabled, playAlertSound]);

  // Three.js 3D WebGL Digital Twin Scene
  useEffect(() => {
    const currentMount = mountRef.current;
    if (!currentMount) return;

    // Scene, Camera, Renderer
    const width = currentMount.clientWidth || 500;
    const height = 440;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(darkMode ? 0x0a0e1a : 0xf8fafc, 0.035);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0.4, 4.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    currentMount.appendChild(renderer.domElement);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const heartPointLight = new THREE.PointLight(0xff2255, 2.5, 6);
    heartPointLight.position.set(0, 0.4, 0.5);
    scene.add(heartPointLight);

    const lungLeftLight = new THREE.PointLight(0x00d8ff, 1.8, 5);
    lungLeftLight.position.set(-0.6, 0.5, 0.3);
    scene.add(lungLeftLight);

    const lungRightLight = new THREE.PointLight(0x00d8ff, 1.8, 5);
    lungRightLight.position.set(0.6, 0.5, 0.3);
    scene.add(lungRightLight);

    // Twin Group
    const twinGroup = new THREE.Group();
    scene.add(twinGroup);

    // 1. Holographic Human Torso Wireframe
    const torsoGeo = new THREE.CylinderGeometry(0.85, 0.65, 2.0, 16, 12, true);
    const torsoMat = new THREE.MeshStandardMaterial({
      color: darkMode ? 0x3b82f6 : 0x6366f1,
      wireframe: true,
      transparent: true,
      opacity: darkMode ? 0.22 : 0.28,
      roughness: 0.3
    });
    const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
    torsoMesh.position.y = 0.2;
    twinGroup.add(torsoMesh);

    // Head Silhouette
    const headGeo = new THREE.SphereGeometry(0.42, 16, 12);
    const headMat = new THREE.MeshStandardMaterial({
      color: darkMode ? 0x60a5fa : 0x818cf8,
      wireframe: true,
      transparent: true,
      opacity: darkMode ? 0.18 : 0.22
    });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.position.y = 1.6;
    twinGroup.add(headMesh);

    // 2. 3D Heart Mesh (Left atrium & ventricles stylized)
    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, 0);
    heartShape.bezierCurveTo(0, 0.2, -0.25, 0.45, -0.5, 0.45);
    heartShape.bezierCurveTo(-0.8, 0.45, -0.8, 0.1, -0.8, 0.1);
    heartShape.bezierCurveTo(-0.8, -0.2, -0.4, -0.6, 0, -0.9);
    heartShape.bezierCurveTo(0.4, -0.6, 0.8, -0.2, 0.8, 0.1);
    heartShape.bezierCurveTo(0.8, 0.1, 0.8, 0.45, 0.5, 0.45);
    heartShape.bezierCurveTo(0.25, 0.45, 0, 0.2, 0, 0);

    const extrudeSettings = {
      depth: 0.35,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 2,
      bevelSize: 0.1,
      bevelThickness: 0.1
    };
    const heartGeo = new THREE.ExtrudeGeometry(heartShape, extrudeSettings);
    heartGeo.center();

    const heartMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.6,
      metalness: 0.2,
      roughness: 0.3,
      transparent: true,
      opacity: 0.92
    });
    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.scale.set(0.42, 0.42, 0.42);
    heartMesh.position.set(-0.12, 0.45, 0.15);
    twinGroup.add(heartMesh);

    // Aortic Arch & Vitals Conduit
    const aortaCurve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(-0.12, 0.65, 0.15),
      new THREE.Vector3(-0.12, 1.05, 0.1),
      new THREE.Vector3(0.18, 0.95, 0.05),
      new THREE.Vector3(0.12, 0.6, 0.05)
    );
    const aortaGeo = new THREE.TubeGeometry(aortaCurve, 20, 0.045, 8, false);
    const aortaMat = new THREE.MeshStandardMaterial({
      color: 0xf87171,
      emissive: 0xef4444,
      emissiveIntensity: 0.4
    });
    const aortaMesh = new THREE.Mesh(aortaGeo, aortaMat);
    twinGroup.add(aortaMesh);

    // 3. 3D Lungs Geometry (Pair of elliptical volumes)
    const lungMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.6,
      wireframe: true
    });

    const leftLungGeo = new THREE.SphereGeometry(0.32, 16, 12);
    leftLungGeo.scale(0.8, 1.4, 0.6);
    const leftLungMesh = new THREE.Mesh(leftLungGeo, lungMat);
    leftLungMesh.position.set(-0.45, 0.45, 0.0);
    twinGroup.add(leftLungMesh);

    const rightLungGeo = new THREE.SphereGeometry(0.32, 16, 12);
    rightLungGeo.scale(0.8, 1.4, 0.6);
    const rightLungMesh = new THREE.Mesh(rightLungGeo, lungMat.clone());
    rightLungMesh.position.set(0.45, 0.45, 0.0);
    twinGroup.add(rightLungMesh);

    // 4. Bio-field Ambient Floating Particles
    const particlesGeo = new THREE.BufferGeometry();
    const particleCount = 140;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 3.2;
      positions[i + 1] = (Math.random() - 0.5) * 3.5;
      positions[i + 2] = (Math.random() - 0.5) * 2.5;
    }
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particlesMat = new THREE.PointsMaterial({
      size: 0.04,
      color: darkMode ? 0x38bdf8 : 0x6366f1,
      transparent: true,
      opacity: 0.65
    });
    const particleSystem = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particleSystem);

    // Interactive mouse rotation drag
    let isDragging = false;
    let previousMousePosition = { x: 0, y: 0 };

    const onMouseDown = (e) => {
      isDragging = true;
      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e) => {
      if (!isDragging) return;
      const deltaX = e.clientX - previousMousePosition.x;
      const deltaY = e.clientY - previousMousePosition.y;
      twinGroup.rotation.y += deltaX * 0.008;
      twinGroup.rotation.x += deltaY * 0.005;
      twinGroup.rotation.x = Math.max(-0.4, Math.min(0.4, twinGroup.rotation.x));
      previousMousePosition = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const domElement = renderer.domElement;
    domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    // Dynamic animation loop
    let animationFrameId;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Subtle breathing motion for lungs
      const breathCycle = Math.sin(elapsedTime * 1.5) * 0.06;
      leftLungMesh.scale.set(0.8 + breathCycle, 1.4 + breathCycle, 0.6 + breathCycle);
      rightLungMesh.scale.set(0.8 + breathCycle, 1.4 + breathCycle, 0.6 + breathCycle);

      // Heartbeat pulse calculation matching real-time BPM
      const currentBpm = Math.max(35, Math.min(190, heartRate || 72));
      const bps = currentBpm / 60; // beats per second
      // Asymmetric cardiac cycle: quick systolic contraction, slower diastolic refill
      const phase = (elapsedTime * bps) % 1;
      let pulseScale = 1;
      if (phase < 0.25) {
        pulseScale = 1 + 0.22 * Math.sin((phase / 0.25) * Math.PI);
      } else if (phase < 0.45) {
        pulseScale = 1 + 0.10 * Math.sin(((phase - 0.25) / 0.2) * Math.PI);
      }

      heartMesh.scale.set(0.42 * pulseScale, 0.42 * pulseScale, 0.42 * pulseScale);

      // Color shifts based on current vital condition
      if (tachycardia || currentBpm > 100) {
        heartMat.color.setHex(0xef4444); // Crimson red
        heartMat.emissive.setHex(0xdc2626);
        heartMat.emissiveIntensity = 1.0;
        heartPointLight.color.setHex(0xff0033);
      } else if (bradycardia || currentBpm < 60) {
        heartMat.color.setHex(0xf59e0b); // Amber
        heartMat.emissive.setHex(0xb45309);
        heartMat.emissiveIntensity = 0.5;
        heartPointLight.color.setHex(0xf59e0b);
      } else if (arrhythmia) {
        heartMat.color.setHex(0xec4899); // Magenta warning
        heartMat.emissive.setHex(0xbe185d);
        heartMat.emissiveIntensity = 0.9;
        heartPointLight.color.setHex(0xec4899);
      } else {
        heartMat.color.setHex(0x10b981); // Healthy Emerald green
        heartMat.emissive.setHex(0x059669);
        heartMat.emissiveIntensity = 0.6;
        heartPointLight.color.setHex(0x10b981);
      }

      // SpO2 Hypoxia indicators
      const currentSpo2 = spo2 || 98;
      if (currentSpo2 < 90) {
        lungMat.color.setHex(0x6366f1); // Hypoxic indigo
        lungMat.emissive.setHex(0x4338ca);
        lungMat.opacity = 0.85;
      } else if (currentSpo2 < 95) {
        lungMat.color.setHex(0x0284c7);
        lungMat.emissive.setHex(0x0369a1);
        lungMat.opacity = 0.7;
      } else {
        lungMat.color.setHex(0x06b6d4); // Cyan healthy
        lungMat.emissive.setHex(0x0891b2);
        lungMat.opacity = 0.55;
      }

      // Subtle idle auto-rotation if not dragging
      if (!isDragging) {
        twinGroup.rotation.y += 0.003;
      }

      // Slowly rotate particle field
      particleSystem.rotation.y = elapsedTime * 0.03;

      renderer.render(scene, camera);
    };

    animate();

    // Resize handler
    const handleResize = () => {
      if (!currentMount) return;
      const newWidth = currentMount.clientWidth || 500;
      camera.aspect = newWidth / height;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      cancelAnimationFrame(animationFrameId);
      renderer.dispose();
      if (currentMount.contains(renderer.domElement)) {
        currentMount.removeChild(renderer.domElement);
      }
    };
  }, [heartRate, spo2, anomaly, arrhythmia, bradycardia, tachycardia, darkMode]);

  const isAlertActive = anomaly || arrhythmia === 1 || bradycardia === 1 || tachycardia === 1 || spo2 < 93;

  return (
    <div className={`${darkMode ? 'bg-gradient-to-br from-gray-900 via-gray-850 to-gray-900 border-gray-700' : 'bg-white border-gray-200'} rounded-2xl p-6 border shadow-2xl transition-all duration-300`}>
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4 border-b border-gray-700/50 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isAlertActive ? 'bg-red-400' : 'bg-emerald-400'} opacity-75`}></span>
              <span className={`relative inline-flex rounded-full h-3 w-3 ${isAlertActive ? 'bg-red-500' : 'bg-emerald-500'}`}></span>
            </span>
            <h2 className={`text-xl font-bold tracking-tight ${darkMode ? 'text-white' : 'text-gray-900'}`}>
              3D Bio-Twin Simulation (Organ Level)
            </h2>
          </div>
          <p className={`text-xs mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            Real-time WebGL anatomical mesh synced with wearable telemetry • Click & drag to rotate
          </p>
        </div>

        {/* Free Alert Controls */}
        <div className="flex items-center gap-2">
          {/* Audio Alert Toggle */}
          <button
            onClick={() => {
              setAudioAlertsEnabled(!audioAlertsEnabled);
              if (!audioAlertsEnabled) playAlertSound('normal');
            }}
            title={audioAlertsEnabled ? "Audio Alarms Enabled" : "Enable Free Audio Alerts"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              audioAlertsEnabled
                ? 'bg-red-500/20 text-red-400 border-red-500/40 shadow-sm shadow-red-500/20'
                : darkMode
                ? 'bg-gray-800 text-gray-400 border-gray-700 hover:text-white'
                : 'bg-gray-100 text-gray-600 border-gray-300'
            }`}
          >
            {audioAlertsEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>Sound Alarm: {audioAlertsEnabled ? 'ON' : 'OFF'}</span>
          </button>

          {/* Browser Push Alert Toggle */}
          <button
            onClick={requestNotificationPermission}
            title="Enable Free Desktop Push Alerts"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              browserNotificationsEnabled
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-sm shadow-emerald-500/20'
                : darkMode
                ? 'bg-gray-800 text-gray-400 border-gray-700 hover:text-white'
                : 'bg-gray-100 text-gray-600 border-gray-300'
            }`}
          >
            <Bell size={15} />
            <span>{browserNotificationsEnabled ? 'Desktop Push Active' : 'Free Push Alerts'}</span>
          </button>

          {/* Telegram Mobile Alerts Test Button */}
          <button
            onClick={sendTelegramTest}
            disabled={telegramSending}
            title="Send test emergency alert to your phone via Telegram"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              darkMode
                ? 'bg-blue-600/20 text-blue-400 border-blue-500/40 hover:bg-blue-600/30'
                : 'bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100'
            }`}
          >
            <Send size={15} />
            <span>{telegramSending ? 'Sending...' : 'Test Telegram Alert'}</span>
          </button>
        </div>
      </div>

      {/* Telegram Status / Feedback Message */}
      {telegramMsg && (
        <div className="mb-4 p-3 rounded-xl bg-blue-500/20 border border-blue-500/30 text-blue-300 text-xs flex items-center justify-between">
          <span>{telegramMsg}</span>
          <a
            href={`https://t.me/${botUsername}`}
            target="_blank"
            rel="noreferrer"
            className="underline font-semibold text-white ml-2"
          >
            Open @{botUsername} →
          </a>
        </div>
      )}

      {/* Alert Banner if Condition Detected */}
      {isAlertActive && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-between text-sm animate-pulse">
          <div className="flex items-center gap-2.5 text-red-400 font-semibold">
            <AlertTriangle size={18} className="flex-shrink-0" />
            <span>PHYSIOLOGICAL ALERT: {prediction} detected!</span>
          </div>
          <span className="text-xs text-red-300 bg-red-950/60 px-2.5 py-1 rounded-full border border-red-500/20">
            Cardiac Sync Active
          </span>
        </div>
      )}

      {/* 3D Canvas Container */}
      <div className="relative w-full rounded-xl overflow-hidden bg-gradient-to-b from-gray-950/80 to-gray-900/90 border border-gray-800/80">
        <div ref={mountRef} className="w-full cursor-grab active:cursor-grabbing" style={{ height: '440px' }} />

        {/* Live Overlay Metrics Badge */}
        <div className="absolute top-4 left-4 flex flex-col gap-2 pointer-events-none">
          {/* HR Overlay */}
          <div className="backdrop-blur-md bg-black/50 border border-white/10 rounded-xl px-3.5 py-2 flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-red-500/20 text-red-400">
              <Heart size={18} className="animate-pulse" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold tracking-wider text-gray-400">Cardiac Frequency</p>
              <p className="text-base font-extrabold text-white flex items-baseline gap-1">
                {heartRate} <span className="text-[11px] font-normal text-gray-400">BPM</span>
              </p>
            </div>
          </div>

          {/* SpO2 Overlay */}
          <div className="backdrop-blur-md bg-black/50 border border-white/10 rounded-xl px-3.5 py-2 flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400">
              <Droplets size={18} />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold tracking-wider text-gray-400">Oxygen Saturation</p>
              <p className="text-base font-extrabold text-white flex items-baseline gap-1">
                {spo2} <span className="text-[11px] font-normal text-gray-400">%</span>
              </p>
            </div>
          </div>
        </div>

        {/* Top Right Intelligence Overlays */}
        <div className="absolute top-4 right-4 flex flex-col gap-2 items-end pointer-events-none">
          {/* Autonomic Stress Overlay */}
          {vitalsAnalysis && (
            <div className="backdrop-blur-md bg-black/50 border border-white/10 rounded-xl px-3 py-1.5 text-right">
              <p className="text-[9px] uppercase font-bold tracking-wider text-purple-300">Autonomic Stress</p>
              <p className="text-xs font-bold text-white flex items-center justify-end gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: vitalsAnalysis.badge_color || '#3b82f6' }}></span>
                <span>{vitalsAnalysis.stress_score ?? 28}/100</span>
                <span className="text-[10px] font-normal text-gray-300">({vitalsAnalysis.stress_category || 'Balanced'})</span>
              </p>
            </div>
          )}

          {/* NEWS2 Score Overlay */}
          {news2 && (
            <div className="backdrop-blur-md bg-black/50 border border-white/10 rounded-xl px-3 py-1.5 text-right">
              <p className="text-[9px] uppercase font-bold tracking-wider text-amber-300">NEWS2 Deterioration</p>
              <p className="text-xs font-bold text-white flex items-center justify-end gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: news2.badge_color || '#10b981' }}></span>
                <span>Score: {news2.score ?? 0}</span>
                <span className="text-[10px] font-normal text-gray-300">({news2.risk_level || 'Normal'})</span>
              </p>
            </div>
          )}

          {/* Criticality Forecast Warning if deteriorating */}
          {forecast && forecast.time_to_hypoxia_min && (
            <div className="backdrop-blur-md bg-red-950/80 border border-red-500/40 rounded-xl px-3 py-1.5 text-right animate-pulse">
              <p className="text-[9px] uppercase font-bold tracking-wider text-red-300">Predictive Hypoxia</p>
              <p className="text-[11px] font-bold text-red-100">
                SpO2 &lt; 90% in ~{forecast.time_to_hypoxia_min}m
              </p>
            </div>
          )}
        </div>

        {/* Legend Overlay */}
        <div className="absolute bottom-4 right-4 backdrop-blur-md bg-black/60 border border-white/10 rounded-xl p-3 text-[11px] text-gray-300 flex flex-col gap-1.5 pointer-events-none">
          <p className="font-semibold text-white mb-0.5">Bio-Twin Organ Status</p>
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${heartRate > 100 ? 'bg-red-500' : heartRate < 60 ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
            <span>Heart: {heartRate > 100 ? 'Tachycardia Strain' : heartRate < 60 ? 'Bradycardia Strain' : 'Evolutive Homeostasis'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${spo2 < 92 ? 'bg-indigo-500' : 'bg-cyan-400'}`}></span>
            <span>Lungs: {spo2 < 92 ? 'Hypoxic Perfusion' : 'Optimal Ventilation'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
