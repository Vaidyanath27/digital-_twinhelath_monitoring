# """
# Flask Backend - IoT Health Monitoring System
# - Subscribes to MQTT for sensor data
# - Runs ML predictions (4 models)
# - Writes results to OPC UA server
# - Saves to Firebase Cloud
# """

# from flask import Flask, jsonify
# from flask_cors import CORS
# import paho.mqtt.client as mqtt
# from opcua import Client as OPCUAClient
# import firebase_admin
# from firebase_admin import credentials, db
# import joblib
# import numpy as np
# import json
# import ssl
# from datetime import datetime
# from dotenv import load_dotenv
# import os
# import threading
# import traceback
# from opcua import ua

# # Load environment variables
# load_dotenv()

# # Initialize Flask
# app = Flask(__name__)
# CORS(app)

# # =========================
# # CONFIGURATION
# # =========================
# MQTT_BROKER = os.getenv('MQTT_BROKER')
# MQTT_PORT = int(os.getenv('MQTT_PORT', 8883))
# MQTT_USERNAME = os.getenv('MQTT_USERNAME')
# MQTT_PASSWORD = os.getenv('MQTT_PASSWORD')
# MQTT_TOPIC_HR = os.getenv('MQTT_TOPIC_HR')
# MQTT_TOPIC_SPO2 = os.getenv('MQTT_TOPIC_SPO2')

# OPCUA_SERVER_URL = os.getenv('OPCUA_SERVER_URL')
# OPCUA_USER = os.getenv('OPCUA_USER', 'yourservername')
# OPCUA_PASSWORD = os.getenv('OPCUA_PASSWORD', 'yourpassword')
# OPCUA_NAMESPACE = os.getenv('OPCUA_NAMESPACE', 'HealthMonitoring')

# # =========================
# # GLOBAL VARIABLES
# # =========================
# latest_hr = 70
# latest_spo2 = 98
# latest_sensor_timestamp = None  
# mqtt_client = None
# opcua_client = None
# mqtt_connected = False
# opcua_connected = False

# # =========================
# # LOAD ML MODELS
# # =========================
# print("🤖 Loading ML Models...")

# try:
#     anomaly_model = joblib.load('models/anomaly_iforest.joblib')
#     arrhythmia_model = joblib.load('models/arrhythmia_model.joblib')
#     brady_model = joblib.load('models/brady_model.joblib')
#     tachy_model = joblib.load('models/tachy_model.joblib')
#     print("✅ All models loaded successfully!")
# except Exception as e:
#     print(f"⚠️  Models not found: {e}")
#     print("📝 Using dummy predictions for now. Add your models to 'models/' folder")
#     anomaly_model = None
#     arrhythmia_model = None
#     brady_model = None
#     tachy_model = None

# # =========================
# # FIREBASE INITIALIZATION
# # =========================
# print("🔥 Initializing Firebase...")
# try:
#     cred_path = os.getenv('FIREBASE_CREDENTIALS_PATH')
#     if cred_path:
#         cred = credentials.Certificate(cred_path)
#         # initialize_app will raise if already initialized in the same process
#         if not firebase_admin._apps:
#             firebase_admin.initialize_app(cred, {
#                 'databaseURL': os.getenv('FIREBASE_DATABASE_URL',
#                                          'https://iot-project-27-default-rtdb.firebaseio.com')
#             })
#         firebase_ref = db.reference('realtime_data')
#         logs_ref = db.reference('logs')
#         print("✅ Firebase connected!")
#     else:
#         raise RuntimeError("FIREBASE_CREDENTIALS_PATH not set")
# except Exception as e:
#     print(f"⚠️  Firebase initialization failed: {e}")
#     firebase_ref = None
#     logs_ref = None

# # =========================
# # ML PREDICTION FUNCTION
# # =========================
# def predict_health_status(heart_rate, spo2):
#     """
#     Run all ML models and generate predictions
#     Input: heart_rate (int|str), spo2 (int|str)
#     Output: dict with predictions and recommendation
#     """

#     # Defensive: coerce to ints (if possible)
#     try:
#         hr = int(float(heart_rate))
#     except Exception:
#         print(f"⚠️ predict_health_status: invalid heart_rate input: {heart_rate!r}. Using 0.")
#         hr = 0

#     try:
#         sp = int(float(spo2))
#     except Exception:
#         print(f"⚠️ predict_health_status: invalid spo2 input: {spo2!r}. Using 0.")
#         sp = 0

#     features = np.array([[hr, sp]])

#     # Initialize predictions (defaults)
#     predictions = {
#         'anomaly': False,
#         'arrhythmia': 0,
#         'bradycardia': 0,
#         'tachycardia': 0
#     }

#     # Run predictions if models are loaded; print exceptions if any
#     if anomaly_model:
#         try:
#             # some anomaly models require different input; be careful
#             anomaly_pred = anomaly_model.predict(features)[0]
#             predictions['anomaly'] = (anomaly_pred == -1 or bool(anomaly_pred))
#         except Exception as e:
#             print("⚠️ anomaly_model.predict failed:", e)
#             traceback.print_exc()

#     if arrhythmia_model:
#         try:
#             predictions['arrhythmia'] = int(arrhythmia_model.predict(features)[0])
#         except Exception as e:
#             print("⚠️ arrhythmia_model.predict failed:", e)
#             traceback.print_exc()

#     if brady_model:
#         try:
#             predictions['bradycardia'] = int(brady_model.predict(features)[0])
#         except Exception as e:
#             print("⚠️ brady_model.predict failed:", e)
#             traceback.print_exc()

#     if tachy_model:
#         try:
#             predictions['tachycardia'] = int(tachy_model.predict(features)[0])
#         except Exception as e:
#             print("⚠️ tachy_model.predict failed:", e)
#             traceback.print_exc()

#     # If none of the models are available or all failed, use rule-based fallback
#     if not any([anomaly_model, arrhythmia_model, brady_model, tachy_model]):
#         predictions = {
#             'anomaly': (hr < 40 or hr > 140 or sp < 90),
#             'arrhythmia': 1 if (hr < 45 or hr > 130) else 0,
#             'bradycardia': 1 if hr < 60 else 0,
#             'tachycardia': 1 if hr > 100 else 0
#         }

#     # If models existed but predictions are all zeros (possible model error), optionally fallback:
#     # if all values are falsy here you may still want to run rule-based fallback — optional:
#     if not any([predictions['anomaly'], predictions['arrhythmia'], predictions['bradycardia'], predictions['tachycardia']]) and any([anomaly_model, arrhythmia_model, brady_model, tachy_model]):
#         # no predicted events from models — but we might still want rule based check to avoid silent misses
#         try:
#             rule_preds = {
#                 'anomaly': (hr < 40 or hr > 140 or sp < 90),
#                 'arrhythmia': 1 if (hr < 45 or hr > 130) else 0,
#                 'bradycardia': 1 if hr < 60 else 0,
#                 'tachycardia': 1 if hr > 100 else 0
#             }
#             # If rule says something is flagged, accept it as a fallback
#             if any(rule_preds.values()):
#                 print("⚠️ Models returned no flags — using rule-based fallback:", rule_preds)
#                 predictions = rule_preds
#         except Exception:
#             pass

#     status, recommendation = generate_recommendation(predictions, hr, sp)
#     return { **predictions, 'status': status, 'recommendation': recommendation }

# # =========================
# # RECOMMENDATION GENERATOR
# # =========================
# def generate_recommendation(predictions, heart_rate, spo2):
#     """Generate detailed health recommendations based on predictions"""

