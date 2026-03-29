from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class PatientVitals(BaseModel):
    patient_id: int
    name: str
    age: int
    heart_rate: float
    spo2: float
    temperature: float
    activity: float
    real_bp: float
    predicted_bp: float
    status: str  # STABLE | WARNING | CRITICAL
    timestamp: str


class PatientHistory(BaseModel):
    patient_id: int
    readings: List[PatientVitals]


class ModelAccuracy(BaseModel):
    rmse: float
    r2: float
    training_samples: int
    feature_importance: dict


class CriticalEvent(BaseModel):
    patient_id: int
    triggered_at: str
    vitals_snapshot: PatientVitals


class ThingSpeakLog(BaseModel):
    timestamp: str
    patient_id: int
    real_bp: float
    predicted_bp: float
    http_status: int
    success: bool


class ThingSpeakStatus(BaseModel):
    channel_id: str
    api_key_masked: str
    upload_interval: int
    total_uploads: int
    last_upload: Optional[str]
    is_connected: bool
