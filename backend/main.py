import asyncio
import json
from contextlib import asynccontextmanager
from datetime import datetime
from typing import List, Set

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from ml_model import VirtualSensorModel
from simulation import PatientSimulator
from thingspeak import ThingSpeakClient

# ─── App State ────────────────────────────────────────────────────────────────
ml_model: VirtualSensorModel = None
simulator: PatientSimulator = None
ts_client: ThingSpeakClient = None
ws_clients: Set[WebSocket] = set()


@asynccontextmanager
async def lifespan(app: FastAPI):
    global ml_model, simulator, ts_client

    # Train ML model
    print("[Startup] Training Random Forest model...")
    ml_model = VirtualSensorModel()

    # Start patient simulator
    print("[Startup] Starting patient simulator...")
    simulator = PatientSimulator(ml_model)
    simulator.start()

    # Init ThingSpeak client
    ts_client = ThingSpeakClient()
    if ts_client.is_configured:
        ts_client.start_background(simulator.get_all_vitals)

    # Start WebSocket broadcast task
    asyncio.create_task(broadcast_vitals())

    yield

    simulator.stop()
    print("[Shutdown] Simulator stopped.")


app = FastAPI(title="VirtualCare Monitor API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── WebSocket Broadcast ───────────────────────────────────────────────────────
async def broadcast_vitals():
    while True:
        await asyncio.sleep(2)
        if ws_clients and simulator:
            vitals = simulator.get_all_vitals()
            message = json.dumps({"type": "vitals", "data": vitals})
            dead = set()
            for ws in list(ws_clients):
                try:
                    await ws.send_text(message)
                except Exception:
                    dead.add(ws)
            ws_clients -= dead


@app.websocket("/ws/vitals")
async def websocket_vitals(websocket: WebSocket):
    await websocket.accept()
    ws_clients.add(websocket)
    try:
        # Send initial data immediately
        vitals = simulator.get_all_vitals()
        await websocket.send_text(json.dumps({"type": "vitals", "data": vitals}))
        while True:
            # Keep connection alive
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_clients.discard(websocket)
    except Exception:
        ws_clients.discard(websocket)


# ─── REST Endpoints ────────────────────────────────────────────────────────────
@app.get("/")
async def root():
    return {"status": "VirtualCare Monitor API running", "time": datetime.utcnow().isoformat()}


@app.get("/patients")
async def get_patients():
    if not simulator:
        raise HTTPException(503, "Simulator not ready")
    return simulator.get_all_vitals()


@app.get("/patient/{patient_id}/history")
async def get_patient_history(patient_id: int):
    if not simulator:
        raise HTTPException(503, "Simulator not ready")
    if patient_id not in range(1, 6):
        raise HTTPException(404, f"Patient {patient_id} not found")
    history = simulator.get_history(patient_id)
    return {"patient_id": patient_id, "readings": history}


@app.get("/model/accuracy")
async def get_model_accuracy():
    if not ml_model:
        raise HTTPException(503, "Model not ready")
    return ml_model.get_accuracy()


@app.post("/patient/{patient_id}/critical")
async def trigger_critical(patient_id: int):
    if not simulator:
        raise HTTPException(503, "Simulator not ready")
    if patient_id not in range(1, 6):
        raise HTTPException(404, f"Patient {patient_id} not found")
    simulator.trigger_critical(patient_id)
    return {"message": f"Critical event triggered for patient {patient_id}"}


@app.get("/thingspeak/status")
async def get_thingspeak_status():
    if not ts_client:
        raise HTTPException(503, "ThingSpeak client not ready")
    return ts_client.get_status()


@app.get("/thingspeak/log")
async def get_thingspeak_log():
    if not ts_client:
        raise HTTPException(503, "ThingSpeak client not ready")
    return {"logs": ts_client.upload_log[-50:]}


@app.post("/thingspeak/sync")
async def force_thingspeak_sync():
    if not ts_client:
        raise HTTPException(503, "ThingSpeak client not ready")
    results = await ts_client.force_sync(simulator.get_all_vitals)
    return {"message": "Force sync completed", "results": results}


@app.get("/thingspeak/embed_url")
async def get_embed_url():
    if not ts_client:
        raise HTTPException(503, "ThingSpeak client not ready")
    return {"url": ts_client.get_embed_url()}