#     if predictions['anomaly']:
#         return "Anomaly Detected", (
#             "⚠️ ANOMALY DETECTED: Unusual health pattern identified. "
#             f"Your current readings (HR: {heart_rate} BPM, SpO2: {spo2}%) fall outside normal ranges. "
#             "This could indicate multiple underlying issues. "
#             "IMMEDIATE ACTION: Monitor closely for the next 15-30 minutes. "
#             "If symptoms like dizziness, chest pain, or shortness of breath occur, seek emergency medical attention. "
#             "Contact your healthcare provider as soon as possible for evaluation."
#         )

#     if predictions['arrhythmia'] == 1:
#         return "Arrhythmia Detected", (
#             "⚠️ IRREGULAR HEART RHYTHM: Your heart is beating in an irregular pattern. "
#             "Arrhythmia means your heart may be beating too fast, too slow, or with an irregular rhythm. "
#             f"Current heart rate: {heart_rate} BPM. "
#             "WHAT TO DO: Sit or lie down immediately. Take slow, deep breaths. "
#             "Avoid caffeine, alcohol, and strenuous activity. "
#             "SEEK MEDICAL ATTENTION if you experience chest pain, extreme shortness of breath, "
#             "dizziness, or fainting. This condition requires professional medical evaluation. "
#             "Keep a record of when these episodes occur and their duration."
#         )

#     if predictions['bradycardia'] == 1:
#         return "Bradycardia Detected", (
#             f"⚠️ LOW HEART RATE: Your heart rate of {heart_rate} BPM is below the normal resting range (60-100 BPM). "
#             "Bradycardia means your heart is beating slower than normal. While this can be normal for athletes, "
#             "it may indicate an underlying condition if accompanied by symptoms. "
#             "SYMPTOMS TO WATCH: Fatigue, dizziness, weakness, confusion, or fainting. "
#             "IMMEDIATE STEPS: Sit or lie down, stay warm, and avoid sudden movements. "
#             "WHEN TO SEEK HELP: Contact your doctor if this persists or you feel unwell. "
#             "Call emergency services if you experience severe symptoms like fainting, chest pain, or extreme fatigue. "
#             "Possible causes include heart problems, medications, or electrolyte imbalances."
#         )

#     if predictions['tachycardia'] == 1:
#         return "Tachycardia Detected", (
#             f"⚠️ ELEVATED HEART RATE: Your heart rate of {heart_rate} BPM exceeds the normal resting range (60-100 BPM). "
#             "Tachycardia means your heart is beating faster than normal, which can reduce blood flow efficiency. "
#             "IMMEDIATE ACTIONS: Sit down and relax. Practice deep breathing exercises - inhale for 4 counts, hold for 4, exhale for 4. "
#             "Apply cold water to your face or drink cold water slowly. "
#             "AVOID: Caffeine, energy drinks, alcohol, smoking, and strenuous activity. "
#             "CAUSES: Can be triggered by stress, anxiety, dehydration, fever, medications, or underlying heart conditions. "
#             "SEEK MEDICAL ATTENTION if your heart rate stays above 120 BPM at rest, or if you experience "
#             "chest pain, severe shortness of breath, or dizziness. "
#             "If this is recurring, schedule a check-up with your cardiologist."
#         )

#     # Normal condition
#     if spo2 < 95:
#         return "Low Oxygen Levels", (
#             f"⚠️ OXYGEN SATURATION LOW: Your SpO2 level of {spo2}% is below the healthy range (95-100%). "
#             "This means your blood isn't carrying enough oxygen to your organs. "
#             "IMMEDIATE STEPS: Sit upright to maximize lung capacity. Take slow, deep breaths. "
#             "Move to fresh air if possible. Remove any tight clothing around chest/neck. "
#             "WHEN TO WORRY: SpO2 below 90% requires immediate medical attention. "
#             "Seek emergency help if you have severe shortness of breath, bluish lips or fingernails, "
#             "chest pain, or confusion. Causes can include lung problems, heart issues, or high altitude. "
#             "If you have chronic conditions like COPD or asthma, follow your action plan and contact your doctor."
#         )

#     return "Normal", (
#         f"✅ HEALTHY VITALS: Your health parameters are within normal ranges. "
#         f"Heart Rate: {heart_rate} BPM (Normal: 60-100), SpO2: {spo2}% (Normal: 95-100%). "
#         "MAINTAIN GOOD HEALTH: Continue regular exercise (at least 150 minutes of moderate activity per week), "
#         "eat a balanced diet rich in fruits, vegetables, and whole grains, "
#         "stay hydrated (8 glasses of water daily), get 7-9 hours of quality sleep, "
#         "manage stress through relaxation techniques, and avoid smoking and excessive alcohol. "
#         "Regular check-ups with your healthcare provider are recommended every 6-12 months. "
#         "Monitor your vitals regularly and report any significant changes to your doctor."
#     )

# # =========================
# # OPC UA FUNCTIONS
# # =========================
# def connect_opcua():
#     """Create and connect the global OPC UA client"""
#     global opcua_client, opcua_connected
#     if not OPCUA_SERVER_URL:
#         print("⚠️  OPCUA_SERVER_URL not set")
#         opcua_connected = False
#         return False

#     try:
#         opcua_client = OPCUAClient(OPCUA_SERVER_URL)
#         # set user/password if provided
#         if OPCUA_USER:
#             try:
#                 opcua_client.set_user("dtcaproject")
#                 opcua_client.set_password("dtca")
#             except Exception:
#                 print(f"⚠️ Failed to set OPC UA authentication: {e}")

#         opcua_client.connect()
#         opcua_connected = True
#         print(f"✅ Connected to OPC UA Server: {OPCUA_SERVER_URL}")
#         return True
#     except Exception as e:
#         opcua_client = None
#         opcua_connected = False
#         print(f"❌ OPC UA connection failed: {e}")
#         return False
    
# from opcua import ua
# import traceback

# def write_to_opcua(heart_rate, spo2, predictions):
#     """
#     Typed write + immediate readback diagnostics for OPC UA nodes.
#     Assumes opcua_client is already connected and authenticated.
#     """
#     global opcua_client
#     if not opcua_client:
#         print("⚠️ No OPC UA client available for writing.")
#         return

#     try:
#         # get nodes either via browse path or fallback to nodeids (use what's working)
#         try:
#             objects = opcua_client.get_objects_node()
#             health_monitoring = objects.get_child([f"3:{OPCUA_NAMESPACE}"])
#             hr_node = health_monitoring.get_child(["3:HeartRate"])
#             spo2_node = health_monitoring.get_child(["3:SpO2"])
#             timestamp_node = health_monitoring.get_child(["3:Timestamp"])
#             predictions_folder = health_monitoring.get_child(["3:Predictions"])
#             anomaly_node = predictions_folder.get_child(["3:Anomaly"])
#             arrhythmia_node = predictions_folder.get_child(["3:Arrhythmia"])
#             brady_node = predictions_folder.get_child(["3:Bradycardia"])
#             tachy_node = predictions_folder.get_child(["3:Tachycardia"])
#             status_node = health_monitoring.get_child(["3:Status"])
#             rec_node = health_monitoring.get_child(["3:Recommendation"])
#         except Exception as e:
#             # fallback node ids you showed in UA Expert
#             print("ℹ️ Browse path failed, using direct node ids as fallback.")
#             hr_node = opcua_client.get_node("ns=3;i=1020")
#             spo2_node = opcua_client.get_node("ns=3;i=1021")
#             timestamp_node = opcua_client.get_node("ns=3;i=1022")
#             arrhythmia_node = opcua_client.get_node("ns=3;i=1023")
#             anomaly_node = opcua_client.get_node("ns=3;i=1024")
#             brady_node = opcua_client.get_node("ns=3;i=1025")
#             tachy_node = opcua_client.get_node("ns=3;i=1026")
#             status_node = opcua_client.get_node("ns=3;s=1027")
#             rec_node = opcua_client.get_node("ns=3;s=1028")

