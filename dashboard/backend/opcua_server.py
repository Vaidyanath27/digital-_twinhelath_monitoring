from opcua import Server, ua
import time
from datetime import datetime

# Create OPC UA Server
server = Server()
server.set_endpoint("opc.tcp://0.0.0.0:4840/health/server/")

namespace = server.register_namespace("HealthMonitoring")

objects_node = server.get_objects_node()

# Create Main Folder
health_monitoring = objects_node.add_object(namespace, "HealthMonitoring")

# Add sensor nodes
hr_node = health_monitoring.add_variable(namespace, "HeartRate", 70)
spo2_node = health_monitoring.add_variable(namespace, "SpO2", 98)
timestamp_node = health_monitoring.add_variable(namespace, "Timestamp", "")

# Create Predictions folder
predictions_folder = health_monitoring.add_object(namespace, "Predictions")

anomaly_node = predictions_folder.add_variable(namespace, "Anomaly", False)
arrhythmia_node = predictions_folder.add_variable(namespace, "Arrhythmia", False)
brady_node = predictions_folder.add_variable(namespace, "Bradycardia", False)
tachy_node = predictions_folder.add_variable(namespace, "Tachycardia", False)

# Status & Recommendation
status_node = health_monitoring.add_variable(namespace, "Status", "")
rec_node = health_monitoring.add_variable(namespace, "Recommendation", "")

# Allow write access
hr_node.set_writable()
spo2_node.set_writable()
timestamp_node.set_writable()
anomaly_node.set_writable()
arrhythmia_node.set_writable()
brady_node.set_writable()
tachy_node.set_writable()
status_node.set_writable()
rec_node.set_writable()

print("[OPC UA] Server Running at: opc.tcp://localhost:4840/health/server/")
print(f"[OPC UA] Namespace Index = {namespace}")

server.start()

try:
    while True:
        # auto-update timestamp for testing
        timestamp_node.set_value(datetime.now().isoformat())
        time.sleep(1)

except KeyboardInterrupt:
    print("[OPC UA] Stopping server...")
    server.stop()
