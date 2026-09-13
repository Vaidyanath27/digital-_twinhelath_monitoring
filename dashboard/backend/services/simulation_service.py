import numpy as np
import requests
import json
import os
import traceback
from dotenv import load_dotenv

load_dotenv()

class SimulationService:
    def __init__(self, gemini_api_key=None):
        self.gemini_api_key = gemini_api_key or os.getenv("GEMINI_API_KEY")

    def simulate_scenario(self, scenario_type, baseline_hr=72, baseline_spo2=98, params=None, predict_fn=None):
        """
        Runs a time-series physiological simulation.
        Returns a dictionary with time points, trajectory data, triggered anomalies, and clinical analysis.
        """
        params = params or {}
        duration_minutes = int(params.get("duration", 30))
        num_points = 25  # resolution points across the timeline
        timeline = np.linspace(0, duration_minutes, num_points)

        trajectory = []
        alerts_triggered = []

        if scenario_type == "cardio_exercise":
            intensity = params.get("intensity", "moderate")  # light, moderate, vigorous
            if intensity == "light":
                target_hr = baseline_hr + 35
                spo2_dip = 1
            elif intensity == "vigorous":
                target_hr = baseline_hr + 75
                spo2_dip = 4
            else:  # moderate
                target_hr = baseline_hr + 50
                spo2_dip = 2

            # Exercise curve: rise, plateau, recovery
            for t in timeline:
                noise_hr = np.random.uniform(-2.5, 2.5)
                noise_spo2 = np.random.uniform(-0.8, 0.8)
                
                # Active exertion during first 70% of time, then cooldown/recovery
                if t <= duration_minutes * 0.7:
                    progress = t / (duration_minutes * 0.7)
                    hr = baseline_hr + (target_hr - baseline_hr) * (1 - np.exp(-3 * progress)) + noise_hr
                    spo2 = baseline_spo2 - (spo2_dip * progress) + noise_spo2
                else:
                    recovery_progress = (t - duration_minutes * 0.7) / (duration_minutes * 0.3)
                    peak_hr = target_hr
                    hr = peak_hr - (peak_hr - baseline_hr) * (1 - np.exp(-3 * recovery_progress)) + noise_hr
                    spo2 = (baseline_spo2 - spo2_dip) + spo2_dip * (1 - np.exp(-2 * recovery_progress)) + noise_spo2

                hr = int(max(40, min(200, round(hr))))
                spo2 = int(max(70, min(100, round(spo2))))

                eval_result = predict_fn(hr, spo2) if predict_fn else {"status": "Normal"}
                point_data = {
                    "minute": round(float(t), 1),
                    "HeartRate": hr,
                    "SpO2": spo2,
                    "prediction": eval_result.get("status", "Normal"),
                    "anomaly": eval_result.get("anomaly", False),
                    "tachycardia": eval_result.get("tachycardia", 0),
                    "bradycardia": eval_result.get("bradycardia", 0),
                    "arrhythmia": eval_result.get("arrhythmia", 0)
                }
                trajectory.append(point_data)
                if eval_result.get("status") != "Normal" and eval_result.get("status") not in alerts_triggered:
                    alerts_triggered.append(f"Min {round(float(t), 1)}: {eval_result.get('status')} (HR: {hr} BPM, SpO2: {spo2}%)")

        elif scenario_type == "beta_blocker":
            dose = params.get("dose", "standard")  # low, standard, high
            drop_bpm = 15 if dose == "low" else (30 if dose == "high" else 22)

            for t in timeline:
                noise_hr = np.random.uniform(-1.5, 1.5)
                progress = t / duration_minutes
                hr = baseline_hr - drop_bpm * (1 - np.exp(-2.5 * progress)) + noise_hr
                spo2 = baseline_spo2 + np.random.uniform(-0.5, 0.5)

                hr = int(max(38, min(160, round(hr))))
                spo2 = int(max(85, min(100, round(spo2))))

                eval_result = predict_fn(hr, spo2) if predict_fn else {"status": "Normal"}
                point_data = {
                    "minute": round(float(t), 1),
                    "HeartRate": hr,
                    "SpO2": spo2,
                    "prediction": eval_result.get("status", "Normal"),
                    "anomaly": eval_result.get("anomaly", False),
                    "tachycardia": eval_result.get("tachycardia", 0),
                    "bradycardia": eval_result.get("bradycardia", 0),
                    "arrhythmia": eval_result.get("arrhythmia", 0)
                }
                trajectory.append(point_data)
                if eval_result.get("status") != "Normal" and eval_result.get("status") not in alerts_triggered:
                    alerts_triggered.append(f"Min {round(float(t), 1)}: {eval_result.get('status')} (HR: {hr} BPM)")

        elif scenario_type == "caffeine_stimulant":
            cups = int(params.get("cups", 3))
            hr_bump = cups * 10
            for t in timeline:
                noise_hr = np.random.uniform(-3, 3)
                progress = t / duration_minutes
                peak_factor = np.sin(np.pi * min(1.0, progress * 1.2))
                hr = baseline_hr + (hr_bump * peak_factor) + noise_hr
                spo2 = baseline_spo2 + np.random.uniform(-1, 0.5)

                hr = int(max(50, min(190, round(hr))))
                spo2 = int(max(88, min(100, round(spo2))))

                eval_result = predict_fn(hr, spo2) if predict_fn else {"status": "Normal"}
                point_data = {
                    "minute": round(float(t), 1),
                    "HeartRate": hr,
                    "SpO2": spo2,
                    "prediction": eval_result.get("status", "Normal"),
                    "anomaly": eval_result.get("anomaly", False),
                    "tachycardia": eval_result.get("tachycardia", 0),
                    "bradycardia": eval_result.get("bradycardia", 0),
                    "arrhythmia": eval_result.get("arrhythmia", 0)
                }
                trajectory.append(point_data)
                if eval_result.get("status") != "Normal" and eval_result.get("status") not in alerts_triggered:
                    alerts_triggered.append(f"Min {round(float(t), 1)}: {eval_result.get('status')} (HR: {hr} BPM)")

        elif scenario_type == "high_altitude_hypoxia":
            altitude = int(params.get("altitude", 3500))  # in meters
            spo2_drop = min(22, max(6, int((altitude - 1000) / 140)))
            hr_compensation = int(spo2_drop * 1.6)

            for t in timeline:
                progress = t / duration_minutes
                spo2 = baseline_spo2 - (spo2_drop * (1 - np.exp(-2 * progress))) + np.random.uniform(-1, 1)
                hr = baseline_hr + (hr_compensation * (1 - np.exp(-2.2 * progress))) + np.random.uniform(-2, 2)

                hr = int(max(40, min(180, round(hr))))
                spo2 = int(max(65, min(100, round(spo2))))

                eval_result = predict_fn(hr, spo2) if predict_fn else {"status": "Normal"}
                point_data = {
                    "minute": round(float(t), 1),
                    "HeartRate": hr,
                    "SpO2": spo2,
                    "prediction": eval_result.get("status", "Normal"),
                    "anomaly": eval_result.get("anomaly", False),
                    "tachycardia": eval_result.get("tachycardia", 0),
                    "bradycardia": eval_result.get("bradycardia", 0),
                    "arrhythmia": eval_result.get("arrhythmia", 0)
                }
                trajectory.append(point_data)
                if eval_result.get("status") != "Normal" and eval_result.get("status") not in alerts_triggered:
                    alerts_triggered.append(f"Min {round(float(t), 1)}: {eval_result.get('status')} (SpO2: {spo2}%, HR: {hr} BPM)")

        else:
            hr_shift = int(params.get("hr_shift", 20))
            spo2_shift = int(params.get("spo2_shift", -3))
            for t in timeline:
                progress = t / duration_minutes
                hr = baseline_hr + (hr_shift * progress) + np.random.uniform(-2, 2)
                spo2 = baseline_spo2 + (spo2_shift * progress) + np.random.uniform(-1, 1)

                hr = int(max(40, min(200, round(hr))))
                spo2 = int(max(60, min(100, round(spo2))))

                eval_result = predict_fn(hr, spo2) if predict_fn else {"status": "Normal"}
                point_data = {
                    "minute": round(float(t), 1),
                    "HeartRate": hr,
                    "SpO2": spo2,
                    "prediction": eval_result.get("status", "Normal"),
                    "anomaly": eval_result.get("anomaly", False),
                    "tachycardia": eval_result.get("tachycardia", 0),
                    "bradycardia": eval_result.get("bradycardia", 0),
                    "arrhythmia": eval_result.get("arrhythmia", 0)
                }
                trajectory.append(point_data)

        clinical_analysis = self._generate_clinical_prognosis(
            scenario_type=scenario_type,
            baseline_hr=baseline_hr,
            baseline_spo2=baseline_spo2,
            trajectory=trajectory,
            alerts=alerts_triggered
        )

        return {
            "scenario": scenario_type,
            "duration": duration_minutes,
            "trajectory": trajectory,
            "alerts_triggered": alerts_triggered,
            "peak_hr": max([p["HeartRate"] for p in trajectory]) if trajectory else baseline_hr,
            "min_hr": min([p["HeartRate"] for p in trajectory]) if trajectory else baseline_hr,
            "min_spo2": min([p["SpO2"] for p in trajectory]) if trajectory else baseline_spo2,
            "clinical_prognosis": clinical_analysis
        }

    def _generate_clinical_prognosis(self, scenario_type, baseline_hr, baseline_spo2, trajectory, alerts):
        max_hr = max([p["HeartRate"] for p in trajectory]) if trajectory else baseline_hr
        min_spo2 = min([p["SpO2"] for p in trajectory]) if trajectory else baseline_spo2

        api_key = self.gemini_api_key or os.getenv("GEMINI_API_KEY")
        if api_key:
            try:
                url = f"https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key={api_key}"
                prompt = (
                    f"You are a clinical digital twin AI consultant. A patient ran a 'What-If' simulation for scenario '{scenario_type}'. "
                    f"Baseline: HR={baseline_hr} BPM, SpO2={baseline_spo2}%. "
                    f"Simulation Projected Peak HR: {max_hr} BPM, Lowest SpO2: {min_spo2}%. "
                    f"Triggered Alerts: {', '.join(alerts) if alerts else 'None'}. "
                    "Write a 2-3 line concise clinical assessment: safety risk level (Low/Moderate/High), physiological mechanism, and proactive recommendation. "
                    "No bullet points, no markdown special chars, plain natural sentences."
                )
                payload = {
                    "contents": [{"parts": [{"text": prompt}]}]
                }
                res = requests.post(url, json=payload, timeout=12)
                if res.status_code == 200:
                    data = res.json()
                    ai_reply = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                    return ai_reply
            except Exception as e:
                print("Gemini simulation analysis fallback:", e)

        if min_spo2 < 90 or max_hr > 165:
            return (
                f"High physiological strain detected in this simulation. "
                f"Projected peak heart rate reached {max_hr} BPM and oxygen dropped to {min_spo2}%, exceeding safe ambulatory thresholds. "
                f"It is recommended to reduce exertion duration and maintain supplemental hydration and clinical supervision."
            )
        elif max_hr > 120 or min_spo2 < 94:
            return (
                f"Moderate physiological stress observed under the {scenario_type.replace('_', ' ')} scenario. "
                f"Vitals fluctuate near boundary limits with maximum heart rate at {max_hr} BPM. "
                f"Pacing and scheduled recovery intervals are recommended to avoid acute cardiovascular fatigue."
            )
        else:
            return (
                f"Stable physiological tolerance demonstrated. "
                f"The simulation projected hemodynamically stable vitals with heart rate contained within safe limits and SpO2 remaining healthy at {min_spo2}%. "
                f"This simulated regimen appears well-tolerated by the digital twin."
            )