#         # Build typed Variants (match your UA Expert types)
#         hr_variant = ua.Variant(int(heart_rate), ua.VariantType.Int32)
#         spo2_variant = ua.Variant(int(spo2), ua.VariantType.Int32)

#         anomaly_variant = ua.Variant(bool(predictions.get('anomaly', False)), ua.VariantType.Boolean)
#         arrhythmia_variant = ua.Variant(bool(predictions.get('arrhythmia', 0)), ua.VariantType.Boolean)
#         brady_variant = ua.Variant(bool(predictions.get('bradycardia', 0)), ua.VariantType.Boolean)
#         tachy_variant = ua.Variant(bool(predictions.get('tachycardia', 0)), ua.VariantType.Boolean)

#         status_variant = ua.Variant(str(predictions.get('status', '')), ua.VariantType.String)
#         rec_text = str(predictions.get('recommendation', ''))[:2000]
#         rec_variant = ua.Variant(rec_text, ua.VariantType.String)

#         # Timestamp node on your server is String per UA Expert screenshots
#         timestamp_str = datetime.now().isoformat()
#         timestamp_variant = ua.Variant(timestamp_str, ua.VariantType.String)

#         # Now write DataValues
#         hr_node.set_value(ua.DataValue(hr_variant))
#         spo2_node.set_value(ua.DataValue(spo2_variant))
#         anomaly_node.set_value(ua.DataValue(anomaly_variant))
#         arrhythmia_node.set_value(ua.DataValue(arrhythmia_variant))
#         brady_node.set_value(ua.DataValue(brady_variant))
#         tachy_node.set_value(ua.DataValue(tachy_variant))
#         status_node.set_value(ua.DataValue(status_variant))
#         rec_node.set_value(ua.DataValue(rec_variant))
#         timestamp_node.set_value(ua.DataValue(timestamp_variant))

#         print("✅ Typed write calls completed — now reading back values for diagnostics...")

#         # Readback diagnostics helper
#         def readback(node, label):
#             dv = node.get_data_value()  # returns ua.DataValue
#             val = dv.Value.Value if dv and dv.Value else None
#             sc = dv.StatusCode.Name if dv and dv.StatusCode else None
#             s_ts = dv.ServerTimestamp if dv else None
#             src_ts = dv.SourceTimestamp if dv else None
#             print(f"[READBACK] {label} -> Value: {val!r} | StatusCode: {sc} | SourceTS: {src_ts} | ServerTS: {s_ts}")

#         readback(hr_node, "HeartRate")
#         readback(spo2_node, "SpO2")
#         readback(anomaly_node, "Anomaly")
#         readback(arrhythmia_node, "Arrhythmia")
#         readback(brady_node, "Bradycardia")
#         readback(tachy_node, "Tachycardia")
#         readback(status_node, "Status")
#         readback(rec_node, "Recommendation")
#         readback(timestamp_node, "Timestamp")

#     except Exception as e:
#         # print(f"⚠️ OPC UA typed write/readback failed: {e}")
#         traceback.print_exc()

# # Alternative: Simple node finder helper function
# def find_and_print_node_ids():
#     """
#     Helper function to find all your node IDs
#     Run this once to get all the node IDs, then update write_to_opcua()
#     """
#     global opcua_client
#     if not opcua_client:
#         print("OPC UA client not connected")
#         return

#     try:
#         objects = opcua_client.get_objects_node()

#         # Browse HealthMonitoring folder
#         print("\n🔍 Finding all node IDs in HealthMonitoring:")
#         print("=" * 60)

#         health_monitoring = objects.get_child([f"3:{OPCUA_NAMESPACE}"])
#         print(f"HealthMonitoring: {health_monitoring.nodeid}")

#         # Get all children
#         children = health_monitoring.get_children()
#         for child in children:
#             browse_name = child.get_browse_name()
#             node_id = child.nodeid
#             print(f"  {browse_name.Name}: {node_id}")

#             # If it's the Predictions folder, browse its children too
#             if browse_name.Name == "Predictions":
#                 pred_children = child.get_children()
#                 for pred_child in pred_children:
#                     pred_browse_name = pred_child.get_browse_name()
#                     pred_node_id = pred_child.nodeid
#                     print(f"    {pred_browse_name.Name}: {pred_node_id}")

#         print("=" * 60)
#         print("Copy these node IDs and update write_to_opcua() function!")

#     except Exception as e:
#         print(f"Error browsing nodes: {e}")

# # =========================
# # FIREBASE FUNCTIONS
# # =========================
# def write_to_firebase(heart_rate, spo2, predictions):
#     """Write data to Firebase Realtime Database"""
#     if not firebase_ref:
#         return

#     try:
#         timestamp = datetime.now().isoformat()

#         data = {
#             'HeartRate': heart_rate,
#             'SpO2': spo2,
#             'anomaly': predictions['anomaly'],
#             'arrhythmia': predictions['arrhythmia'],
#             'bradycardia': predictions['bradycardia'],
#             'tachycardia': predictions['tachycardia'],
#             'prediction': predictions['status'],
#             'recommendation': predictions['recommendation'],
#             'timestamp': timestamp
#         }

#         # Update realtime data
#         firebase_ref.set(data)

#         # Add to logs
#         if logs_ref:
#             logs_ref.push(data)

#         print("✅ Data written to Firebase")

#     except Exception as e:
#         print(f"⚠️  Firebase write failed: {e}")

# # =========================
# # MQTT CALLBACKS
# # =========================
# def on_connect(client, userdata, flags, rc):
#     """Callback when MQTT client connects"""
#     global mqtt_connected
#     if rc == 0:
#         print("✅ Connected to MQTT Broker")
#         try:
#             client.subscribe([(MQTT_TOPIC_HR, 1), (MQTT_TOPIC_SPO2, 1)])
#             print(f"📡 Subscribed to: {MQTT_TOPIC_HR}, {MQTT_TOPIC_SPO2}")
#         except Exception as e:
#             print(f"❌ Subscription failed: {e}")
#         mqtt_connected = True
#     else:
#         print(f"❌ MQTT Connection failed with code {rc}")
#         mqtt_connected = False

# def on_message(client, userdata, msg):
#     """Callback when MQTT message is received"""
#     global latest_hr, latest_spo2

#     try:
#         payload = json.loads(msg.payload.decode())

#         # Accept payloads with {"value": 72} or numeric values directly
#         if msg.topic == MQTT_TOPIC_HR:
#             raw = payload.get('value', payload.get('HeartRate', payload.get('hr', latest_hr)))
#             try:
#                 latest_hr = int(float(raw))
#             except Exception:
#                 print(f"⚠️ Could not parse HR value: {raw!r} — keeping previous: {latest_hr}")
#             print(f"💓 Received HR: {latest_hr} BPM")

#         elif msg.topic == MQTT_TOPIC_SPO2:
#             raw = payload.get('value', payload.get('SpO2', payload.get('spo2', latest_spo2)))
#             try:
#                 latest_spo2 = int(float(raw))
#             except Exception:
#                 print(f"⚠️ Could not parse SpO2 value: {raw!r} — keeping previous: {latest_spo2}")
#             print(f"🫁 Received SpO2: {latest_spo2}%")

#         # Process data when values are updated
#         process_health_data()

#     except Exception as e:
#         print(f"⚠️  Error processing MQTT message: {e}")
#         traceback.print_exc()

