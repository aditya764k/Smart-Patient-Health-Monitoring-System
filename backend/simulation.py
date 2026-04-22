import threading
import time
import random
import csv
import os
from datetime import datetime
from typing import Dict, List, Optional
from ml_model import VirtualSensorModel
from motion_model import MotionStateModel

PATIENT_CONFIG = [
    {"id": 1, "name": "Rajesh Kumar", "age": 45},
    {"id": 2, "name": "Meera Sharma", "age": 62},
    {"id": 3, "name": "Arjun Patel", "age": 38},
    {"id": 4, "name": "Lakshmi Devi", "age": 71},
    {"id": 5, "name": "Vikram Singh", "age": 55},
]

CSV_FILE = os.path.join(os.path.dirname(__file__), "patient_data.csv")


def determine_status(heart_rate: float, spo2: float, real_bp: float) -> str:
    if heart_rate > 95 or spo2 < 95 or real_bp > 160:
        return "CRITICAL"
    elif heart_rate > 85 or spo2 < 97 or real_bp > 140:
        return "WARNING"
    return "STABLE"


class PatientSimulator:
    def __init__(self, model: VirtualSensorModel):
        self.model = model
        self.motion_model = MotionStateModel()
        self.vitals: Dict[int, dict] = {}
        self.history: Dict[int, List[dict]] = {p["id"]: [] for p in PATIENT_CONFIG}
        self.accel_windows = {p["id"]: {"x": [], "y": [], "z": []} for p in PATIENT_CONFIG}
        self.motion_states = {p["id"]: "RESTING" for p in PATIENT_CONFIG}
        self.fall_alerts = {p["id"]: False for p in PATIENT_CONFIG}
        self._critical_flags: Dict[int, bool] = {p["id"]: False for p in PATIENT_CONFIG}
        self._lock = threading.Lock()
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._init_csv()
        self._generate_all()  # Initial reading

    def _init_csv(self):
        if not os.path.exists(CSV_FILE):
            with open(CSV_FILE, "w", newline="") as f:
                writer = csv.writer(f)
                writer.writerow(
                    [
                        "timestamp",
                        "patient_id",
                        "name",
                        "age",
                        "heart_rate",
                        "spo2",
                        "temperature",
                        "activity",
                        "real_bp",
                        "predicted_bp",
                        "status",
                    ]
                )

    def _generate_vitals(self, patient: dict, force_critical: bool = False) -> dict:
        pid = patient["id"]
        prev = self.history.get(pid, [])
        last = prev[-1] if prev else None

        if force_critical:
            true_state = "FALL"
            hr = random.uniform(100, 120)
            spo2 = random.uniform(88, 93)
            activity = random.uniform(0, 3)
            temp = random.uniform(38.0, 39.5)
        elif last:
            activity = max(0.0, min(10.0, last["activity"] + random.uniform(-0.5, 0.5)))
            if activity >= 6:
                true_state = "ACTIVE"
            elif activity >= 3:
                true_state = "SITTING"
            else:
                true_state = "RESTING"
            hr = max(60.0, min(100.0, last["heart_rate"] + random.uniform(-1.5, 1.5)))
            spo2 = max(94.0, min(100.0, last["spo2"] + random.uniform(-0.3, 0.3)))
            temp = max(36.0, min(38.5, last["temperature"] + random.uniform(-0.05, 0.05)))
        else:
            activity = random.uniform(0, 10)
            if activity >= 6:
                true_state = "ACTIVE"
            elif activity >= 3:
                true_state = "SITTING"
            else:
                true_state = "RESTING"
            hr = random.uniform(60, 100)
            spo2 = random.uniform(94, 100)
            temp = random.uniform(36.0, 38.5)

        # Generate accelerometer reading based on true intent
        if true_state == "RESTING":
            ax, ay, az = random.normalvariate(0, 0.02), random.normalvariate(0, 0.02), random.normalvariate(1, 0.02)
        elif true_state == "SITTING":
            ax, ay, az = random.normalvariate(0.2, 0.1), random.normalvariate(0.1, 0.1), random.normalvariate(0.9, 0.1)
        elif true_state == "ACTIVE":
            ax, ay, az = random.normalvariate(0.5, 0.4), random.normalvariate(0.3, 0.4), random.normalvariate(0.8, 0.5)
        elif true_state == "FALL":
            ax, ay, az = random.normalvariate(3, 0.5), random.normalvariate(3, 0.5), random.normalvariate(0, 0.5)
        
        self.accel_windows[pid]["x"].append(ax)
        self.accel_windows[pid]["y"].append(ay)
        self.accel_windows[pid]["z"].append(az)
        
        if len(self.accel_windows[pid]["x"]) > 10:
            self.accel_windows[pid]["x"].pop(0)
            self.accel_windows[pid]["y"].pop(0)
            self.accel_windows[pid]["z"].pop(0)
            
        pred_state = self.motion_model.predict(
            self.accel_windows[pid]["x"],
            self.accel_windows[pid]["y"],
            self.accel_windows[pid]["z"]
        )
        self.motion_states[pid] = pred_state
        
        # Apply motion modifier to vitals
        real_bp_mod = 0
        if pred_state == "SITTING":
            hr += 5
            real_bp_mod = 8
            self.fall_alerts[pid] = False
        elif pred_state == "ACTIVE":
            hr += 20
            spo2 -= 2
            real_bp_mod = 15
            self.fall_alerts[pid] = False
        elif pred_state == "FALL":
            hr += 30
            real_bp_mod = 20
            self.fall_alerts[pid] = True
        else:
            self.fall_alerts[pid] = False

        age = patient["age"]
        noise = random.uniform(-5, 5)
        real_bp = 110 + (hr * 0.4) + (age * 0.3) - (activity * 0.8) + noise + real_bp_mod

        predicted_bp = self.model.predict(hr, spo2, temp, activity, age)
        status = determine_status(hr, spo2, real_bp)

        return {
            "patient_id": patient["id"],
            "name": patient["name"],
            "age": age,
            "heart_rate": round(hr, 1),
            "spo2": round(spo2, 1),
            "temperature": round(temp, 2),
            "activity": round(activity, 2),
            "real_bp": round(real_bp, 1),
            "predicted_bp": round(predicted_bp, 1),
            "status": status,
            "motion_state": pred_state,
            "accel_x": round(ax, 3),
            "accel_y": round(ay, 3),
            "accel_z": round(az, 3),
            "fall_alert": self.fall_alerts[pid],
            "timestamp": datetime.utcnow().isoformat() + "Z",
        }

    def _generate_all(self):
        with self._lock:
            for patient in PATIENT_CONFIG:
                pid = patient["id"]
                force = self._critical_flags.get(pid, False)
                vitals = self._generate_vitals(patient, force_critical=force)
                self.vitals[pid] = vitals

                # History (keep last 50)
                self.history[pid].append(vitals)
                if len(self.history[pid]) > 50:
                    self.history[pid] = self.history[pid][-50:]

                # CSV logging
                self._append_csv(vitals)

                # Reset critical flag after one reading
                if force:
                    self._critical_flags[pid] = False

    def _append_csv(self, v: dict):
        try:
            with open(CSV_FILE, "a", newline="") as f:
                writer = csv.writer(f)
                writer.writerow(
                    [
                        v["timestamp"],
                        v["patient_id"],
                        v["name"],
                        v["age"],
                        v["heart_rate"],
                        v["spo2"],
                        v["temperature"],
                        v["activity"],
                        v["real_bp"],
                        v["predicted_bp"],
                        v["status"],
                    ]
                )
        except Exception as e:
            print(f"[CSV] Error: {e}")

    def trigger_critical(self, patient_id: int):
        with self._lock:
            self._critical_flags[patient_id] = True

    def get_all_vitals(self) -> List[dict]:
        with self._lock:
            return list(self.vitals.values())

    def get_history(self, patient_id: int) -> List[dict]:
        with self._lock:
            return list(self.history.get(patient_id, []))

    def start(self):
        self._running = True
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self._thread.start()
        print("[Simulator] Started background simulation")

    def stop(self):
        self._running = False

    def _loop(self):
        while self._running:
            time.sleep(1)
            self._generate_all()
