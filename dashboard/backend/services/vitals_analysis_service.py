"""
vitals_analysis_service.py
==========================
Computes Heart Rate Variability (HRV - RMSSD & SDNN) and an Autonomic
Stress Index (0-100) from wearable pulse intervals.
"""

from collections import deque
import numpy as np


class VitalsAnalysisService:
    def __init__(self, buffer_size=30):
        # Buffer of Inter-Beat Intervals (IBI) in milliseconds
        self.ibi_buffer = deque(maxlen=buffer_size)

    def process_reading(self, heart_rate):
        """
        Accepts current Heart Rate (BPM), derives Inter-Beat Interval (IBI = 60000 / HR),
        and calculates physiological HRV metrics.
        """
        try:
            hr = float(heart_rate)
            if hr > 30 and hr < 240:
                ibi = 60000.0 / hr
                self.ibi_buffer.append(ibi)
        except (ValueError, TypeError):
            pass

        return self.calculate_metrics()

    def calculate_metrics(self):
        """
        Calculates:
        - RMSSD (Root Mean Square of Successive Differences in ms)
        - SDNN (Standard Deviation of NN intervals in ms)
        - Autonomic Stress Index (0-100)
        - Stress Category (Relaxed, Balanced, Elevated Stress, Severe Stress)
        """
        if len(self.ibi_buffer) < 4:
            return {
                "hrv_rmssd": 42.0,       # Healthy adult baseline default
                "hrv_sdnn": 50.0,
                "stress_score": 28,      # Low / Balanced default
                "stress_category": "Normal / Balanced",
                "parasympathetic_tone": "Normal",
                "badge_color": "#10b981"
            }

        ibis = np.array(self.ibi_buffer)
        
        # 1. SDNN
        sdnn = float(np.std(ibis))

        # 2. RMSSD: Root mean square of successive differences
        diffs = np.diff(ibis)
        if len(diffs) > 0:
            rmssd = float(np.sqrt(np.mean(diffs ** 2)))
        else:
            rmssd = sdnn

        # If constant or near zero diffs, ensure physiological floor
        if rmssd < 5.0:
            rmssd = 12.0

        # 3. Autonomic Stress Score (0 - 100)
        # Clinical physiology: Higher RMSSD indicates strong parasympathetic (vagal) tone / recovery.
        # Lower RMSSD (< 25 ms) + high HR indicates sympathetic dominance (high stress / physical exhaustion).
        # We map RMSSD [10ms to 80ms] inversely to [100 to 0] stress points.
        normalized_stress = max(0.0, min(100.0, (1.0 - (rmssd - 10.0) / 70.0) * 100.0))
        stress_score = int(round(normalized_stress))

        if stress_score <= 25:
            stress_category = "Relaxed / Low Stress"
            parasympathetic_tone = "High (Optimal Vagal Recovery)"
            badge_color = "#10b981"
        elif stress_score <= 50:
            stress_category = "Normal / Balanced"
            parasympathetic_tone = "Balanced Autonomic State"
            badge_color = "#3b82f6"
        elif stress_score <= 75:
            stress_category = "Elevated Stress"
            parasympathetic_tone = "Sympathetic Activation"
            badge_color = "#f97316"
        else:
            stress_category = "Severe Stress / Strain"
            parasympathetic_tone = "High Sympathetic Overdrive"
            badge_color = "#ef4444"

        return {
            "hrv_rmssd": round(rmssd, 1),
            "hrv_sdnn": round(sdnn, 1),
            "stress_score": stress_score,
            "stress_category": stress_category,
            "parasympathetic_tone": parasympathetic_tone,
            "badge_color": badge_color
        }


vitals_analysis_service = VitalsAnalysisService()