# def process_health_data():
#     """Process health data and make predictions"""
#     global latest_hr, latest_spo2

#     print(f"\n🔬 Processing: HR={latest_hr}, SpO2={latest_spo2}")

#     # Run ML predictions
#     predictions = predict_health_status(latest_hr, latest_spo2)

#     print(f"📊 Predictions:")
#     print(f"   - Anomaly: {predictions['anomaly']}")
#     print(f"   - Arrhythmia: {predictions['arrhythmia']}")
#     print(f"   - Bradycardia: {predictions['bradycardia']}")
#     print(f"   - Tachycardia: {predictions['tachycardia']}")
#     print(f"   - Status: {predictions['status']}")

#     # Write to OPC UA
#     write_to_opcua(latest_hr, latest_spo2, predictions)

#     # Write to Firebase
#     write_to_firebase(latest_hr, latest_spo2, predictions)

#     print("-" * 60)

# # =========================
# # MQTT INITIALIZATION
# # =========================
# def init_mqtt():
#     """Initialize MQTT client"""
#     global mqtt_client, mqtt_connected

#     print("🚀 Initializing MQTT Client...")
#     mqtt_client = mqtt.Client(client_id="health_ml_backend")
#     if MQTT_USERNAME or MQTT_PASSWORD:
#         mqtt_client.username_pw_set(MQTT_USERNAME, MQTT_PASSWORD)

#     # Enable TLS for HiveMQ Cloud (if using TLS)
#     try:
#         mqtt_client.tls_set(cert_reqs=ssl.CERT_REQUIRED, tls_version=ssl.PROTOCOL_TLS)
#     except Exception:
#         # If broker doesn't support TLS or certs are not present, ignore and proceed (or configure properly)
#         pass

#     mqtt_client.on_connect = on_connect
#     mqtt_client.on_message = on_message

#     try:
#         mqtt_client.connect(MQTT_BROKER, MQTT_PORT, 60)
#         mqtt_client.loop_start()
#         # mqtt_connected will be set in on_connect callback
#         return True
#     except Exception as e:
#         print(f"❌ MQTT connection failed: {e}")
#         mqtt_connected = False
#         return False

# # =========================
# # FLASK ROUTES
# # =========================
# @app.route('/')
# def home():
#     try:
#         mqtt_status = mqtt_connected
#     except Exception:
#         mqtt_status = False

#     try:
#         opcua_status = opcua_connected
#     except Exception:
#         opcua_status = False

#     return jsonify({
#         "status": "running",
#         "service": "IoT Health Monitoring Backend",
#         "mqtt_connected": mqtt_status,
#         "opcua_connected": opcua_status,
#         "firebase_connected": firebase_ref is not None
#     })

# @app.route('/health')
# def health():
#     return jsonify({
#         "HeartRate": latest_hr,
#         "SpO2": latest_spo2
#     })

# @app.route('/status')
# def status():
#     predictions = predict_health_status(latest_hr, latest_spo2)
#     return jsonify({
#         "HeartRate": latest_hr,
#         "SpO2": latest_spo2,
#         **predictions
#     })

# # =========================
# # MAIN FUNCTION
# # =========================
# def main():
#     print("\n" + "="*60)
#     print("🏥 IoT HEALTH MONITORING SYSTEM - BACKEND")
#     print("="*60 + "\n")

#     # Initialize connections
#     mqtt_ok = init_mqtt()
#     opcua_ok = connect_opcua()

#     if not mqtt_ok:
#         print("⚠️  Warning: MQTT init failed. Check your HiveMQ credentials and broker URL.")

#     if not opcua_ok:
#         print("⚠️  Warning: OPC UA not connected. Check your Prosys server or OPCUA_SERVER_URL.")

#     # Start Flask app
#     print("\n🌐 Starting Flask Backend on http://localhost:5000")
#     app.run(host='0.0.0.0', port=5000, debug=False)

# if __name__ == "__main__":
#     main()


# updated code

# """
# Flask Backend - IoT Health Monitoring System
# - Subscribes to MQTT for sensor data
# - Runs ML predictions (4 models)
# - Writes results to OPC UA server
# - Saves to Firebase Cloud
# """

# from flask import Flask, jsonify
# from flask_cors import CORS
# import paho.mqtt.client as mqtt
# from opcua import Client as OPCUAClient
# import firebase_admin
# from firebase_admin import credentials, db
# import joblib
# import numpy as np
# import json
# import ssl
# from datetime import datetime
# from dotenv import load_dotenv
# import os
# import traceback
# from opcua import ua

# # =========================
# # Dummy model required
# # =========================
# class DummyBradyModel:
#     def predict(self, X):
#         return [0] * len(X)

# # Load environment variables
# load_dotenv()

# # Initialize Flask
# app = Flask(__name__)
# CORS(app)

# # =========================
# # CONFIGURATION
# # =========================
# MQTT_BROKER = os.getenv('MQTT_BROKER')
# MQTT_PORT = int(os.getenv('MQTT_PORT', 8883))
# MQTT_USERNAME = os.getenv('MQTT_USERNAME')
# MQTT_PASSWORD = os.getenv('MQTT_PASSWORD')
# MQTT_TOPIC_HR = os.getenv('MQTT_TOPIC_HR')
# MQTT_TOPIC_SPO2 = os.getenv('MQTT_TOPIC_SPO2')

# OPCUA_SERVER_URL = os.getenv('OPCUA_SERVER_URL')
# OPCUA_NAMESPACE = os.getenv('OPCUA_NAMESPACE', "HealthMonitoring")

# # =========================
# # GLOBAL VARIABLES
# # =========================
# latest_hr = 70
# latest_spo2 = 98
# mqtt_client = None
# opcua_client = None
# mqtt_connected = False
# opcua_connected = False

# # =========================
# # LOAD ML MODELS
# # =========================
# print("🤖 Loading ML Models...")

# try:
#     anomaly_model = joblib.load('models/anomaly_iforest.joblib')
#     arrhythmia_model = joblib.load('models/arrhythmia_model.joblib')
#     brady_model = joblib.load('models/brady_model.joblib')
#     tachy_model = joblib.load('models/tachy_model.joblib')
#     print("✅ All models loaded successfully!")
# except Exception as e:
#     print(f"⚠️ Models not found: {e}")
#     print("📝 Using dummy predictions for now.")
#     anomaly_model = None
#     arrhythmia_model = None
#     brady_model = None
#     tachy_model = None

# # =========================
# # FIREBASE INITIALIZATION
# # =========================
# print("🔥 Initializing Firebase...")

# try:
#     cred_path = os.getenv('FIREBASE_CREDENTIALS_PATH')
#     cred = credentials.Certificate(cred_path)

#     firebase_admin.initialize_app(cred, {
#         'databaseURL': os.getenv('FIREBASE_DATABASE_URL')
#     })

#     firebase_ref = db.reference('realtime_data')
#     logs_ref = db.reference('logs')

#     print("✅ Firebase connected!")

# except Exception as e:
#     print("⚠️ Firebase initialization failed:", e)
#     firebase_ref = None
#     logs_ref = None


# # =========================
# # ML PREDICTION FUNCTION
# # =========================
# def predict_health_status(heart_rate, spo2):
#     # Convert input safely
#     try:
#         hr = int(float(heart_rate))
#     except:
#         hr = 0

#     try:
#         sp = int(float(spo2))
#     except:
#         sp = 0

#     features = np.array([[hr, sp]])

#     predictions = {
#         'anomaly': False,
#         'arrhythmia': 0,
#         'bradycardia': 0,
#         'tachycardia': 0
#     }

