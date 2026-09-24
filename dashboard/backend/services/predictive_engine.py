"""
predictive_engine.py
====================
Provides Clinical NEWS2 (National Early Warning Score) scoring and
predictive Time-to-Criticality deterioration forecasting based on
rolling telemetry trends.
"""

from collections import deque
import time
import numpy as np


class PredictiveEngine:
    def __init__(self, max_history=30):
        # Rolling buffer of (timestamp, hr, spo2)
        self.history = deque(maxlen=max_history)
        self.max_history = max_history

    def add_reading(self, hr, spo2):
        """Record an instantaneous telemetry reading."""
        try:
            hr_val = float(hr)
            spo2_val = float(spo2)
            self.history.append((time.time(), hr_val, spo2_val))
        except (ValueError, TypeError):
            pass

    def compute_news2(self, hr, spo2):
        """
        Calculate NHS UK NEWS2 (National Early Warning Score) matrix for HR & SpO2.
        Scale 1 (Standard SpO2 monitoring):
          SpO2:
            >= 96%: 0
            94 - 95%: 1
            92 - 93%: 2
            <= 91%: 3
          Heart Rate:
            51 - 90 BPM: 0
            41 - 50 or 91 - 110 BPM: 1
            111 - 130 BPM: 2
            <= 40 or >= 131 BPM: 3
        """
        hr_score = 0
        spo2_score = 0

        # HR sub-score
        if hr <= 40 or hr >= 131:
            hr_score = 3
        elif 111 <= hr <= 130:
            hr_score = 2
        elif (41 <= hr <= 50) or (91 <= hr <= 110):
            hr_score = 1
        else:
            hr_score = 0

        # SpO2 sub-score
        if spo2 <= 91:
            spo2_score = 3
        elif 92 <= spo2 <= 93:
            spo2_score = 2
        elif 94 <= spo2 <= 95:
            spo2_score = 1
        else:
            spo2_score = 0

        total_score = hr_score + spo2_score

        # Clinical Risk Level
        if total_score >= 7 or hr_score == 3 or spo2_score == 3:
            risk_level = "High / Urgent"
            clinical_action = "Urgent clinical escalation required. Continuous vitals monitoring."
            badge_color = "#ef4444"
        elif 5 <= total_score <= 6:
            risk_level = "Medium"
            clinical_action = "Urgent clinical review by healthcare provider. Increase observation frequency."
            badge_color = "#f97316"
        elif 1 <= total_score <= 4:
            risk_level = "Low"
            clinical_action = "Ward-level or home care observation. Reassess periodically."
            badge_color = "#eab308"
        else:
            risk_level = "Normal"
            clinical_action = "Stable physiological parameters. Routine wellness tracking."
            badge_color = "#10b981"

        return {
            "score": total_score,
            "hr_subscore": hr_score,
            "spo2_subscore": spo2_score,
            "risk_level": risk_level,
            "clinical_action": clinical_action,
            "badge_color": badge_color
        }

    def forecast_criticality(self, hr, spo2):
        """
        Estimates rate of change (first derivative slope) over the rolling buffer
        and projects Time-to-Criticality (minutes to hypoxia <90% or tachycardia >125 BPM).
        """
        if len(self.history) < 4:
            return {
                "forecast_available": False,
                "message": "Collecting baseline telemetry trend points...",
                "spo2_slope_per_min": 0.0,
                "hr_slope_per_min": 0.0,
                "time_to_hypoxia_min": None,
                "time_to_tachycardia_min": None,
                "trajectory": "Stable"
            }

        times = np.array([pt[0] for pt in self.history])
        hrs = np.array([pt[1] for pt in self.history])
        spo2s = np.array([pt[2] for pt in self.history])

        # Normalize time to minutes relative to oldest point
        dt_minutes = (times - times[0]) / 60.0
        if dt_minutes[-1] <= 0:
            dt_minutes[-1] = 0.001

        # Linear regression slope (units / min)
        try:
            spo2_slope = float(np.polyfit(dt_minutes, spo2s, 1)[0])
        except Exception:
            spo2_slope = 0.0

        try:
            hr_slope = float(np.polyfit(dt_minutes, hrs, 1)[0])
        except Exception:
            hr_slope = 0.0

        time_to_hypoxia = None
        time_to_tachycardia = None
        trajectory = "Stable"
        warning_msg = "Vitals are physiologically stable."

        # SpO2 downward trajectory (hypoxia risk: threshold 90%)
        if spo2_slope < -0.3 and spo2 > 90:
            minutes_left = (spo2 - 90.0) / abs(spo2_slope)
            if 0 < minutes_left <= 60:
                time_to_hypoxia = round(minutes_left, 1)
                trajectory = "Deteriorating (Desaturating)"
                warning_msg = f"Oxygen desaturation trajectory: SpO2 dropping at {abs(spo2_slope):.1f}%/min. Projected hypoxia (<90%) in ~{time_to_hypoxia} min."

        # Heart Rate upward trajectory (tachycardia risk: threshold 125 BPM)
        if hr_slope > 1.0 and hr < 125:
            minutes_left = (125.0 - hr) / hr_slope
            if 0 < minutes_left <= 60:
                time_to_tachycardia = round(minutes_left, 1)
                if trajectory == "Stable":
                    trajectory = "Elevating (Tachycardic Trend)"
                    warning_msg = f"Rapid heart rate acceleration: HR rising at {hr_slope:.1f} BPM/min. Critical tachycardia projected in ~{time_to_tachycardia} min."

        if spo2 <= 90:
            trajectory = "Critical (Hypoxia Present)"
            warning_msg = "Immediate clinical action: Oxygen saturation is critically low (<90%)."
        elif hr >= 130:
            trajectory = "Critical (Severe Tachycardia Present)"
            warning_msg = "Immediate clinical action: Heart rate critically exceeds resting threshold (>130 BPM)."

        return {
            "forecast_available": True,
            "message": warning_msg,
            "spo2_slope_per_min": round(spo2_slope, 2),
            "hr_slope_per_min": round(hr_slope, 2),
            "time_to_hypoxia_min": time_to_hypoxia,
            "time_to_tachycardia_min": time_to_tachycardia,
            "trajectory": trajectory
        }


# Singleton instance
predictive_engine = PredictiveEngine()
