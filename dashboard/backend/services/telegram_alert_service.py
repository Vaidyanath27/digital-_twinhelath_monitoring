import os
import time
import threading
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
        self.polling_thread = None
        self.polling_active = False
        self.update_offset = 0
        self.get_live_data_fn = None
        self.last_ack = {
            "acknowledged": False,
            "by": None,
            "timestamp": None
        }

    def reload_config(self):
        env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".env"))
        if os.path.exists(env_path):
            load_dotenv(dotenv_path=env_path, override=True)
        else:
            load_dotenv(override=True)
        self.bot_token = (os.getenv("TELEGRAM_BOT_TOKEN") or "").strip("'\"")
        raw_chat_id = os.getenv("TELEGRAM_CHAT_ID")
        if raw_chat_id:
            self.chat_id = raw_chat_id.strip("'\"")
        else:
            self.chat_id = "6653880113"

    def get_bot_username(self):
        """Fetches the current bot username from Telegram getMe API."""
        if not self.bot_token:
            return "HealthTwinAlert_bot"
        try:
            url = f"https://api.telegram.org/bot{self.bot_token}/getMe"
            res = requests.get(url, timeout=5).json()
            if res.get("ok") and res.get("result"):
                return res["result"].get("username", "HealthTwinAlert_bot")
        except Exception:
            pass
        return "HealthTwinAlert_bot"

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

    def send_message(self, text, reply_markup=None, target_chat_id=None):
        """Sends a Markdown-formatted message to the Telegram user, optionally with inline buttons."""
        self.reload_config()
        chat_id = target_chat_id or self.chat_id
        if not chat_id:
            chat_id = self.discover_and_save_chat_id()

        if not self.bot_token or not chat_id:
            print("[TelegramAlert] Missing bot_token or chat_id.")
            return False, "Bot token or Chat ID missing"

        url = f"https://api.telegram.org/bot{self.bot_token}/sendMessage"
        payload = {
            "chat_id": chat_id,
            "text": text,
            "parse_mode": "Markdown"
        }
        if reply_markup:
            payload["reply_markup"] = reply_markup

        try:
            r = requests.post(url, json=payload, timeout=8)
            res = r.json()
            if res.get("ok"):
                print(f"[TelegramAlert] Delivered message to chat_id {chat_id}!")
                return True, "Alert sent successfully"
            else:
                desc = res.get("description", "API error")
                print(f"[TelegramAlert] API Error: {desc}")
                return False, desc
        except Exception as e:
            print(f"[TelegramAlert] Network exception: {e}")
            return False, str(e)

    def check_and_send_health_alert(self, heart_rate, spo2, predictions, patient_name=None, news2_score=None):
        """
        Evaluates health condition and automatically fires a Telegram alert if abnormal.
        Includes debouncing and interactive inline buttons (Live Vitals & Acknowledge).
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
        # If condition changed OR cooldown seconds elapsed since last alert, send
        if (status != self.last_condition) or (now - self.last_alert_time > self.cooldown_seconds):
            self.last_alert_time = now
            self.last_condition = status
            # Reset ack for new alert event
            self.last_ack = {"acknowledged": False, "by": None, "timestamp": None}

            severity = "CRITICAL" if (spo2 < 90 or predictions.get("arrhythmia") or heart_rate > 125) else "WARNING"
            severity_icon = "🚨" if severity == "CRITICAL" else "⚠️"
            
            p_name = patient_name if (patient_name and patient_name not in ["Patient", "Loading...", ""]) else "Patient"
            news2_str = f"\n🎯 *NEWS2 Risk Score:* `{news2_score}`" if news2_score is not None else ""

            message = (
                f"{severity_icon} *DIGITAL TWIN EMERGENCY ALERT*\n"
                f"━━━━━━━━━━━━━━━━━━━━\n"
                f"👤 *Patient Name:* *{p_name}*\n"
                f"⚠️ *Condition:* *{status}*\n"
                f"💓 *Heart Rate:* `{heart_rate} BPM`\n"
                f"🫁 *Blood Oxygen (SpO2):* `{spo2}%`"
                f"{news2_str}\n"
                f"⏰ *Timestamp:* {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n"
                f"📋 *Clinical Recommendation:*\n"
                f"_{predictions.get('recommendation', 'Vital signs exceed safe threshold. Monitor closely.')}_\n"
                f"━━━━━━━━━━━━━━━━━━━━\n"
                f"🏥 _IoT Health Wearable Digital Twin_"
            )

            # Two-way Interactive Inline Action Buttons
            inline_keyboard = {
                "inline_keyboard": [
                    [
                        {"text": "🩺 Query Live Vitals", "callback_data": "cmd_vitals"},
                        {"text": "✅ Acknowledge Alert", "callback_data": "cmd_ack"}
                    ]
                ]
            }

            print(f"[TelegramAlert] Sending health emergency alert for patient: {p_name} ({status})")
            return self.send_message(message, reply_markup=inline_keyboard)

        return False

    # =========================================================================
    # TWO-WAY INTERACTIVE BOT: COMMAND POLLING & CALLBACK DISPATCH
    # =========================================================================
    def start_polling(self, get_live_data_fn):
        """Launches background daemon thread to process incoming commands and button clicks."""
        self.get_live_data_fn = get_live_data_fn
        if self.polling_active:
            return
        self.polling_active = True
        self.polling_thread = threading.Thread(target=self._polling_loop, daemon=True)
        self.polling_thread.start()
        print("[TelegramAlert] Two-way interactive bot polling started in background.")

    def stop_polling(self):
        self.polling_active = False

    def _polling_loop(self):
        while self.polling_active:
            if not self.bot_token:
                time.sleep(5)
                self.reload_config()
                continue

            try:
                url = f"https://api.telegram.org/bot{self.bot_token}/getUpdates"
                params = {"offset": self.update_offset, "timeout": 8}
                resp = requests.get(url, params=params, timeout=12).json()

                if resp.get("ok") and resp.get("result"):
                    for update in resp["result"]:
                        self.update_offset = update["update_id"] + 1
                        self._handle_single_update(update)
            except Exception as e:
                # Silent retry on network timeout
                time.sleep(2)

    def _handle_single_update(self, update):
        # 1. Inline button callbacks
        if "callback_query" in update:
            cb = update["callback_query"]
            data = cb.get("data")
            from_user = cb.get("from", {}).get("first_name", "Caregiver")
            chat_id = cb.get("message", {}).get("chat", {}).get("id")

            # Acknowledge Telegram callback query immediately so button spinner stops
            try:
                requests.post(f"https://api.telegram.org/bot{self.bot_token}/answerCallbackQuery", json={"callback_query_id": cb["id"]})
            except Exception:
                pass

            if data == "cmd_ack":
                self.last_ack = {
                    "acknowledged": True,
                    "by": from_user,
                    "timestamp": datetime.now().isoformat()
                }
                ack_msg = (
                    f"✅ *ALERT ACKNOWLEDGED*\n"
                    f"━━━━━━━━━━━━━━━━━━━━\n"
                    f"Caregiver *{from_user}* has reviewed this alert at {datetime.now().strftime('%H:%M:%S')}.\n"
                    f"Status recorded in Digital Twin dashboard."
                )
                self.send_message(ack_msg, target_chat_id=chat_id)

            elif data == "cmd_vitals":
                self._send_live_vitals_card(chat_id)
            return

        # 2. Text commands
        if "message" in update and "text" in update["message"]:
            msg = update["message"]
            text = (msg["text"] or "").strip().lower()
            chat_id = msg["chat"]["id"]
            user_name = msg.get("from", {}).get("first_name", "User")

            # Auto-save discovered chat id
            if str(chat_id) != self.chat_id:
                self.chat_id = str(chat_id)
                env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".env"))
                try:
                    set_key(env_path, "TELEGRAM_CHAT_ID", str(chat_id))
                except Exception:
                    pass

            if text.startswith("/start"):
                welcome = (
                    f"👋 *Welcome to the IoT Digital Twin Remote Health Bot, {user_name}!* 🩺\n"
                    f"━━━━━━━━━━━━━━━━━━━━\n"
                    f"I deliver automated emergency alerts and allow 2-way clinical monitoring.\n\n"
                    f"Available Commands:\n"
                    f"• `/vitals` - View instantaneous patient telemetry & NEWS2 score\n"
                    f"• `/status` - Check Digital Twin physiological condition\n"
                    f"• `/ack` - Acknowledge current emergency alarm\n"
                    f"• `/help` - Show command help\n"
                    f"━━━━━━━━━━━━━━━━━━━━\n"
                    f"Use the buttons below for fast telemetry query:"
                )
                kb = {
                    "inline_keyboard": [
                        [{"text": "🩺 Query Live Vitals", "callback_data": "cmd_vitals"}],
                        [{"text": "✅ Acknowledge Active Alert", "callback_data": "cmd_ack"}]
                    ]
                }
                self.send_message(welcome, reply_markup=kb, target_chat_id=chat_id)

            elif text.startswith("/vitals") or text.startswith("/status"):
                self._send_live_vitals_card(chat_id)

            elif text.startswith("/ack"):
                self.last_ack = {
                    "acknowledged": True,
                    "by": user_name,
                    "timestamp": datetime.now().isoformat()
                }
                self.send_message(
                    f"✅ *EMERGENCY ALERT ACKNOWLEDGED*\n"
                    f"━━━━━━━━━━━━━━━━━━━━\n"
                    f"Caregiver *{user_name}* logged acknowledgment at {datetime.now().strftime('%H:%M:%S')}.",
                    target_chat_id=chat_id
                )

            elif text.startswith("/help"):
                self.send_message(
                    f"🤖 *Digital Twin Remote Care Commands*\n"
                    f"━━━━━━━━━━━━━━━━━━━━\n"
                    f"• `/vitals` - Check live Heart Rate, SpO2 & trajectory\n"
                    f"• `/status` - Check physiological diagnosis\n"
                    f"• `/ack` - Acknowledge active patient distress alarm\n"
                    f"• `/help` - Show this guidance message",
                    target_chat_id=chat_id
                )

    def _send_live_vitals_card(self, chat_id):
        if not self.get_live_data_fn:
            self.send_message("⚠️ Telemetry service initializing, please try again in a moment.", target_chat_id=chat_id)
            return

        try:
            data = self.get_live_data_fn()
            p_name = data.get("patient_name", "Patient")
            hr = data.get("HeartRate", 72)
            spo2 = data.get("SpO2", 98)
            condition = data.get("prediction", "Normal")
            news2 = data.get("news2_score", 0)
            risk = data.get("news2_risk", "Normal")
            stress = data.get("stress_category", "Normal")

            vitals_card = (
                f"📊 *LIVE PATIENT VITALS SUMMARY*\n"
                f"━━━━━━━━━━━━━━━━━━━━\n"
                f"👤 *Patient:* *{p_name}*\n"
                f"💓 *Heart Rate:* `{hr} BPM`\n"
                f"🫁 *Blood Oxygen (SpO2):* `{spo2}%`\n"
                f"🎯 *NEWS2 Risk Score:* `{news2}` ({risk})\n"
                f"🧠 *Autonomic Stress:* `{stress}`\n"
                f"🩺 *Clinical Status:* *{condition}*\n"
                f"⏰ *Updated:* {datetime.now().strftime('%H:%M:%S')}\n"
                f"━━━━━━━━━━━━━━━━━━━━"
            )
            kb = {
                "inline_keyboard": [
                    [{"text": "🔄 Refresh Telemetry", "callback_data": "cmd_vitals"}],
                    [{"text": "✅ Acknowledge", "callback_data": "cmd_ack"}]
                ]
            }
            self.send_message(vitals_card, reply_markup=kb, target_chat_id=chat_id)
        except Exception as e:
            self.send_message(f"⚠️ Error retrieving telemetry: {e}", target_chat_id=chat_id)


# Singleton instance
telegram_service = TelegramAlertService()