#     # ---------- ML PREDICTIONS ----------
#     if anomaly_model:
#         try:
#             pred = anomaly_model.predict(features)[0]
#             predictions['anomaly'] = True if pred == -1 else False
#         except:
#             pass

#     if arrhythmia_model:
#         try:
#             predictions['arrhythmia'] = int(arrhythmia_model.predict(features)[0])
#         except:
#             pass

#     if brady_model:
#         try:
#             predictions['bradycardia'] = int(brady_model.predict(features)[0])
#         except:
#             pass

#     if tachy_model:
#         try:
#             predictions['tachycardia'] = int(tachy_model.predict(features)[0])
#         except:
#             pass

#     # =====================================================
#     # 🚨 RULE-BASED FALLBACK LOGIC (IMPORTANT)
#     # =====================================================

#     # Heart rate rules
#     if hr < 60:
#         predictions['bradycardia'] = 1

#     if hr > 100:
#         predictions['tachycardia'] = 1

#     # Oxygen rules
#     if sp < 90:
#         predictions['anomaly'] = True

#     # =====================================================

#     status, recommendation = generate_recommendation(predictions, hr, sp)
#     return {**predictions, 'status': status, 'recommendation': recommendation}


# # =========================
# # RECOMMENDATION LOGIC
# # =========================
# def generate_recommendation(predictions, heart_rate, spo2):
#     if predictions['anomaly']:
#         return "Anomaly Detected", "⚠️ Anomaly detected in vital signs."

#     if predictions['arrhythmia']:
#         return "Arrhythmia Detected", "⚠️ Irregular heart rhythm detected."

#     if predictions['bradycardia']:
#         return "Bradycardia Detected", "⚠️ Heart rate is too low."

#     if predictions['tachycardia']:
#         return "Tachycardia Detected", "⚠️ Heart rate is too high."

#     if spo2 < 95:
#         return "Low Oxygen Level", "⚠️ Oxygen saturation is below healthy level."

#     return "Normal", "✅ Vitals are normal."


# # =========================
# # OPC UA CONNECTION
# # =========================
# def connect_opcua():
#     global opcua_client, opcua_connected
#     if not OPCUA_SERVER_URL:
#         print("⚠️ OPC UA URL not set")
#         return False

#     try:
#         opcua_client = OPCUAClient(OPCUA_SERVER_URL)
#         opcua_client.connect()
#         opcua_connected = True
#         print("✅ Connected to OPC UA server")
#     except Exception as e:
#         print("❌ OPC UA connection failed:", e)
#         opcua_connected = False

#     return opcua_connected


# # =========================
# # FIREBASE WRITE (FIXED FOR NUMPY)
# # =========================
# def write_to_firebase(heart_rate, spo2, predictions):
#     if not firebase_ref:
#         print("⚠️ Firebase not initialized")
#         return

#     try:
#         data = {
#             "HeartRate": int(heart_rate),
#             "SpO2": int(spo2),

#             "anomaly": bool(predictions["anomaly"]),
#             "arrhythmia": int(predictions["arrhythmia"]),
#             "bradycardia": int(predictions["bradycardia"]),
#             "tachycardia": int(predictions["tachycardia"]),

#             "prediction": str(predictions["status"]),
#             "recommendation": str(predictions["recommendation"]),

#             "timestamp": datetime.now().isoformat()
#         }

#         firebase_ref.set(data)
#         logs_ref.push(data)

#         print("✅ Data written to Firebase")

#     except Exception as e:
#         print("⚠️ Firebase write failed:", e)


# # =========================
# # MQTT CALLBACKS
# # =========================
# def on_connect(client, userdata, flags, rc):
#     global mqtt_connected
#     if rc == 0:
#         mqtt_connected = True
#         print("✅ Connected to MQTT Broker")
#         client.subscribe([(MQTT_TOPIC_HR, 1), (MQTT_TOPIC_SPO2, 1)])
#         print(f"📡 Subscribed to: {MQTT_TOPIC_HR}, {MQTT_TOPIC_SPO2}")
#     else:
#         print(f"❌ MQTT Connection Failed (rc={rc})")


# def on_message(client, userdata, msg):
#     global latest_hr, latest_spo2

#     try:
#         payload = json.loads(msg.payload.decode())
#         print(f"📩 MQTT message → {msg.topic}: {payload}")

#         if msg.topic == MQTT_TOPIC_HR:
#             latest_hr = int(payload.get("value", latest_hr))

#         elif msg.topic == MQTT_TOPIC_SPO2:
#             latest_spo2 = int(payload.get("value", latest_spo2))

#         process_health_data()

#     except Exception as e:
#         traceback.print_exc()


# # =========================
# # PROCESS HEALTH DATA
# # =========================
# def process_health_data():
#     print(f"\n🔬 Processing HR={latest_hr}, SpO2={latest_spo2}")

#     predictions = predict_health_status(latest_hr, latest_spo2)
#     print("📊 Predictions:", predictions)

#     write_to_firebase(latest_hr, latest_spo2, predictions)


# # =========================
# # MQTT INIT
# # =========================
# def init_mqtt():
#     client = mqtt.Client(client_id="health_ml_backend")
#     client.username_pw_set(MQTT_USERNAME, MQTT_PASSWORD)

#     try:
#         client.tls_set(cert_reqs=ssl.CERT_REQUIRED, tls_version=ssl.PROTOCOL_TLS)
#     except:
#         pass

#     client.on_connect = on_connect
#     client.on_message = on_message
#     client.connect(MQTT_BROKER, MQTT_PORT, 60)
#     client.loop_start()

#     return client


# # =========================
# # FLASK ROUTES
# # =========================
# @app.route('/')
# def home():
#     return jsonify({
#         "status": "running",
#         "mqtt_connected": mqtt_connected,
#         "opcua_connected": opcua_connected,
#         "firebase_connected": firebase_ref is not None
#     })


# @app.route('/status')
# def status():
#     predictions = predict_health_status(latest_hr, latest_spo2)
#     return jsonify({
#         "HeartRate": int(latest_hr),
#         "SpO2": int(latest_spo2),
#         "prediction": str(predictions["status"]),
#         "recommendation": str(predictions["recommendation"]),
#         "anomaly": bool(predictions["anomaly"]),
#         "arrhythmia": int(predictions["arrhythmia"]),
#         "bradycardia": int(predictions["bradycardia"]),
#         "tachycardia": int(predictions["tachycardia"])
#     })


# # =========================
# # MAIN
# # =========================
# def main():
#     print("\n==============================================")
#     print("🏥 IoT HEALTH MONITORING SYSTEM - BACKEND STARTED")
#     print("==============================================\n")

#     global mqtt_client
#     mqtt_client = init_mqtt()
#     connect_opcua()

#     print("🌐 Flask running at http://localhost:5000")
#     app.run(host='0.0.0.0', port=5000, debug=False)


# if __name__ == "__main__":
#     main()


"""
Flask Backend - IoT Health Monitoring System
- Subscribes to MQTT for sensor data
- Runs ML predictions (4 models)
- Writes results to OPC UA server
- Saves to Firebase Cloud
"""

from flask import Flask, jsonify
from flask_cors import CORS
import paho.mqtt.client as mqtt
import paho.mqtt.publish as publish
from opcua import Client as OPCUAClient
import firebase_admin
from firebase_admin import credentials, db
import joblib
import numpy as np
import json
import ssl
from datetime import datetime
from dotenv import load_dotenv
import os
import traceback
from opcua import ua

# Create Flask app
app = Flask(__name__)

# Enable CORS (VERY IMPORTANT)
CORS(app)
from flask import request, jsonify
import requests

