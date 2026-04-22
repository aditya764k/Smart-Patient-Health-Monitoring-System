import httpx
import asyncio
import os
import time
from datetime import datetime
from typing import List, Dict, Optional
from dotenv import load_dotenv

load_dotenv()

THINGSPEAK_WRITE_KEY = os.getenv("THINGSPEAK_WRITE_KEY", "")
THINGSPEAK_CHANNEL_ID = os.getenv("THINGSPEAK_CHANNEL_ID", "")
THINGSPEAK_BASE_URL = "https://api.thingspeak.com/update"
UPLOAD_INTERVAL = int(os.getenv("THINGSPEAK_INTERVAL", "15"))


class ThingSpeakClient:
    def __init__(self):
        self.write_key = THINGSPEAK_WRITE_KEY
        self.channel_id = THINGSPEAK_CHANNEL_ID
        self.upload_log: List[Dict] = []
        self.total_uploads = 0
        self.last_upload: Optional[str] = None
        self._running = False
        self._task: Optional[asyncio.Task] = None
        self.is_configured = bool(self.write_key and self.write_key != "YOUR_WRITE_API_KEY_HERE")

        if not self.is_configured:
            print("[ThingSpeak] Not configured — cloud sync disabled")
        else:
            print(f"[ThingSpeak] Configured — Channel: {self.channel_id}")

    async def send(self, v: dict) -> dict:
        if not self.is_configured:
            return {"success": False, "http_status": 0, "error": "Not configured"}

        status_map = {"STABLE": 0, "WARNING": 1, "CRITICAL": 2}
        status_val = status_map.get(str(v.get("status", "STABLE")).upper(), 0)

        params = {
            "api_key": self.write_key,
            "field1": round(v.get("heart_rate", 0), 1),
            "field2": round(v.get("spo2", 0), 1),
            "field3": round(v.get("temperature", 0), 2),
            "field4": round(v.get("real_bp", 0), 1),
            "field5": round(v.get("predicted_bp", 0), 1),
            "field6": status_val,
        }

        timestamp = datetime.utcnow().isoformat() + "Z"
        http_status = 0
        success = False

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(THINGSPEAK_BASE_URL, params=params)
                http_status = resp.status_code
                success = resp.status_code == 200 and resp.text.strip() != "0"
        except Exception as e:
            print(f"[ThingSpeak] Upload error: {e}")

        log_entry = {
            "timestamp": timestamp,
            "patient_id": v.get("patient_id"),
            "heart_rate": v.get("heart_rate"),
            "spo2": v.get("spo2"),
            "temperature": v.get("temperature"),
            "real_bp": v.get("real_bp"),
            "predicted_bp": v.get("predicted_bp"),
            "status": v.get("status"),
            "http_status": http_status,
            "success": success,
        }

        self.upload_log.append(log_entry)
        if len(self.upload_log) > 100:
            self.upload_log = self.upload_log[-100:]

        if success:
            self.total_uploads += 1
            self.last_upload = timestamp

        return log_entry

    async def force_sync(self, get_vitals_fn) -> List[dict]:
        """Immediately upload all current vitals."""
        results = []
        vitals_list = get_vitals_fn()
        for v in vitals_list:
            result = await self.send(v)
            results.append(result)
            await asyncio.sleep(1)  # ThingSpeak rate limiting
        return results

    def start_background(self, get_vitals_fn):
        self._running = True
        asyncio.create_task(self._loop(get_vitals_fn))

    async def _loop(self, get_vitals_fn):
        while self._running:
            await asyncio.sleep(UPLOAD_INTERVAL)
            vitals_list = get_vitals_fn()
            # Upload one patient at a time (ThingSpeak free tier rate limit)
            for v in vitals_list:
                if not self._running:
                    break
                await self.send(v)
                await asyncio.sleep(16)  # Free tier: 1 req per 15s

    def get_status(self) -> dict:
        masked_key = (
            self.write_key[:4] + "****" + self.write_key[-4:]
            if len(self.write_key) > 8
            else "****"
        )
        return {
            "channel_id": self.channel_id,
            "api_key_masked": masked_key,
            "upload_interval": UPLOAD_INTERVAL,
            "total_uploads": self.total_uploads,
            "last_upload": self.last_upload,
            "is_connected": self.is_configured,
        }

    def get_embed_url(self) -> str:
        if self.channel_id:
            return f"https://thingspeak.com/channels/{self.channel_id}/charts/1?bgcolor=%230a0f1e&color=%2300d4ff&dynamic=true&results=60&type=line&update=15"
        return ""
