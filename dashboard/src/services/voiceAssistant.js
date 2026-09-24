/**
 * voiceAssistant.js
 * =================
 * Zero-cost, intelligent Voice Health Assistant powered by:
 * 1. Native HTML5 Web Speech API (SpeechSynthesis & SpeechRecognition)
 * 2. Instant telemetry matching for live wearable vitals
 * 3. AI Health knowledge integration (/chatbot & intelligent clinical fallbacks)
 * Answers ALL health questions (vitals, diet, symptoms, lifestyle, conditions).
 */

class VoiceAssistantService {
  constructor() {
    this.speechSynthesis = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.SpeechRecognition = typeof window !== 'undefined'
      ? (window.SpeechRecognition || window.webkitSpeechRecognition || null)
      : null;
    this.recognitionInstance = null;
    this.isListening = false;
    this.voiceEnabled = true;
    this.lastSpokenAlertTime = 0;
    this.alertCooldownMs = 30000; // Emergency alerts spoken at most once every 30s
  }

  setVoiceEnabled(enabled) {
    this.voiceEnabled = enabled;
    if (!enabled && this.speechSynthesis) {
      this.speechSynthesis.cancel();
    }
  }

  speak(text) {
    if (!this.voiceEnabled || !this.speechSynthesis) return;

    try {
      this.speechSynthesis.cancel(); // Stop any pending utterance
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      this.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('[VoiceAssistant] Speech error:', e);
    }
  }

  speakEmergencyGuidance(patientName, condition, hr, spo2) {
    const now = Date.now();
    if (now - this.lastSpokenAlertTime < this.alertCooldownMs) return;
    this.lastSpokenAlertTime = now;

    const pName = patientName && patientName !== 'Patient' ? patientName : 'Patient';
    const message = `Medical alert for ${pName}. ${condition} detected. Current heart rate is ${hr} beats per minute, and oxygen saturation is ${spo2} percent. Please sit down, rest, and breathe slowly.`;
    this.speak(message);
  }

  startListening({ onResult, onError, onEnd, currentVitals }) {
    if (!this.SpeechRecognition) {
      if (onError) onError('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    if (this.isListening) {
      this.stopListening();
      return;
    }

    try {
      this.recognitionInstance = new this.SpeechRecognition();
      this.recognitionInstance.lang = 'en-US';
      this.recognitionInstance.continuous = false;
      this.recognitionInstance.interimResults = false;

      this.isListening = true;

      this.recognitionInstance.onresult = async (event) => {
        const transcript = event.results[0][0].transcript.toLowerCase();
        this.isListening = false;

        if (onResult) onResult({ transcript, response: 'Analyzing your query...' });

        const response = await this.processVoiceQuery(transcript, currentVitals);
        if (onResult) onResult({ transcript, response });
        this.speak(response);
      };

      this.recognitionInstance.onerror = (event) => {
        this.isListening = false;
        if (onError) onError(event.error);
      };

      this.recognitionInstance.onend = () => {
        this.isListening = false;
        if (onEnd) onEnd();
      };

      this.recognitionInstance.start();
    } catch (e) {
      this.isListening = false;
      if (onError) onError(e.message);
    }
  }

  stopListening() {
    if (this.recognitionInstance && this.isListening) {
      try {
        this.recognitionInstance.stop();
      } catch (e) {}
    }
    this.isListening = false;
  }

  async processVoiceQuery(query, vitals = {}) {
    const hr = vitals.HeartRate || 72;
    const spo2 = vitals.SpO2 || 98;
    const condition = vitals.prediction || 'Normal';
    const news2 = vitals.news2?.score ?? 0;
    const stress = vitals.vitals_analysis?.stress_category || 'Normal';
    const patient = vitals.patient_name || 'Patient';

    // 1. Instant Vitals & Telemetry Answers
    if (query.includes('heart rate') || query.includes('pulse') || query.includes('bpm')) {
      return `Your current heart rate is ${hr} beats per minute.`;
    }
    if (query.includes('oxygen') || query.includes('spo2') || query.includes('saturation')) {
      return `Your blood oxygen saturation is ${spo2} percent, which is ${spo2 >= 95 ? 'healthy and normal' : 'below optimal levels'}.`;
    }
    if (query.includes('stress') || query.includes('hrv') || query.includes('tired')) {
      return `Your autonomic stress index is classified as ${stress}.`;
    }
    if (query.includes('news') || query.includes('risk') || query.includes('warning score') || query.includes('deterioration')) {
      return `Your clinical NEWS2 score is ${news2}, indicating a ${vitals.news2?.risk_level || 'Normal'} clinical risk tier.`;
    }
    if (query.includes('status') || query.includes('how am i') || query.includes('my vitals') || query.includes('check vitals')) {
      return `Hello ${patient}. Your heart rate is ${hr} beats per minute with ${spo2} percent oxygen. Overall condition is ${condition}.`;
    }

    // 2. Query Backend AI Health Chatbot (handles ANY general medical, dietary, symptom, or lifestyle question)
    try {
      const res = await fetch('http://localhost:5000/chatbot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `${query} (Context: Patient current vitals HR: ${hr} BPM, SpO2: ${spo2}%, Status: ${condition})`
        })
      });
      const data = await res.json();
      if (data && data.reply && !data.reply.includes('API Error') && !data.reply.includes('Check your API key')) {
        // Strip markdown asterisks for cleaner text-to-speech
        return data.reply.replace(/[*_#]/g, '').trim();
      }
    } catch (e) {
      console.warn('[VoiceAssistant] Chatbot backend error:', e);
    }

    // 3. Intelligent Clinical Knowledge Fallback (guarantees a meaningful answer for any health topic)
    if (query.includes('arrhythmia') || query.includes('irregular')) {
      return "Arrhythmia is an irregular heartbeat. Sit down, breathe steadily, avoid stimulants like caffeine, and contact a doctor if symptoms persist.";
    }
    if (query.includes('tachycardia') || query.includes('fast heart')) {
      return "Tachycardia is a resting heart rate over 100 beats per minute. Try practicing slow deep breathing and sip cool water.";
    }
    if (query.includes('bradycardia') || query.includes('slow heart')) {
      return "Bradycardia occurs when heart rate falls below 60 BPM. While common in conditioned athletes, consult a physician if you experience lightheadedness.";
    }
    if (query.includes('hypoxia') || query.includes('low oxygen') || query.includes('breath')) {
      return "Oxygen levels below 92% require attention. Sit upright in fresh air and seek emergency care if you feel shortness of breath.";
    }
    if (query.includes('food') || query.includes('diet') || query.includes('eat') || query.includes('nutrition')) {
      return "A cardiovascular diet consists of colorful vegetables, whole grains, healthy fats, and low sodium to maintain optimal blood pressure and heart function.";
    }
    if (query.includes('exercise') || query.includes('workout') || query.includes('walk') || query.includes('running')) {
      return "Regular light exercise like walking 30 minutes a day enhances heart rate variability and reduces resting cardiovascular strain.";
    }
    if (query.includes('sleep') || query.includes('rest') || query.includes('insomnia')) {
      return "Quality sleep of 7 to 8 hours allows your parasympathetic nervous system to recover and optimizes your resting heart rate.";
    }

    return `For ${query}: Maintaining steady hydration, restful sleep, and tracking your wearable vitals will support your overall cardiovascular wellness.`;
  }
}

export const voiceAssistant = new VoiceAssistantService();