# =====================================================================
# 🛠️ ANTIGRAVITY ADDED: IMPORT AND INITIALIZE DATASET & MANUAL INPUT SERVICES
# =====================================================================
from services.dataset_service import DatasetService
from services.manual_input_service import ManualInputService
from services.data_provider_service import DataProviderService
from services.simulation_service import SimulationService
from services.telegram_alert_service import TelegramAlertService
from services.predictive_engine import predictive_engine
from services.vitals_analysis_service import vitals_analysis_service

dataset_service = DatasetService()
manual_input_service = ManualInputService()
data_provider = DataProviderService(dataset_service, manual_input_service)
simulation_service = SimulationService()
telegram_service = TelegramAlertService()
# =====================================================================
# Load environment variables
# Move load_dotenv() to the very top of your file, right after imports
load_dotenv()

# Initialize the Key AFTER loading dotenv
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

@app.route("/chatbot", methods=["POST"])
def chatbot():
    try:
        data = request.json
        user_message = data.get("message")
        
        if not user_message:
            return jsonify({"reply": "Please provide a message."}), 400

        # FIXED URL: Removed '-latest' and ensured v1 stability
       # Updated for 2026 stable endpoints
        # 
        url = f"https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key={GEMINI_API_KEY}"

        payload = {
            "contents": [
                {
                    "parts": [
                        {
                            "text": f"System: You are HealthBot, an AI health assistant. Rules: Reply in 2 to 3 lines only. Give general health advice. Do not diagnose diseases. User: {user_message}"
                        }
                    ]
                }
            ]
        }

        response = requests.post(url, json=payload)
        
        # Log for debugging
        print("GEMINI STATUS:", response.status_code)

        if response.status_code != 200:
            return jsonify({"reply": f"API Error ({response.status_code}). Check your API key and URL."})

        result = response.json()
        
        # Safe extraction
        try:
            reply = result["candidates"][0]["content"]["parts"][0]["text"]
            return jsonify({"reply": reply})
        except (KeyError, IndexError):
            return jsonify({"reply": "I'm sorry, I couldn't process that health query."})

    except Exception as e:
        print("CHATBOT ERROR:", traceback.format_exc())
        return jsonify({"reply": "Backend processing error."})




# =========================
# Dummy model
# =========================
class DummyBradyModel:
    def predict(self, X):
        return [0] * len(X)


# =========================
# CONFIG
# =========================
MQTT_BROKER = os.getenv('MQTT_BROKER')
MQTT_PORT = int(os.getenv('MQTT_PORT', 8883))
MQTT_USERNAME = os.getenv('MQTT_USERNAME')
MQTT_PASSWORD = os.getenv('MQTT_PASSWORD')
MQTT_TOPIC_HR = os.getenv('MQTT_TOPIC_HR')
MQTT_TOPIC_SPO2 = os.getenv('MQTT_TOPIC_SPO2')

OPCUA_SERVER_URL = os.getenv('OPCUA_SERVER_URL')

# =========================
# GLOBAL VARIABLES
# =========================
latest_hr = 70
latest_spo2 = 98
mqtt_connected = False
opcua_connected = False
current_user_id = None
last_log_time = 0   # ⏱️ prevents duplicate logs



# =========================
# LOAD MODELS
# =========================
print("Loading ML Models...")

try:
    anomaly_model = joblib.load('models/anomaly_iforest.joblib')
    arrhythmia_model = joblib.load('models/arrhythmia_model.joblib')
    brady_model = joblib.load('models/brady_model.joblib')
    tachy_model = joblib.load('models/tachy_model.joblib')
    print("All models loaded")
except:
    anomaly_model = arrhythmia_model = brady_model = tachy_model = None
    print("Using dummy models")

# =========================
# FIREBASE INIT
# =========================
try:
    cred = credentials.Certificate(os.getenv('FIREBASE_CREDENTIALS_PATH'))
    firebase_admin.initialize_app(cred, {
        'databaseURL': os.getenv('FIREBASE_DATABASE_URL')
    })

    firebase_ref = None
    logs_ref = None

    print("Firebase connected!")
except Exception as e:
    firebase_ref = None
    logs_ref = None
    print("Firebase FAILED", e)


# =========================
# PREDICTION FUNCTION
# =========================
def predict_health_status(heart_rate, spo2):

    try:
        hr = int(float(heart_rate))
    except:
        hr = 0
        
    try:
        sp = int(float(spo2))
    except:
        sp = 0

    features = np.array([[hr, sp]])

    predictions = {
        "anomaly": False,
        "arrhythmia": 0,
        "bradycardia": 0,
        "tachycardia": 0,
        "oxygen_low": 0
    }

    # ML predictions
    if anomaly_model:
        try:
            val = anomaly_model.predict(features)[0]
            predictions["anomaly"] = True if val == -1 else False
        except:
            pass

    if arrhythmia_model:
        try:
            predictions["arrhythmia"] = int(arrhythmia_model.predict(features)[0])
        except:
            pass

    if brady_model:
        try:
            predictions["bradycardia"] = int(brady_model.predict(features)[0])
        except:
            pass

    if tachy_model:
        try:
            predictions["tachycardia"] = int(tachy_model.predict(features)[0])
        except:
            pass

    # RULE-BASED FALLBACK
    if hr < 60:
        predictions["bradycardia"] = 1
        
    if hr > 100:
        predictions["tachycardia"] = 1

    if sp < 95:
        predictions["oxygen_low"] = 1

    # ---------------------------------------------
    # ⭐ UPDATED: EXTENDED ANOMALY DETECTION
    # ---------------------------------------------
    if sp < 90:
        predictions["anomaly"] = True

    if hr > 120:   # high HR anomaly
        predictions["anomaly"] = True

    if hr < 40:    # very low HR anomaly
        predictions["anomaly"] = True

    if predictions["arrhythmia"] == 1:  # rhythm anomaly
        predictions["anomaly"] = True
    # ---------------------------------------------

    # Generate combined recommendation
    status, recommendation = generate_recommendation(predictions, hr, sp)
    predictions["status"] = status
    predictions["recommendation"] = recommendation

    return predictions


# =========================
# MULTI-CONDITION RECOMMENDATIONS
# =========================
def generate_recommendation(pred, heart_rate, spo2):

    issues = []

    if pred["oxygen_low"]:
        issues.append("⚠️ Low oxygen level detected.")

    if pred["bradycardia"]:
        issues.append("⚠️ Bradycardia detected (low heart rate).")

    if pred["tachycardia"]:
        issues.append("⚠️ Tachycardia detected (high heart rate).")

    if pred["arrhythmia"]:
        issues.append("⚠️ Arrhythmia detected (irregular rhythm).")

    if pred["anomaly"]:
        issues.append("⚠️ Anomaly detected in vital signs.")

    if len(issues) == 0:
        return "Normal", "✅ Vitals are normal."

    return "Multiple Issues Detected", " ".join(issues)


def get_current_telemetry_snapshot():
    hr = latest_hr or 72
    spo2 = latest_spo2 or 98
    preds = predict_health_status(hr, spo2)
    n2 = predictive_engine.compute_news2(hr, spo2)
    stress = vitals_analysis_service.calculate_metrics()
    return {
        "patient_name": current_patient_name or "Patient",
        "HeartRate": hr,
        "SpO2": spo2,
        "prediction": preds.get("status", "Normal"),
        "news2_score": n2.get("score", 0),
        "news2_risk": n2.get("risk_level", "Normal"),
        "stress_category": stress.get("stress_category", "Normal")
    }

# Start Telegram Two-Way Interactive Listener (non-blocking daemon thread)
try:
    telegram_service.start_polling(get_current_telemetry_snapshot)
