# Smart Patient Health Monitoring System
**Complete Project Documentation for Presentation & Defense**

This document outlines the core technical architecture, datasets, and machine learning models driving the Smart Patient Health Monitoring System. You can pull sections directly from this guide for your presentation slides.

---

## 1. Project Overview & Objective
The Smart Patient Health Monitoring System is an AI-powered IoT platform designed to bridge the gap between bedside monitoring and cloud analytics. It provides hospital staff with a realtime "Digital Twin" of the ward, utilizing predictive Machine Learning to forecast patient critical events before they happen.

**Key Features:**
- 🖥️ **Interactive 3D Digital Twin** mapping physical hospital beds to the dashboard.
- 🤖 **AI Predictive Analytics** forecasting Blood Pressure spikes from secondary vitals.
- 📡 **High-Frequency WebSocket Streaming** for sub-second UI updates.
- ☁️ **ThingSpeak IoT Cloud Integration** for persistent external data logging.

---

## 2. Technology Stack

### Frontend (Client-Side)
- **Framework**: React.js configured with Vite for lightning-fast Hot Module Replacement (HMR).
- **3D Engine**: `react-three-fiber` and `three.js` to render the interactive 3D hospital room and beds.
- **Visualizations**: Custom Canvas API for rendering the live ECG waveforms, and standard CSS for the dynamic dashboard.
- **Styling**: Pure customized modern CSS (Variable-driven theming, glassmorphism, responsive CSS Grids).

### Backend (Server-Side)
- **Framework**: FastAPI (Python) – chosen for its high performance and native asynchronous support built on Starlette and Pydantic.
- **Real-time Comms**: WebSockets (`asyncio`) streaming continuous patient telemetry at high frequencies.
- **IoT Integration**: `httpx` asynchronous HTTP requests to beam aggregated data payloads up to ThingSpeak REST endpoints.

### Machine Learning
- **Core Library**: Scikit-Learn (Python).
- **Data Processing**: Pandas and NumPy.

---

## 3. Dataset & Features
The AI engine is trained on a physiological dataset mapping basic non-invasive vitals to complex cardiovascular metrics.

- **Source File**: `health_data.csv`
- **Input Features (X)**:
  - `Age`
  - `Resting_HR` (Heart Rate in BPM)
  - `SpO2` (Blood Oxygen Saturation %)
  - `Temperature` (Core body temperature in °C)
  - `Activity_Level`
- **Target Variable (y)**:
  - `Real_BP` (Systolic Blood Pressure in mmHg)

> [!TIP]
> **Why this matters for your presentation:** Highlighting the relationship between basic vitals (easy to measure) and Blood Pressure (harder to measure continuously without cuffs) proves the *value* of your AI. It acts as a "virtual sensor".

---

## 4. Machine Learning Algorithm
### Random Forest Regressor
The system utilizes a **Random Forest Regressor** to predict a patient's Blood Pressure.

**How it works in the project:**
1. **Preprocessing**: The raw dataset features are normalized and standardized using `StandardScaler` so that features with large ranges (like Age) don't overpower features with small ranges (like Body Temperature).
2. **Training Phase**: The algorithm builds a "forest" of multiple decision trees during startup. Each tree looks at a random subset of the patient data and attempts to map the relationship between HR/SpO2/Temp and Blood Pressure.
3. **Ensemble Prediction**: When the live simulation generates a new tick of patient telemetry, all decision trees vote on the predicted BP. The final AI output is the mathematical average of these trees.

**Why Random Forest?**
- Highly resilient to overfitting.
- Handles non-linear relationships well (e.g., the relationship between fever, heart rate, and cardiovascular stress).

---

## 5. System Architecture & Workflows

### The Simulation Engine (`backend/simulation.py`)
Because connecting physical hospital hardware isn't feasible for a software demo, the backend runs a **Random Walk Algorithm**.
- Instead of generating erratic, random numbers, the engine remembers the patient's *previous* state.
- Every tick, it applies a minute mathematical drift (e.g., ± 1.5 BPM). This creates incredibly realistic, smooth trends that mirror actual human physiology.

### The IoT Data Pipeline (`backend/thingspeak.py`)
1. The backend aggregates raw vital updates.
2. Every 15 seconds, a background async worker initiates an HTTP `GET` payload to ThingSpeak.
3. The system maps the data exactly to 6 cloud fields:
   - `Field 1`: Heart Rate
   - `Field 2`: SpO₂
   - `Field 3`: Temperature
   - `Field 4`: Real BP (Sensor)
   - `Field 5`: AI Predicted BP (Model)
   - `Field 6`: Patient Status (`0`=Stable, `1`=Warning, `2`=Critical)
4. The React dashboard embeds these external cloud graphs in the "Cloud Monitor" view to prove end-to-end cloud traversal.

---

## 6. Slide Structure Suggestion
If you are building your PowerPoint, we recommend this flow:
1. **Problem Statement**: Standard bedside monitors isolate data; doctors can't see trends remotely, and warnings are purely reactive.
2. **Our Solution**: A unified digital twin dashboard with predictive AI.
3. **Architecture Diagram**: Show the flow (Simulation Pipeline ➔ WebSockets ➔ React Dashboard ➔ ThingSpeak Cloud).
4. **The Machine Learning Model**: Explain the Random Forest and how it predicts BP.
5. **Live Demo / Screenshots**: Show the 3D room, the ECG canvas, and the ThingSpeak cloud monitor.
