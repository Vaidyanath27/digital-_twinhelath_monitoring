import os
import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
import joblib

# Ensure models directory exists
base_dir = os.path.dirname(os.path.abspath(__file__))
models_dir = os.path.join(base_dir, "models")
os.makedirs(models_dir, exist_ok=True)

# ===========================================
# LOAD DATASET
# ===========================================
excel_path = os.path.join(base_dir, "patients_data_with_alerts.xlsx")
df = pd.read_excel(excel_path)

# Rename columns for easier use
df = df.rename(columns={
    "Heart Rate": "HR",
    "SpO2": "SP"
})

# Extract features (matches backend!!)
X = df[["HR", "SP"]].values

# ===========================================
# 1. TRAIN ANOMALY DETECTOR (Isolation Forest)
# ===========================================
df["anomaly_flag"] = 0
df.loc[df["SP"] < 92, "anomaly_flag"] = 1
df.loc[df["HR"] < 50, "anomaly_flag"] = 1  #50 
df.loc[df["HR"] > 130, "anomaly_flag"] = 1

anomaly_model = IsolationForest(contamination=0.1, random_state=42)
anomaly_model.fit(X)

joblib.dump(anomaly_model, os.path.join(models_dir, "anomaly_iforest.joblib"))
print("[ML Train] anomaly_iforest.joblib saved successfully")

# ===========================================
# 2️⃣ ARRHYTHMIA MODEL
# ===========================================
df["arr"] = df["Heart Rate Alert"].apply(lambda v: 1 if v == "High" else 0)

arrhythmia_model = RandomForestClassifier()
arrhythmia_model.fit(X, df["arr"])

joblib.dump(arrhythmia_model, os.path.join(models_dir, "arrhythmia_model.joblib"))
print("[ML Train] arrhythmia_model.joblib saved successfully")

# ===========================================
# 3. BRADYCARDIA MODEL (HR < 60)
# ===========================================
df["brady_flag"] = df["HR"].apply(lambda v: 1 if v < 60 else 0)

# Check if dataset contains both classes
if df["brady_flag"].nunique() < 2:
    print("[ML Train] Note: No bradycardia cases found in dataset. Creating a fallback dummy model.")
    
    # Dummy model that always predicts 0
    class DummyBradyModel:
        def predict(self, X):
            return np.zeros(len(X), dtype=int)

    brady_model = DummyBradyModel()
else:
    brady_model = LogisticRegression()
    brady_model.fit(X, df["brady_flag"])

joblib.dump(brady_model, os.path.join(models_dir, "brady_model.joblib"))
print("[ML Train] brady_model.joblib saved successfully (with fallback if needed)")


# ===========================================
# 4. TACHYCARDIA MODEL (HR > 100)
# ===========================================
df["tachy_flag"] = df["HR"].apply(lambda v: 1 if v > 100 else 0)

# Check if we have both classes (0 and 1)
if df["tachy_flag"].nunique() < 2:
    print("[ML Train] Note: No tachycardia cases found in dataset. Creating a fallback dummy model.")
    
    # Dummy model to always predict 0
    class DummyTachyModel:
        def predict(self, X):
            return np.zeros(len(X), dtype=int)

    tachy_model = DummyTachyModel()
else:
    tachy_model = LogisticRegression()
    tachy_model.fit(X, df["tachy_flag"])

joblib.dump(tachy_model, os.path.join(models_dir, "tachy_model.joblib"))
print("[ML Train] tachy_model.joblib saved successfully (with fallback if needed)")

print("\n[ML Train] ALL MODELS TRAINED AND SAVED SUCCESSFULLY!")