except Exception as _e:
    print(f"[TelegramAlert] Warning starting polling: {_e}")


# =========================
# FIREBASE WRITE
# =========================
def write_to_firebase(user_id, hr, sp, preds):
    if not user_id:
        print("No userId provided, skipping Firebase write")
        return

    data = {
        "HeartRate": hr,
        "SpO2": sp,
        "anomaly": preds["anomaly"],
        "arrhythmia": preds["arrhythmia"],
        "bradycardia": preds["bradycardia"],
        "tachycardia": preds["tachycardia"],
        "oxygen_low": preds["oxygen_low"],
        "prediction": preds["status"],
        "recommendation": preds["recommendation"],
        "timestamp": datetime.now().isoformat()
    }

    try:
        realtime_ref = db.reference(f"user_data/{user_id}/realtime_data")
        logs_ref = db.reference(f"user_data/{user_id}/logs")

        realtime_ref.set(data)
        logs_ref.push(data)
    except Exception as e:
        print(f"[write_to_firebase] Failed to write to Firebase: {e}")


# =========================
# MQTT CALLBACKS
# =========================
def on_connect(client, userdata, flags, rc):
    global mqtt_connected
    if rc == 0:
        mqtt_connected = True
        client.subscribe([(MQTT_TOPIC_HR, 1), (MQTT_TOPIC_SPO2, 1)])
        print("[MQTT] Connected to HiveMQ Cloud successfully.")
    else:
        print(f"[MQTT] Connection failed with code {rc}")


def on_message(client, userdata, msg):
    global latest_hr, latest_spo2, current_patient_name

    try:
        payload = json.loads(msg.payload.decode())
        if payload.get("patient") and payload.get("patient") not in ['Patient', 'Loading...', '']:
            current_patient_name = payload.get("patient")

        if msg.topic == MQTT_TOPIC_HR:
            latest_hr = payload.get("value", latest_hr)

        if msg.topic == MQTT_TOPIC_SPO2:
            latest_spo2 = payload.get("value", latest_spo2)

        process_health_data()
    except Exception as e:
        print(f"[MQTT] on_message error: {e}")

# =========================
# PROCESS DATA
# =========================
current_patient_name = "Patient"

def process_health_data():
    preds = predict_health_status(latest_hr, latest_spo2)
    if current_user_id:
        write_to_firebase(current_user_id, latest_hr, latest_spo2, preds)
    telegram_service.check_and_send_health_alert(latest_hr, latest_spo2, preds, patient_name=current_patient_name)


# =========================
# MQTT INIT & PUBLISH
# =========================
mqtt_client = None

def init_mqtt():
    global mqtt_client, mqtt_connected
    try:
        client = mqtt.Client()
        if MQTT_USERNAME or MQTT_PASSWORD:
            client.username_pw_set(MQTT_USERNAME, MQTT_PASSWORD)

        try:
            client.tls_set(cert_reqs=ssl.CERT_REQUIRED, tls_version=ssl.PROTOCOL_TLS)
        except Exception as te:
            print(f"[MQTT] TLS setup note: {te}")

        client.on_connect = on_connect
        client.on_message = on_message
        client.connect(MQTT_BROKER, MQTT_PORT, 60)
        client.loop_start()
        mqtt_client = client
        return client
    except Exception as e:
        print(f"[MQTT] Init failed: {e}")
        return None

# Auto-initialize MQTT connection
if MQTT_BROKER:
    try:
        mqtt_client = init_mqtt()
    except Exception as e:
        print(f"[MQTT] Startup connection warning: {e}")

def publish_manual_vitals_to_mqtt(normalized_data, patient_name="Patient"):
    """
    Publishes manual vitals to HiveMQ Cloud MQTT broker over TLS.
    Publishes HeartRate to MQTT_TOPIC_HR and SpO2 to MQTT_TOPIC_SPO2,
    as well as full telemetry to iot/health/vitals.
    """
    global mqtt_client, mqtt_connected
    
    if mqtt_client is None:
        try:
            mqtt_client = init_mqtt()
        except Exception as e:
            print(f"[MQTT] On-demand init note: {e}")

    iso_timestamp = datetime.now().isoformat()
    results = {}
    
    payload_base = {
        "patient": patient_name,
        "timestamp": iso_timestamp,
        "source": "manual_input"
    }

    def _send(topic, p_dict):
        msg_str = json.dumps(p_dict)
        # Try active looped client
        if mqtt_client:
            try:
                mqtt_client.publish(topic, msg_str, qos=1)
                return True
            except Exception as ex:
                print(f"[MQTT] Client publish note: {ex}")

        # Fallback to single-shot publish with TLS
        try:
            auth_dict = None
            if MQTT_USERNAME or MQTT_PASSWORD:
                auth_dict = {'username': MQTT_USERNAME, 'password': MQTT_PASSWORD}
            tls_dict = {'tls_version': ssl.PROTOCOL_TLS}
            publish.single(
                topic,
                payload=msg_str,
                qos=1,
                hostname=MQTT_BROKER,
                port=MQTT_PORT,
                auth=auth_dict,
                tls=tls_dict
            )
            return True
        except Exception as ex:
            print(f"[MQTT] publish.single failed: {ex}")
            return False

    # 1. Publish Heart Rate if available
    if 'HeartRate' in normalized_data:
        hr_val = normalized_data['HeartRate']
        hr_payload = {**payload_base, "value": hr_val, "metric": "HeartRate"}
        ok = _send(MQTT_TOPIC_HR, hr_payload)
        results['HeartRate'] = ok
        if ok:
            print(f"[MQTT] Published HeartRate ({hr_val} BPM) to topic '{MQTT_TOPIC_HR}'")

    # 2. Publish SpO2 if available
    if 'SpO2' in normalized_data:
        spo2_val = normalized_data['SpO2']
        spo2_payload = {**payload_base, "value": spo2_val, "metric": "SpO2"}
        ok = _send(MQTT_TOPIC_SPO2, spo2_payload)
        results['SpO2'] = ok
        if ok:
            print(f"[MQTT] Published SpO2 ({spo2_val}%) to topic '{MQTT_TOPIC_SPO2}'")

    # 3. Publish composite vitals
    composite_payload = {
        **payload_base,
        **normalized_data
    }
    _send("iot/health/vitals", composite_payload)
    print(f"[MQTT] Published composite vitals for '{patient_name}' to topic 'iot/health/vitals'")

    return results


# =========================
# ROUTES
# =========================
@app.route('/status')
def status():
    preds = predict_health_status(latest_hr, latest_spo2)
    return jsonify({
        "HeartRate": latest_hr,
        "SpO2": latest_spo2,
        **preds
    })

@app.route('/set-user/<user_id>', methods=['POST'])
def set_active_user(user_id):
    global current_user_id, current_patient_name
    current_user_id = user_id
    data = request.json or {}
    if data.get('name') and data.get('name') not in ['Patient', 'Loading...', '']:
        current_patient_name = data['name']
    elif firebase_ref:
        try:
            profile_snap = db.reference(f'users/{user_id}/profile').get()
            if profile_snap and isinstance(profile_snap, dict) and profile_snap.get('name'):
                current_patient_name = profile_snap['name']
        except Exception:
            pass
    print(f"Active user set: {user_id}, Patient Name: {current_patient_name}")
    return jsonify({"status": "ok", "user": user_id, "patient_name": current_patient_name})

