import os
import time
import requests
from datetime import datetime
from dotenv import load_dotenv, set_key

load_dotenv()

class TelegramAlertService:
    def __init__(self):
        self.reload_config()
        self.last_alert_time = 0
        self.last_condition = None
        self.cooldown_seconds = 20  # Minimum 20 seconds between duplicate alerts

    def reload_config(self):
        load_dotenv(override=True)
        self.bot_token = os.getenv("TELEGRAM_BOT_TOKEN") or "8967758431:AAHqmdp1tfvYu655p63cXJdAYXPHWURoafM"
        raw_chat_id = os.getenv("TELEGRAM_CHAT_ID")
        # Strip any quotes and default to Sahith's chat ID
        if raw_chat_id:
            self.chat_id = raw_chat_id.strip("'\"")
        else:
            self.chat_id = "6653880113"

    def discover_and_save_chat_id(self):
        """Checks getUpdates to auto-detect the user's chat_id when they press Start."""
        if not self.bot_token:
            return "6653880113"
        try:
            url = f"https://api.telegram.org/bot{self.bot_token}/getUpdates"
            res = requests.get(url, timeout=6).json()
            if res.get("ok") and res.get("result"):
                for item in reversed(res["result"]):
                    msg = item.get("message") or item.get("my_chat_member")
                    if msg and "chat" in msg:
                        found_id = str(msg["chat"]["id"])
                        self.chat_id = found_id
                        env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".env"))
                        try:
                            set_key(env_path, "TELEGRAM_CHAT_ID", found_id)
                        except Exception as e:
                            print(f"[TelegramAlert] Warning saving to .env: {e}")
                        print(f"[TelegramAlert] Auto-discovered Chat ID: {found_id}")
                        return found_id
        except Exception as e:
            print(f"[TelegramAlert] Error checking updates: {e}")
        return self.chat_id or "6653880113"

    def send_message(self, text):
        """Sends a Markdown-formatted message to the Telegram user."""
        self.reload_config()
        if not self.chat_id:
            self.discover_and_save_chat_id()

        if not self.bot_token or not self.chat_id:
            print("[TelegramAlert] Missing bot_token or chat_id.")
            return False, "Bot token or Chat ID missing"

        url = f"https://api.telegram.org/bot{self.bot_token}/sendMessage"
        payload = {
            "chat_id": self.chat_id,
            "text": text,
            "parse_mode": "Markdown"
        }

        try:
            r = requests.post(url, json=payload, timeout=8)
            res = r.json()
            if res.get("ok"):
                print(f"[TelegramAlert] Alert delivered successfully to chat_id {self.chat_id}!")
                return True, "Alert sent successfully"
            else:
                desc = res.get("description", "API error")
                print(f"[TelegramAlert] API Error: {desc}")
                return False, desc
        except Exception as e:
            print(f"[TelegramAlert] Network exception: {e}")
            return False, str(e)

    def check_and_send_health_alert(self, heart_rate, spo2, predictions, patient_name="Sahith Macharla"):
        """
        Evaluates health condition and automatically fires a Telegram alert if abnormal.
        Includes debouncing so the user is not flooded with notifications every second.
        """
        status = predictions.get("status") or predictions.get("prediction") or "Normal"
        is_abnormal = (
            predictions.get("anomaly", False) or
            predictions.get("arrhythmia", 0) == 1 or
            predictions.get("bradycardia", 0) == 1 or
            predictions.get("tachycardia", 0) == 1 or
            spo2 < 92 or
            (status != "Normal" and "Normal" not in status)
        )

        if not is_abnormal:
            return False

        now = time.time()
        # If condition changed OR 20 seconds elapsed since last alert, send
        if (status != self.last_condition) or (now - self.last_alert_time > self.cooldown_seconds):
            self.last_alert_time = now
            self.last_condition = status

            # Build emergency alert message
            severity = "CRITICAL" if (spo2 < 90 or predictions.get("arrhythmia") or heart_rate > 125) else "WARNING"
            severity_icon = "🚨" if severity == "CRITICAL" else "⚠️"
            
            p_name = patient_name if (patient_name and patient_name not in ["Patient", "Loading...", ""]) else "Sahith Macharla"

            message = (
                f"{severity_icon} *DIGITAL TWIN EMERGENCY ALERT*\n"
                f"━━━━━━━━━━━━━━━━━━━━\n"
                f"👤 *Patient Name:* *{p_name}*\n"
                f"⚠️ *Condition:* *{status}*\n"
                f"💓 *Heart Rate:* `{heart_rate} BPM`\n"
                f"🫁 *Blood Oxygen (SpO2):* `{spo2}%`\n"
                f"⏰ *Timestamp:* {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n"
                f"📋 *Clinical Recommendation:*\n"
                f"_{predictions.get('recommendation', 'Vital signs exceed safe threshold. Monitor closely.')}_\n"
                f"━━━━━━━━━━━━━━━━━━━━\n"
                f"🏥 _IoT Health Wearable Digital Twin_"
            )
            print(f"[TelegramAlert] Sending health emergency alert for patient: {p_name} ({status})")
            return self.send_message(message)

        return False
