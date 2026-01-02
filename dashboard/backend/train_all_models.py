import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
import joblib

# ===========================================
# LOAD DATASET
# ===========================================
df = pd.read_excel("patients_data_with_alerts.xlsx")

# Rename columns for easier use
df = df.rename(columns={
    "Heart Rate": "HR",
    "SpO2": "SP"
})

# Extract features (matches backend!!)
X = df[["HR", "SP"]].values

# ===========================================
# 1️⃣ TRAIN ANOMALY DETECTOR (Isolation Forest)
# ===========================================
df["anomaly_flag"] = 0
df.loc[df["SP"] < 92, "anomaly_flag"] = 1
df.loc[df["HR"] < 50, "anomaly_flag"] = 1  #50 
df.loc[df["HR"] > 130, "anomaly_flag"] = 1

anomaly_model = IsolationForest(contamination=0.1, random_state=42)
anomaly_model.fit(X)

joblib.dump(anomaly_model, "models/anomaly_iforest.joblib")
print("✔ anomaly_iforest.joblib saved")

# ===========================================
# 2️⃣ ARRHYTHMIA MODEL
# ===========================================
df["arr"] = df["Heart Rate Alert"].apply(lambda v: 1 if v == "High" else 0)

arrhythmia_model = RandomForestClassifier()
arrhythmia_model.fit(X, df["arr"])

joblib.dump(arrhythmia_model, "models/arrhythmia_model.joblib")
print("✔ arrhythmia_model.joblib saved")

# ===========================================
# 3️⃣ BRADYCARDIA MODEL (HR < 60)
# ===========================================
df["brady_flag"] = df["HR"].apply(lambda v: 1 if v < 60 else 0)

# Check if dataset contains both classes
if df["brady_flag"].nunique() < 2:
    print("⚠️ No bradycardia cases found in dataset. Creating a dummy model.")
    
    # Dummy model that always predicts 0
    class DummyBradyModel:
        def predict(self, X):
            return np.zeros(len(X), dtype=int)

    brady_model = DummyBradyModel()
else:
    brady_model = LogisticRegression()
    brady_model.fit(X, df["brady_flag"])

joblib.dump(brady_model, "models/brady_model.joblib")
print("✔ brady_model.joblib saved (with fallback if needed)")


# ===========================================
# 4️⃣ TACHYCARDIA MODEL (HR > 100)
# ===========================================
df["tachy_flag"] = df["HR"].apply(lambda v: 1 if v > 100 else 0)

# Check if we have both classes (0 and 1)
if df["tachy_flag"].nunique() < 2:
    print("⚠️ No tachycardia cases found in dataset. Creating a dummy model.")
    
    # Dummy model to always predict 0
    class DummyTachyModel:
        def predict(self, X):
            return np.zeros(len(X), dtype=int)

    tachy_model = DummyTachyModel()
else:
    tachy_model = LogisticRegression()
    tachy_model.fit(X, df["tachy_flag"])

joblib.dump(tachy_model, "models/tachy_model.joblib")
print("✔ tachy_model.joblib saved (with fallback if needed)")

print("\n🎉 ALL MODELS TRAINED AND SAVED SUCCESSFULLY!")