# =====================================================================
# 🛠️ ANTIGRAVITY ADDED: DATASET SIMULATION & MANUAL INPUT ENDPOINTS
# =====================================================================
@app.route('/api/live-data')
def get_live_data_endpoint():
    global current_patient_name, latest_hr, latest_spo2
    # 1. Fetch data from the active provider (manual override or row-by-row dataset)
    data = data_provider.get_live_data()
    hr = data.get('HeartRate', 72)
    spo2 = data.get('SpO2', 98)
    
    # 2. Extract patient name from query params (logged in user), dataset, or active state
    req_name = request.args.get('patient_name')
    if req_name and req_name not in ["Patient", "Loading...", ""]:
        current_patient_name = req_name
    elif not current_patient_name or current_patient_name in ["Patient", "Loading..."]:
        if data.get('PatientName') and data.get('PatientName') not in ["Patient", "Loading...", ""]:
            current_patient_name = data.get('PatientName')

    # 3. Predict status using the ML models / rule fallback
    preds = predict_health_status(hr, spo2)
    latest_hr = hr
    latest_spo2 = spo2

    # 4. Clinical NEWS2 & Trend-to-Criticality Forecasting
    predictive_engine.add_reading(hr, spo2)
    news2_data = predictive_engine.compute_news2(hr, spo2)
    forecast_data = predictive_engine.forecast_criticality(hr, spo2)

    # 5. Autonomic Stress Index & Heart Rate Variability (HRV)
    stress_data = vitals_analysis_service.process_reading(hr)
    
    # 6. Save results to Firebase if there is a logged in user
    if current_user_id:
        write_to_firebase(current_user_id, hr, spo2, preds)
        
    # 7. Telegram Automated Emergency Alert with Real Patient Name & NEWS2 score!
    telegram_service.check_and_send_health_alert(
        hr, spo2, preds, 
        patient_name=current_patient_name,
        news2_score=news2_data.get("score")
    )
        
    response_data = {
        "HeartRate": hr,
        "SpO2": spo2,
        "anomaly": preds.get("anomaly", False),
        "arrhythmia": preds.get("arrhythmia", 0),
        "bradycardia": preds.get("bradycardia", 0),
        "tachycardia": preds.get("tachycardia", 0),
        "prediction": preds.get("status", "Normal"),
        "recommendation": preds.get("recommendation", "All vitals are within normal range."),
        "patient_name": current_patient_name,
        "timestamp": datetime.now().isoformat(),
        # Clinical & Predictive Additions
        "news2": news2_data,
        "forecast": forecast_data,
        "vitals_analysis": stress_data,
        "caregiver_ack": telegram_service.last_ack
    }
    return jsonify(response_data)

@app.route('/api/caregiver/ack', methods=['GET', 'POST'])
def caregiver_ack_endpoint():
    if request.method == 'POST':
        data = request.json or {}
        by = data.get('by', 'Clinician / Caregiver')
        telegram_service.last_ack = {
            "acknowledged": True,
            "by": by,
            "timestamp": datetime.now().isoformat()
        }
    return jsonify(telegram_service.last_ack)

@app.route('/api/manual-input', methods=['POST'])
def manual_input():
    global current_patient_name
    data = request.json or {}
    try:
        if data.get('PatientName') and data.get('PatientName') not in ['Patient', 'Loading...', '']:
            current_patient_name = data['PatientName']

        normalized = {}
        for key in ['HeartRate', 'SpO2', 'BodyTemperature', 'Humidity', 'AirQualityIndex', 'ECGValue']:
            if data.get(key) not in (None, ''):
                if key in ['BodyTemperature', 'ECGValue']:
                    normalized[key] = float(data[key])
                else:
                    normalized[key] = int(data[key])
        
        for key in ['PatientName', 'PatientID', 'BloodPressure', 'Prediction', 'Recommendation']:
            if data.get(key):
                normalized[key] = data[key]
                
        manual_input_service.set_manual_values(normalized)

        # Publish manual inputs to HiveMQ Cloud MQTT broker over TLS
        mqtt_publish_results = publish_manual_vitals_to_mqtt(normalized, patient_name=current_patient_name)

        # Immediate alert check for manual emergency inputs
        m_hr = normalized.get('HeartRate', 72)
        m_spo2 = normalized.get('SpO2', 98)
        m_preds = predict_health_status(m_hr, m_spo2)
        telegram_service.check_and_send_health_alert(m_hr, m_spo2, m_preds, patient_name=current_patient_name)

        return jsonify({
            "status": "success", 
            "patient_name": current_patient_name,
            "mqtt_published": True,
            "mqtt_results": mqtt_publish_results
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.route('/api/manual-mode', methods=['POST'])
def manual_mode_toggle():
    data = request.json or {}
    enabled = data.get('enabled', False)
    manual_input_service.set_manual_mode(enabled)
    return jsonify({"status": "success", "enabled": enabled})

@app.route('/api/simulate', methods=['POST'])
def simulate_scenario_endpoint():
    data = request.json or {}
    scenario_type = data.get('scenario', 'cardio_exercise')
    baseline_hr = data.get('baseline_hr', latest_hr or 72)
    baseline_spo2 = data.get('baseline_spo2', latest_spo2 or 98)
    params = data.get('params', {})

    try:
        baseline_hr = int(float(baseline_hr))
    except Exception:
        baseline_hr = 72

    try:
        baseline_spo2 = int(float(baseline_spo2))
    except Exception:
        baseline_spo2 = 98

    result = simulation_service.simulate_scenario(
        scenario_type=scenario_type,
        baseline_hr=baseline_hr,
        baseline_spo2=baseline_spo2,
        params=params,
        predict_fn=predict_health_status
    )
    return jsonify(result)

@app.route('/api/telegram/test', methods=['POST'])
def test_telegram_alert():
    telegram_service.reload_config()
    data = request.json or {}
    p_name = data.get('patient_name') or current_patient_name or "Patient"
    bot_name = telegram_service.get_bot_username()
    chat_id = telegram_service.chat_id or telegram_service.discover_and_save_chat_id()
    if not chat_id:
        return jsonify({
            "status": "error",
            "bot_username": bot_name,
            "message": f"Please open https://t.me/{bot_name} and click 'Start' first so Telegram authorizes the bot!"
        }), 400
    
    success, msg = telegram_service.send_message(
        f"✅ *DIGITAL TWIN TELEGRAM ALERT LINKED!*\n"
        f"━━━━━━━━━━━━━━━━━━━━\n"
        f"👤 *Logged-in Patient:* *{p_name}*\n"
        f"📱 *Status:* Linked to Telegram Chat\n"
        f"━━━━━━━━━━━━━━━━━━━━\n"
        f"Emergency alerts for *{p_name}* will be dispatched automatically to this chat whenever abnormal vitals (hypoxia, arrhythmias, tachycardia, or bradycardia) are detected."
    )
    if success:
        return jsonify({"status": "success", "message": f"Test alert sent for {p_name}!", "chat_id": chat_id, "bot_username": bot_name, "patient_name": p_name})
    return jsonify({"status": "error", "message": msg, "bot_username": bot_name}), 500

@app.route('/api/telegram/status', methods=['GET'])
def get_telegram_status():
    telegram_service.reload_config()
    chat_id = telegram_service.chat_id or telegram_service.discover_and_save_chat_id()
    bot_name = telegram_service.get_bot_username()
    return jsonify({
        "configured": bool(telegram_service.bot_token),
        "chat_id": chat_id,
        "bot_username": bot_name
    })
# =====================================================================



@app.route('/')
def home():
    return jsonify({"status": "running"})


# =========================
# MAIN
# =========================
def main():
    global mqtt_client
    mqtt_client = init_mqtt()
    print("Backend running at http://localhost:5000")
    app.run(host="0.0.0.0", port=5000, debug=False)


if __name__ == "__main__":
    main()


