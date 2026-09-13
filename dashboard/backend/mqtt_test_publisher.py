import os
import json
import ssl
from dotenv import load_dotenv
import paho.mqtt.client as mqtt

# Load credentials from .env file securely
env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.env')
if os.path.exists(env_path):
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

# Read MQTT configuration from environment variables (no hardcoded secrets)
BROKER = os.getenv("MQTT_BROKER")
PORT = int(os.getenv("MQTT_PORT", 8883))
USERNAME = os.getenv("MQTT_USERNAME")
PASSWORD = os.getenv("MQTT_PASSWORD")
TOPIC_HR = os.getenv("MQTT_TOPIC_HR", "iot/health/heartrate")
TOPIC_SPO2 = os.getenv("MQTT_TOPIC_SPO2", "iot/health/spo2")

if not BROKER:
    print("[Error] MQTT_BROKER not found in .env file.")
    print("Please make sure dashboard/backend/.env contains your HiveMQ credentials.")
    exit(1)

# Initialize client with compatible callback API
if hasattr(mqtt, 'CallbackAPIVersion'):
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    def on_connect(client, userdata, flags, reason_code, properties=None):
        if hasattr(reason_code, 'is_failure') and not reason_code.is_failure:
            print(f"[MQTT] Connected successfully to broker ({BROKER}:{PORT})")
        elif reason_code == 0:
            print(f"[MQTT] Connected successfully to broker ({BROKER}:{PORT})")
        else:
            print(f"[MQTT] Connection failed: {reason_code}")
else:
    client = mqtt.Client()
    def on_connect(client, userdata, flags, rc):
        if rc == 0:
            print(f"[MQTT] Connected successfully to broker ({BROKER}:{PORT})")
        else:
            print(f"[MQTT] Connection failed with code {rc}")

if USERNAME or PASSWORD:
    client.username_pw_set(USERNAME, PASSWORD)

try:
    client.tls_set(cert_reqs=ssl.CERT_REQUIRED, tls_version=ssl.PROTOCOL_TLS)
except Exception as e:
    print(f"[MQTT] TLS setup note: {e}")

client.on_connect = on_connect
client.connect(BROKER, PORT, 60)
client.loop_start()

print("MQTT Test Publisher Started!")
print(f"Broker: {BROKER} | Port: {PORT} | User: {USERNAME}")
print(f"Topics: {TOPIC_HR}, {TOPIC_SPO2}")
print("--------------------------------------------------")

try:
    raw_n = input("How many readings do you want to send? ")
    n = int(raw_n) if raw_n.strip() else 1

    for i in range(n):
        print(f"\nEnter values for reading {i+1}/{n}:")

        raw_hr = input("Enter Heart Rate (HR) [e.g. 75]: ")
        hr = int(raw_hr) if raw_hr.strip() else 75

        raw_spo2 = input("Enter SpO2 [e.g. 98]: ")
        spo2 = int(raw_spo2) if raw_spo2.strip() else 98

        hr_payload = json.dumps({"value": hr, "unit": "BPM", "source": "mqtt_test_publisher"})
        client.publish(TOPIC_HR, hr_payload, qos=1)
        print(f"Sent HR -> {hr} to '{TOPIC_HR}'")

        spo2_payload = json.dumps({"value": spo2, "unit": "%", "source": "mqtt_test_publisher"})
        client.publish(TOPIC_SPO2, spo2_payload, qos=1)
        print(f"Sent SpO2 -> {spo2} to '{TOPIC_SPO2}'")

    print("\nAll readings sent successfully!")
except KeyboardInterrupt:
    print("\nPublishing interrupted by user.")
except Exception as e:
    print(f"\nError during publishing: {e}")
finally:
    client.loop_stop()
    client.disconnect()
    print("MQTT connection closed cleanly.")