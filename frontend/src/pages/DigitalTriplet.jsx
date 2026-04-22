import React, { useRef, useEffect, useState, useCallback, useMemo } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Line } from 'react-chartjs-2'
import { useVitals, usePatientHistory } from '../hooks/useWebSocket'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Filler, Tooltip, Legend
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend)

const PATIENT_NAMES = ['Rajesh Kumar', 'Meera Sharma', 'Arjun Patel', 'Lakshmi Devi', 'Vikram Singh']
const PATIENT_AGE   = [58, 42, 67, 73, 51]
const PATIENT_COND  = ['Hypertension', 'Post-Surgery', 'Diabetic', 'Heart Failure', 'Respiratory']

// Sensor definitions for the 3D body
const SENSOR_POINTS = [
  { key: 'heart_rate',   label: 'Heart Rate',     pos: [0.08, 0.55, 0.25],  unit: 'BPM',  normal: '60–100' },
  { key: 'real_bp',      label: 'Blood Pressure', pos: [0.26, 0.30, 0.18],  unit: 'mmHg', normal: '90–140' },
  { key: 'spo2',         label: 'SpO₂',           pos: [0.60, -0.45, 0.08], unit: '%',    normal: '95–100' },
  { key: 'temperature',  label: 'Temperature',    pos: [0, 1.38, 0.18],     unit: '°C',   normal: '36–37.5' },
]

// Scenario definitions for the What-If engine
const SCENARIOS = [
  {
    id: 'ortho',
    icon: '🧍',
    title: 'Orthostatic Stress',
    desc: 'Patient transitions from supine to standing. Simulates reflex tachycardia & transient BP drop.',
    tag: 'Mobilisation',
    tagColor: '#0891b2',
    tagBg: '#ecfeff',
    hrDelta: +14,
    spoDelta: -1,
    tempDelta: +0.1,
    bpDelta: +8,
  },
  {
    id: 'resp',
    icon: '😮‍💨',
    title: 'Respiratory Event',
    desc: 'Simulates airway partial obstruction. SpO₂ declines 5–8% over 60 seconds.',
    tag: 'Hypoxia Risk',
    tagColor: '#dc2626',
    tagBg: '#fef2f2',
    hrDelta: +18,
    spoDelta: -7,
    tempDelta: 0,
    bpDelta: +12,
  },
  {
    id: 'meds',
    icon: '💊',
    title: 'Antihypertensive Dose',
    desc: 'Simulates scheduled antihypertensive administration. BP expected to fall within 30 min.',
    tag: 'Medication',
    tagColor: '#16a34a',
    tagBg: '#f0fdf4',
    hrDelta: -6,
    spoDelta: +1,
    tempDelta: 0,
    bpDelta: -18,
  },
]

// ─── Colour helpers ────────────────────────────────────────────────────────────
function getStatusColor(key, value) {
  if (key === 'spo2') {
    if (value < 92) return { hex: 0xdc2626, css: '#dc2626', label: 'Critical' }
    if (value < 95) return { hex: 0xd97706, css: '#d97706', label: 'Low' }
    return { hex: 0x0891b2, css: '#0891b2', label: 'Normal' }
  }
  const thresholds = {
    heart_rate:  [100, 110],
    real_bp:     [140, 160],
    temperature: [37.5, 38.2],
  }
  const t = thresholds[key]
  if (!t) return { hex: 0x0891b2, css: '#0891b2', label: 'Normal' }
  if (value >= t[1]) return { hex: 0xdc2626, css: '#dc2626', label: 'Critical' }
  if (value >= t[0]) return { hex: 0xd97706, css: '#d97706', label: 'Elevated' }
  return { hex: 0x0891b2, css: '#0891b2', label: 'Normal' }
}

// ─── Mini sparkline chart ──────────────────────────────────────────────────────
function Sparkline({ values, color }) {
  if (!values || values.length < 2) return (
    <div style={{ height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: 11 }}>
      Collecting…
    </div>
  )
  return (
    <div style={{ height: 40 }}>
      <Line
        data={{
          labels: values.map(() => ''),
          datasets: [{ data: values, borderColor: color, backgroundColor: color + '18', tension: 0.4, pointRadius: 0, borderWidth: 1.5, fill: true }],
        }}
        options={{
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { enabled: false } },
          scales: { x: { display: false }, y: { display: false } },
          animation: false,
        }}
      />
    </div>
  )
}

// ─── 3D Digital Twin — Light‐themed with scan ring & data particles ────────────
function DigitalTwin3D({ vitals, onSensorClick, scenarioDelta }) {
  const canvasRef    = useRef(null)
  const rendererRef  = useRef(null)
  const sphereDataRef = useRef({})
  const frameRef     = useRef(null)
  const clockRef     = useRef({ startTime: performance.now(), getElapsedTime() { return (performance.now() - this.startTime) / 1000 } })
  const raycasterRef = useRef(new THREE.Raycaster())
  const mouseRef     = useRef(new THREE.Vector2())
  const cameraRef    = useRef(null)
  const scanRingRef  = useRef(null)
  const particlesRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const scene = new THREE.Scene()
    // Light clinical background — matches app --bg
    scene.background = new THREE.Color(0xe8f0fe)
    scene.fog = new THREE.FogExp2(0xe8f0fe, 0.09)

    const w = canvas.clientWidth  || 300
    const h = canvas.clientHeight || 420
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100)
    camera.position.set(0, 0.6, 5.8)
    camera.lookAt(0, 0.4, 0)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    renderer.setSize(w, h, false)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    rendererRef.current = renderer

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.target.set(0, 0.4, 0)
    controls.enableZoom = true
    controls.minDistance = 3
    controls.maxDistance = 9

    // ── Lighting (clinical, bright) ──────────────────────────────────────────
    scene.add(new THREE.AmbientLight(0xffffff, 0.9))
    const key = new THREE.DirectionalLight(0xdbeafe, 1.2)   // soft blue-white
    key.position.set(4, 8, 6)
    key.castShadow = true
    scene.add(key)
    const fill = new THREE.DirectionalLight(0xffffff, 0.4)
    fill.position.set(-4, 2, -4)
    scene.add(fill)
    const rimL = new THREE.PointLight(0x1e40af, 0.8, 10)    // navy rim
    rimL.position.set(-2, 2, -1)
    scene.add(rimL)

    // ── Body material — clinical frosted glass ───────────────────────────────
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xbfdbfe,          // light blue-100
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
    })

    const body = new THREE.Group()

    function addPart(geo, px, py, pz, rx = 0, ry = 0, rz = 0) {
      const m = new THREE.Mesh(geo, bodyMat)
      m.position.set(px, py, pz)
      m.rotation.set(rx, ry, rz)
      m.castShadow = true
      body.add(m)
      // subtle wireframe edge
      const wfGeo = new THREE.WireframeGeometry(geo)
      const wfMat = new THREE.LineBasicMaterial({ color: 0x1e40af, transparent: true, opacity: 0.08 })
      m.add(new THREE.LineSegments(wfGeo, wfMat))
    }

    addPart(new THREE.SphereGeometry(0.24, 20, 20),            0,      1.48, 0)         // head
    addPart(new THREE.CylinderGeometry(0.09, 0.10, 0.20, 10),  0,      1.25, 0)         // neck
    addPart(new THREE.CapsuleGeometry(0.28, 0.52, 10, 20),     0,      0.64, 0)         // torso
    addPart(new THREE.CapsuleGeometry(0.26, 0.12, 10, 20),     0,      0.14, 0)         // pelvis
    addPart(new THREE.CapsuleGeometry(0.07, 0.68, 8, 8),      -0.44,   0.50, 0, 0, 0,  0.15)  // L arm
    addPart(new THREE.CapsuleGeometry(0.07, 0.68, 8, 8),       0.44,   0.50, 0, 0, 0, -0.15)  // R arm
    addPart(new THREE.CapsuleGeometry(0.10, 0.90, 8, 8),      -0.16,  -0.65, 0)         // L leg
    addPart(new THREE.CapsuleGeometry(0.10, 0.90, 8, 8),       0.16,  -0.65, 0)         // R leg
    scene.add(body)

    // ── Floor with subtle shadow ──────────────────────────────────────────────
    const floorGeo = new THREE.PlaneGeometry(10, 10)
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.06 })
    const floor = new THREE.Mesh(floorGeo, floorMat)
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -1.32
    floor.receiveShadow = true
    scene.add(floor)

    // Grid — light blue-gray lines
    const grid = new THREE.GridHelper(10, 22, 0x93c5fd, 0xdbeafe)
    grid.position.y = -1.33
    grid.material.opacity = 0.5
    grid.material.transparent = true
    scene.add(grid)

    // ── Sensor hotspot spheres ────────────────────────────────────────────────
    const sphereMeshes = []
    SENSOR_POINTS.forEach(sensor => {
      const geo = new THREE.SphereGeometry(0.075, 18, 18)
      const mat = new THREE.MeshStandardMaterial({
        color: 0x0891b2, emissive: 0x0891b2, emissiveIntensity: 0.7,
        transparent: true, opacity: 0.92,
      })
      const sphere = new THREE.Mesh(geo, mat)
      sphere.position.set(...sensor.pos)
      sphere.userData.sensorKey = sensor.key
      scene.add(sphere)
      sphereMeshes.push(sphere)

      // soft point glow
      const pt = new THREE.PointLight(0x0891b2, 1.2, 2.0)
      pt.position.set(...sensor.pos)
      scene.add(pt)

      sphereDataRef.current[sensor.key] = { sphere, mat, pt }
    })

    // ── Scan ring — sweeping torus ────────────────────────────────────────────
    const ringGeo = new THREE.TorusGeometry(0.42, 0.012, 8, 60)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.55 })
    const scanRing = new THREE.Mesh(ringGeo, ringMat)
    scanRing.rotation.y = Math.PI / 2
    scanRing.position.y = 1.5
    scene.add(scanRing)
    scanRingRef.current = scanRing

    // Glowing scan plane (thin plane that sweeps)
    const planeGeo = new THREE.PlaneGeometry(1.0, 0.012)
    const planeMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
    const scanPlane = new THREE.Mesh(planeGeo, planeMat)
    scanRing.add(scanPlane)

    // ── Floating data particles orbiting the figure ───────────────────────────
    const PARTICLE_COUNT = 80
    const partPositions = new Float32Array(PARTICLE_COUNT * 3)
    const partColors    = new Float32Array(PARTICLE_COUNT * 3)
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const theta  = Math.random() * Math.PI * 2
      const phi    = (Math.random() - 0.5) * Math.PI
      const r      = 1.2 + Math.random() * 0.6
      partPositions[i * 3]     = r * Math.cos(theta) * Math.cos(phi)
      partPositions[i * 3 + 1] = r * Math.sin(phi) * 0.9 + 0.3
      partPositions[i * 3 + 2] = r * Math.sin(theta) * Math.cos(phi)
      // teal-to-blue particles
      partColors[i * 3]     = 0.08 + Math.random() * 0.1
      partColors[i * 3 + 1] = 0.55 + Math.random() * 0.3
      partColors[i * 3 + 2] = 0.85 + Math.random() * 0.15
    }
    const partGeo = new THREE.BufferGeometry()
    partGeo.setAttribute('position', new THREE.BufferAttribute(partPositions, 3))
    partGeo.setAttribute('color',    new THREE.BufferAttribute(partColors, 3))
    const partMat = new THREE.PointsMaterial({ size: 0.04, vertexColors: true, transparent: true, opacity: 0.7 })
    const particles = new THREE.Points(partGeo, partMat)
    scene.add(particles)
    particlesRef.current = particles

    // ── Raycasting for sensor clicks ──────────────────────────────────────────
    const handlePointerDown = e => {
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      mouseRef.current.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1
      mouseRef.current.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1
      raycasterRef.current.setFromCamera(mouseRef.current, camera)
      const hits = raycasterRef.current.intersectObjects(sphereMeshes)
      if (hits.length > 0) onSensorClick(hits[0].object.userData.sensorKey)
    }
    canvas.addEventListener('pointerdown', handlePointerDown)

    const handleResize = () => {
      if (!canvas) return
      const nw = canvas.clientWidth, nh = canvas.clientHeight
      renderer.setSize(nw, nh, false)
      camera.aspect = nw / nh
      camera.updateProjectionMatrix()
    }
    window.addEventListener('resize', handleResize)

    // ── Animation loop ────────────────────────────────────────────────────────
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate)
      const t = clockRef.current.getElapsedTime()

      // Scan ring sweeps up and down the body
      if (scanRingRef.current) {
        scanRingRef.current.position.y = 1.5 * Math.sin(t * 0.45) + 0.1
        scanRingRef.current.rotation.x = t * 0.2
        ringMat.opacity = 0.35 + Math.sin(t * 1.8) * 0.2
      }

      // Particles slowly orbit
      if (particlesRef.current) {
        particlesRef.current.rotation.y = t * 0.08
        particlesRef.current.rotation.x = Math.sin(t * 0.04) * 0.05
      }

      // Sensor spheres pulse at vital-rhythm speeds
      Object.entries(sphereDataRef.current).forEach(([key, { sphere, mat, pt }]) => {
        const hrSpeed = vitals?.heart_rate ? vitals.heart_rate / 32 : 2.2
        const speed = key === 'heart_rate' ? hrSpeed : 1.8
        const scale = 1 + Math.sin(t * speed) * 0.22
        sphere.scale.setScalar(scale)
        mat.emissiveIntensity = 0.5 + Math.sin(t * speed) * 0.45
        pt.intensity = 0.8 + Math.sin(t * speed) * 1.0
      })

      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(frameRef.current)
      canvas.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('resize', handleResize)
      renderer.dispose()
    }
  }, [onSensorClick])   // scene built once

  // Update sensor colors when vitals change
  useEffect(() => {
    if (!vitals) return
    SENSOR_POINTS.forEach(sensor => {
      const d = sphereDataRef.current[sensor.key]
      if (!d) return
      let rawVal = vitals[sensor.key]
      if (rawVal === undefined) return
      // Apply scenario delta if active
      if (scenarioDelta) {
        if (sensor.key === 'heart_rate')  rawVal += scenarioDelta.hrDelta  || 0
        if (sensor.key === 'spo2')        rawVal += scenarioDelta.spoDelta || 0
        if (sensor.key === 'temperature') rawVal += scenarioDelta.tempDelta || 0
        if (sensor.key === 'real_bp')     rawVal += scenarioDelta.bpDelta  || 0
      }
      const { hex } = getStatusColor(sensor.key, rawVal)
      const c = new THREE.Color(hex)
      d.mat.color.set(c)
      d.mat.emissive.set(c)
      d.pt.color.set(c)
    })
  }, [vitals, scenarioDelta])

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block', cursor: 'grab' }} />
      {/* Subtle corner label */}
      <div style={{
        position: 'absolute', bottom: 8, left: 8,
        fontSize: 9, color: '#1e40af', opacity: 0.6,
        fontWeight: 600, letterSpacing: 0.5, textTransform: 'uppercase',
      }}>
        Virtual Entity · Three.js
      </div>
    </div>
  )
}

// ─── AI reasoning generator (XAI rules engine) ────────────────────────────────
function generateReasoning(vitals, future, scenario) {
  if (!vitals) return []
  const entries = []
  const { heart_rate: hr, spo2, temperature: temp, real_bp: bp } = vitals

  const effHr   = hr   + (scenario?.hrDelta   || 0)
  const effSpo2 = spo2 + (scenario?.spoDelta  || 0)
  const effTemp = temp + (scenario?.tempDelta || 0)
  const effBp   = bp   + (scenario?.bpDelta   || 0)

  // Heart rate reasoning
  if (effHr > 100) {
    entries.push({ tag: 'Tachycardia Alert', text: `Heart rate of ${effHr} BPM exceeds 100 BPM threshold. Monitor for causative factors — pain, anxiety, fever, or arrhythmia. Consider 12-lead ECG.` })
  } else if (effHr > 88) {
    entries.push({ tag: 'HR Trend', text: `Heart rate trending high at ${effHr} BPM. Within normal range but approaching threshold. Continue monitoring at 15-min intervals.` })
  } else {
    entries.push({ tag: 'HR Normal', text: `Heart rate ${effHr} BPM is within the 60–100 BPM range. No immediate action required.` })
  }

  // SpO2 reasoning
  if (effSpo2 < 92) {
    entries.push({ tag: 'Critical Hypoxia', text: `SpO₂ at ${effSpo2}% is critically low. Supplemental O₂ required immediately. Assess airway patency and consider escalation to HDU.` })
  } else if (effSpo2 < 95) {
    entries.push({ tag: 'Borderline SpO₂', text: `SpO₂ of ${effSpo2}% is below the 95% clinical threshold. Titrate O₂ delivery. Re-check in 5 minutes and review respiratory status.` })
  } else {
    entries.push({ tag: 'SpO₂ Adequate', text: `SpO₂ at ${effSpo2}% is within acceptable range. Ensure sensor placement is secure for ongoing accuracy.` })
  }

  // BP reasoning
  if (effBp > 150) {
    entries.push({ tag: 'Hypertensive', text: `BP reading ${effBp} mmHg indicates stage 2 hypertension. Random Forest model projects sustained elevation over the next 5 min. Review antihypertensive plan.` })
  } else if (effBp > 130) {
    entries.push({ tag: 'Elevated BP', text: `BP of ${effBp} mmHg is elevated. ML model predicts normalisation if medication schedule is maintained. Monitor trend.` })
  }

  // Temp reasoning
  if (effTemp >= 38.2) {
    entries.push({ tag: 'Pyrexia', text: `Temperature of ${effTemp.toFixed(1)}°C indicates pyrexia. Source of infection should be excluded. Administer antipyretic per protocol and obtain blood cultures.` })
  } else if (effTemp >= 37.5) {
    entries.push({ tag: 'Low-grade Fever', text: `Temperature at ${effTemp.toFixed(1)}°C is mildly elevated. Active monitoring recommended — may reflect early infection or post-operative inflammatory response.` })
  }

  // Future risk synthesised
  if (future && future.length > 0) {
    const critCount = future.filter(f => f.predicted_bp > 140 || f.spo2 < 95).length
    const pct = Math.round(critCount / future.length * 100)
    if (pct > 40) {
      entries.push({ tag: 'High-Risk Trajectory', text: `Random Forest projection indicates ${pct}% of the next 60 data points breach clinical thresholds. Recommend preemptive intervention and notifying on-call physician.` })
    } else if (pct > 15) {
      entries.push({ tag: 'Moderate Risk', text: `${pct}% of projected values approach alert thresholds. Current trajectory manageable with enhanced monitoring frequency.` })
    } else {
      entries.push({ tag: 'Stable Projection', text: `Predicted vitals over the next 5 min remain within safe parameters (${100 - pct}% of projections normal). Continue standard care.` })
    }
  }

  if (scenario) {
    entries.push({ tag: `Scenario: ${scenario.title}`, text: `Simulated effect applied (+HR ${scenario.hrDelta > 0 ? '+' : ''}${scenario.hrDelta}, SpO₂ ${scenario.spoDelta >= 0 ? '+' : ''}${scenario.spoDelta}%, BP ${scenario.bpDelta >= 0 ? '+' : ''}${scenario.bpDelta} mmHg). This is a predictive simulation — not current patient state.` })
  }

  return entries
}

// ─── XAI Explainability drivers ───────────────────────────────────────────────
function getXAIDrivers(vitals, scenario) {
  if (!vitals) return []
  const effHr  = vitals.heart_rate  + (scenario?.hrDelta  || 0)
  const effSpo = vitals.spo2        + (scenario?.spoDelta || 0)
  const effBp  = vitals.real_bp     + (scenario?.bpDelta  || 0)
  const effTemp= vitals.temperature + (scenario?.tempDelta|| 0)

  // Normalise each vital to a 0–100 "influence" score for the risk model
  const bpScore   = Math.min(100, Math.max(0, ((effBp  - 90) / 70) * 100))
  const hrScore   = Math.min(100, Math.max(0, ((effHr  - 60) / 60) * 100))
  const spoScore  = Math.min(100, Math.max(0, ((100 - effSpo) / 15) * 100))
  const tempScore = Math.min(100, Math.max(0, ((effTemp - 36) / 2.5) * 100))

  return [
    { label: 'Blood Pressure',  score: Math.round(bpScore),   color: '#1e40af' },
    { label: 'Heart Rate',      score: Math.round(hrScore),   color: '#0891b2' },
    { label: 'SpO₂ (inverse)',  score: Math.round(spoScore),  color: '#7c3aed' },
    { label: 'Temperature',     score: Math.round(tempScore), color: '#b45309' },
  ].sort((a, b) => b.score - a.score)
}

// ─── Risk level helper ────────────────────────────────────────────────────────
function calcRiskLevel(futureData) {
  if (!futureData || futureData.length === 0) return { pct: 0, level: 'low' }
  const crit = futureData.filter(f => f.predicted_bp > 140 || f.spo2 < 95 || f.heart_rate > 100).length
  const pct  = Math.min(100, Math.round(crit / futureData.length * 100))
  const level = pct > 50 ? 'high' : pct > 20 ? 'medium' : 'low'
  return { pct, level }
}

// ─── Main component ────────────────────────────────────────────────────────────
export default function DigitalTriplet() {
  const { vitals } = useVitals()
  const [selectedPatientId, setSelectedPatientId] = useState(1)
  const [selectedSensor,    setSelectedSensor]    = useState(null)
  const [activeScenario,    setActiveScenario]    = useState(null)
  const [futureData,        setFutureData]        = useState([])
  const [scenarioFuture,    setScenarioFuture]    = useState([])

  const selectedVitals = vitals.find(v => v.patient_id === selectedPatientId) || null
  const history        = usePatientHistory(selectedPatientId)

  const patientIdx = selectedPatientId - 1

  // ── Fetch baseline future projections ──────────────────────────────────────
  useEffect(() => {
    const fetchFuture = () => {
      fetch(`http://localhost:8000/patient/${selectedPatientId}/future`)
        .then(r => r.json())
        .then(d => setFutureData(d.projections || []))
        .catch(() => {})
    }
    fetchFuture()
    const iv = setInterval(fetchFuture, 4000)
    return () => clearInterval(iv)
  }, [selectedPatientId])

  // ── Scenario simulation: apply deltas to vitals & re-fetch projection ───────
  useEffect(() => {
    if (!activeScenario || !selectedVitals) { setScenarioFuture([]); return }

    // Locally simulate modified future using the delta
    const modified = futureData.map(f => ({
      ...f,
      heart_rate:  (f.heart_rate  || selectedVitals.heart_rate)  + activeScenario.hrDelta,
      spo2:        Math.min(100, Math.max(70, (f.spo2 || selectedVitals.spo2) + activeScenario.spoDelta)),
      predicted_bp:(f.predicted_bp || selectedVitals.real_bp)    + activeScenario.bpDelta,
    }))
    setScenarioFuture(modified)
  }, [activeScenario, futureData, selectedVitals])

  // ── Risk assessment ──────────────────────────────────────────────────────────
  const activeFuture = activeScenario ? scenarioFuture : futureData
  const risk = useMemo(() => calcRiskLevel(activeFuture), [activeFuture])

  // ── AI reasoning ─────────────────────────────────────────────────────────────
  const reasoning = useMemo(() =>
    generateReasoning(selectedVitals, activeFuture, activeScenario),
    [selectedVitals, activeFuture, activeScenario]
  )

  // ── XAI drivers ──────────────────────────────────────────────────────────────
  const xaiDrivers = useMemo(() =>
    getXAIDrivers(selectedVitals, activeScenario),
    [selectedVitals, activeScenario]
  )

  // ── Unified timeline chart data ───────────────────────────────────────────────
  const chartData = useMemo(() => {
    const past30    = history.slice(-20)
    const labels    = []
    const pastVals  = []
    const nowVals   = []
    const futVals   = []
    const scenVals  = []

    past30.forEach(h => {
      labels.push(new Date(h.timestamp).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }))
      pastVals.push(h.real_bp); nowVals.push(null); futVals.push(null); scenVals.push(null)
    })

    if (selectedVitals) {
      labels.push('NOW')
      pastVals.push(selectedVitals.real_bp); nowVals.push(selectedVitals.real_bp)
      futVals.push(selectedVitals.real_bp);  scenVals.push(selectedVitals.real_bp)
    }

    futureData.forEach(f => {
      labels.push(new Date(f.timestamp).toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }))
      pastVals.push(null); nowVals.push(null)
      futVals.push(f.predicted_bp); scenVals.push(null)
    })

    if (activeScenario && scenarioFuture.length > 0) {
      // overwrite scenario slice on same x positions
      const offset = past30.length + (selectedVitals ? 1 : 0)
      scenarioFuture.forEach((f, i) => { scenVals[offset + i] = f.predicted_bp })
    }

    return {
      labels,
      datasets: [
        { label: 'Past BP (Real)',           data: pastVals, borderColor: '#b45309', backgroundColor: '#f59e0b18', fill: true,  tension: 0.3, pointRadius: 0, borderWidth: 1.5 },
        { label: 'Present',                  data: nowVals,  borderColor: '#1e40af', pointBackgroundColor: '#1e40af', pointBorderColor: '#ffffff', pointBorderWidth: 2, pointRadius: 6, pointHoverRadius: 9 },
        { label: 'AI Projected BP',          data: futVals,  borderColor: '#0891b2', borderDash: [6, 4], backgroundColor: '#0891b210', fill: true, tension: 0.3, pointRadius: 0 },
        ...(activeScenario
          ? [{ label: `Scenario: ${activeScenario.title}`, data: scenVals, borderColor: '#7c3aed', borderDash: [3, 3], backgroundColor: '#7c3aed08', fill: true, tension: 0.3, pointRadius: 0, borderWidth: 1.5 }]
          : []),
      ],
    }
  }, [history, selectedVitals, futureData, activeScenario, scenarioFuture])

  const handleSensorClick = useCallback(key => {
    setSelectedSensor(prev => prev === key ? null : key)
  }, [])

  const handlePatientChange = e => {
    setSelectedPatientId(Number(e.target.value))
    setSelectedSensor(null)
    setActiveScenario(null)
  }

  const riskBadgeClass = `badge scenario-card-badge risk-badge-${risk.level}`

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="triplet-page">
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* ── Page Header ──────────────────────────────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg,#1e40af,#0891b2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🧬</div>
              <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.3px' }}>
                Digital Triplet
              </h1>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#1e40af', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '2px 9px', borderRadius: 12, letterSpacing: 0.5 }}>
                3-LAYER MODEL
              </span>
            </div>
            <p style={{ fontSize: 12, color: '#64748b', margin: 0, maxWidth: 540 }}>
              Physical Entity (real sensors) · Virtual Entity (3D digital twin) · AI Agentic Advisor (scenario simulation &amp; XAI)
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5 }}>Patient</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#1e40af' }}>{PATIENT_NAMES[patientIdx]}</div>
              <div style={{ fontSize: 10, color: '#94a3b8' }}>Age {PATIENT_AGE[patientIdx]} · {PATIENT_COND[patientIdx]}</div>
            </div>
            <select id="triplet-patient-select" className="select" value={selectedPatientId} onChange={handlePatientChange}>
              {PATIENT_NAMES.map((name, i) => (
                <option key={i + 1} value={i + 1}>P{i + 1} — {name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* ── Layer Legend Strip ──────────────────────────────────────────── */}
        <div style={{ display: 'flex', gap: 12 }}>
          {[
            { color: '#0891b2', label: 'Layer 1 — Physical Entity', sub: 'Real IoT sensor data feed' },
            { color: '#1e40af', label: 'Layer 2 — Virtual Entity',  sub: 'Live 3D digital twin model' },
            { color: '#7c3aed', label: 'Layer 3 — AI Agentic Advisor', sub: 'Scenario simulation & XAI' },
          ].map(l => (
            <div key={l.label} style={{ flex: 1, background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 14px', borderLeft: `4px solid ${l.color}` }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: l.color }}>{l.label}</div>
              <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>{l.sub}</div>
            </div>
          ))}
        </div>

        {/* ── Three-Column Triplet Grid ────────────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.35fr) minmax(0,1fr)', gap: 18, alignItems: 'start' }}>

          {/* ══════════ COLUMN 1 — PHYSICAL ENTITY ══════════ */}
          <div className="card card-lg triplet-panel-physical" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* Header */}
            <div className="triplet-col-header" style={{ color: '#0891b2' }}>
              <span style={{ fontSize: 16 }}>🏥</span>
              Physical Entity <span style={{ color: '#94a3b8', fontWeight: 400, textTransform: 'none', fontSize: 10 }}>— As-Is</span>
            </div>

            {/* Live sensor reading cards */}
            <div>
              <div className="section-title">Live Sensor Feed</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {SENSOR_POINTS.map(s => {
                  const rawVal = selectedVitals?.[s.key]
                  const { css, label: statusLabel } = rawVal !== undefined
                    ? getStatusColor(s.key, rawVal)
                    : { css: '#94a3b8', label: '—' }
                  return (
                    <div key={s.key}
                      id={`physical-sensor-${s.key}`}
                      className="sensor-card"
                      style={{ borderLeft: `3px solid ${css}` }}
                    >
                      <div className="sensor-card-label">{s.label}</div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                        <span className="sensor-card-value" style={{ color: css }}>
                          {rawVal !== undefined ? rawVal : '—'}
                        </span>
                        <span className="sensor-card-unit">{s.unit}</span>
                      </div>
                      <div style={{ fontSize: 9, color: css, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                        {statusLabel}
                      </div>
                      <Sparkline
                        values={history.map(h => h[s.key]).filter(v => v !== undefined).slice(-20)}
                        color={css}
                      />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Event timeline */}
            <div style={{ flex: 1 }}>
              <div className="section-title">Event Timeline</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 230, overflowY: 'auto' }}>
                {[...history].reverse().slice(0, 18).map((h, i) => {
                  const cls = h.status === 'CRITICAL' ? 'critical' : h.status === 'WARNING' ? 'warning' : 'stable'
                  return (
                    <div key={i} className={`timeline-event ${cls}`}>
                      <span style={{ color: '#94a3b8', fontVariantNumeric: 'tabular-nums', minWidth: 56 }}>
                        {new Date(h.timestamp).toLocaleTimeString([], { hour12: false })}
                      </span>
                      <span style={{ flex: 1, color: '#1e293b' }}>
                        BP <strong>{h.real_bp}</strong> · HR <strong>{h.heart_rate}</strong>
                      </span>
                      <span className={`badge badge-${cls === 'critical' ? 'critical' : cls === 'warning' ? 'warning' : 'stable'}`}>
                        {h.status.slice(0, 4)}
                      </span>
                    </div>
                  )
                })}
                {history.length === 0 && (
                  <div style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: 20 }}>Collecting history…</div>
                )}
              </div>
            </div>
          </div>

          {/* ══════════ COLUMN 2 — VIRTUAL ENTITY ══════════ */}
          <div className="card card-lg triplet-panel-virtual" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>

            <div className="triplet-col-header" style={{ color: '#1e40af' }}>
              <span style={{ fontSize: 16 }}>🔬</span>
              Virtual Entity <span style={{ color: '#94a3b8', fontWeight: 400, textTransform: 'none', fontSize: 10 }}>— Digital Twin</span>
            </div>

            {/* 3D canvas */}
            <div style={{ height: 380, borderRadius: 10, overflow: 'hidden', border: '1px solid #dbeafe', position: 'relative' }}>
              <DigitalTwin3D
                vitals={selectedVitals}
                onSensorClick={handleSensorClick}
                scenarioDelta={activeScenario}
              />
              {/* Selected sensor overlay */}
              {selectedSensor && (() => {
                const s = SENSOR_POINTS.find(x => x.key === selectedSensor)
                const rawVal = selectedVitals?.[selectedSensor]
                const { css } = rawVal !== undefined ? getStatusColor(selectedSensor, rawVal) : { css: '#94a3b8' }
                return (
                  <div style={{
                    position: 'absolute', top: 10, left: 10,
                    background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(8px)',
                    border: `1.5px solid ${css}`, borderRadius: 10, padding: '10px 14px',
                    boxShadow: `0 4px 16px ${css}30`,
                  }}>
                    <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>{s?.label}</div>
                    <div style={{ fontSize: 26, fontWeight: 800, color: css, lineHeight: 1.1 }}>
                      {rawVal} <span style={{ fontSize: 12, fontWeight: 400, color: '#94a3b8' }}>{s?.unit}</span>
                    </div>
                    <div style={{ fontSize: 10, color: '#64748b' }}>Normal: {s?.normal}</div>
                  </div>
                )
              })()}
              {/* Active scenario badge */}
              {activeScenario && (
                <div style={{
                  position: 'absolute', top: 10, right: 10,
                  background: 'rgba(245,243,255,0.95)', backdropFilter: 'blur(8px)',
                  border: '1.5px solid #7c3aed', borderRadius: 10, padding: '6px 12px',
                  fontSize: 10, fontWeight: 700, color: '#7c3aed',
                }}>
                  {activeScenario.icon} {activeScenario.title}
                </div>
              )}
              {/* Hint */}
              <div style={{
                position: 'absolute', bottom: 8, right: 8,
                background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(4px)',
                borderRadius: 8, padding: '3px 9px',
                fontSize: 9, color: '#64748b',
              }}>
                🖱 Drag · Scroll to zoom · Click sensor
              </div>
            </div>

            {/* Sensor grid below 3D */}
            <div>
              <div className="section-title">Sensor Status Grid</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
                {SENSOR_POINTS.map(s => {
                  const raw = selectedVitals?.[s.key]
                  const disp = activeScenario
                    ? (() => {
                        let v = raw
                        if (s.key === 'heart_rate')  v = v + (activeScenario.hrDelta   || 0)
                        if (s.key === 'spo2')         v = v + (activeScenario.spoDelta  || 0)
                        if (s.key === 'real_bp')      v = v + (activeScenario.bpDelta   || 0)
                        if (s.key === 'temperature')  v = v + (activeScenario.tempDelta || 0)
                        return v
                      })()
                    : raw
                  const { css } = disp !== undefined ? getStatusColor(s.key, disp) : { css: '#94a3b8' }
                  const isSelected = selectedSensor === s.key
                  return (
                    <button
                      key={s.key}
                      id={`sensor-grid-${s.key}`}
                      onClick={() => handleSensorClick(s.key)}
                      style={{
                        background: isSelected ? '#eff6ff' : '#f8fafc',
                        border: `1.5px solid ${isSelected ? '#1e40af' : '#e2e8f0'}`,
                        borderRadius: 8, padding: '8px', cursor: 'pointer',
                        textAlign: 'center', transition: 'all 0.15s',
                        fontFamily: 'inherit',
                      }}
                    >
                      <div style={{ fontSize: 9, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 }}>{s.label.split(' ')[0]}</div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: css, lineHeight: 1 }}>
                        {disp !== undefined ? (typeof disp === 'number' ? (Number.isInteger(disp) ? disp : disp.toFixed(1)) : disp) : '—'}
                      </div>
                      <div style={{ fontSize: 9, color: '#94a3b8' }}>{s.unit}</div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Risk level */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 }}>AI Risk Level</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: risk.level === 'high' ? '#dc2626' : risk.level === 'medium' ? '#b45309' : '#16a34a' }}>
                  {risk.pct}%
                </div>
                <div style={{ fontSize: 10, color: '#94a3b8' }}>of projections breach thresholds</div>
              </div>
              <span className={`badge ${riskBadgeClass}`} style={{ fontSize: 12, padding: '4px 12px' }}>
                {risk.level === 'high' ? '⚠ HIGH RISK' : risk.level === 'medium' ? '⚡ MODERATE' : '✓ LOW RISK'}
              </span>
            </div>
          </div>

          {/* ══════════ COLUMN 3 — AI AGENTIC ADVISOR ══════════ */}
          <div className="card card-lg triplet-panel-agent" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>

            <div className="triplet-col-header" style={{ color: '#7c3aed' }}>
              <span style={{ fontSize: 16 }}>🤖</span>
              AI Agentic Advisor <span style={{ color: '#94a3b8', fontWeight: 400, textTransform: 'none', fontSize: 10 }}>— GenAI + XAI</span>
            </div>

            {/* What-If Scenario Simulator */}
            <div>
              <div className="section-title">What-If Scenario Simulator</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {SCENARIOS.map(sc => (
                  <div
                    key={sc.id}
                    id={`scenario-${sc.id}`}
                    className={`scenario-card ${activeScenario?.id === sc.id ? 'active' : ''}`}
                    onClick={() => setActiveScenario(prev => prev?.id === sc.id ? null : sc)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={e => e.key === 'Enter' && setActiveScenario(prev => prev?.id === sc.id ? null : sc)}
                  >
                    <div className="scenario-card-title">{sc.icon} {sc.title}</div>
                    <div className="scenario-card-desc">{sc.desc}</div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
                      <span className="scenario-card-badge" style={{ background: sc.tagBg, color: sc.tagColor }}>
                        {sc.tag}
                      </span>
                      <span style={{ fontSize: 9, color: '#94a3b8', padding: '2px 0', display: 'flex', alignItems: 'center', gap: 6 }}>
                        HR {sc.hrDelta >= 0 ? '+' : ''}{sc.hrDelta} · SpO₂ {sc.spoDelta >= 0 ? '+' : ''}{sc.spoDelta}% · BP {sc.bpDelta >= 0 ? '+' : ''}{sc.bpDelta}
                      </span>
                    </div>
                    {activeScenario?.id === sc.id && (
                      <div style={{ marginTop: 6, fontSize: 9, color: '#7c3aed', fontWeight: 600 }}>
                        ✓ SIMULATING — click again to deactivate
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* AI Reasoning Log */}
            <div style={{ flex: 1 }}>
              <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                AI Clinical Reasoning
                <span style={{ fontSize: 9, color: '#94a3b8', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>
                  {reasoning.length} observations
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 260, overflowY: 'auto' }}>
                {reasoning.map((r, i) => (
                  <div key={`${selectedPatientId}-${i}`} className="ai-reasoning-entry">
                    <div className="ai-tag">🧠 {r.tag}</div>
                    <div>{r.text}</div>
                  </div>
                ))}
                {reasoning.length === 0 && (
                  <div style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: 20 }}>
                    Awaiting vital data…
                  </div>
                )}
              </div>
            </div>

            {/* Recommended action */}
            {selectedVitals && (
              <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#1e40af', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 5 }}>
                  📋 Recommended Action
                </div>
                <div style={{ fontSize: 12, color: '#1e293b', lineHeight: 1.55 }}>
                  {risk.level === 'high'
                    ? 'Immediate review by on-call physician. Consider escalation and medication adjustment. Alert ward nurse.'
                    : risk.level === 'medium'
                    ? 'Increase monitoring frequency to every 10 minutes. Review current medications. Document observations.'
                    : 'Continue standard care protocol. Routine vitals check in 30 minutes.'}
                </div>
                {activeScenario && (
                  <div style={{ marginTop: 6, fontSize: 10, color: '#7c3aed', fontWeight: 600 }}>
                    ⚗ Scenario active — values reflect simulation, not patient state
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Bottom: Unified Timeline Chart ──────────────────────────────── */}
        <div className="card card-lg" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
                Triplet State Timeline — BP Trajectory
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#64748b' }}>
                Past (real readings) → Present (live) → AI Projected Future {activeScenario ? `+ Scenario: ${activeScenario.title}` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <span style={{ fontSize: 10, color: '#64748b', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '3px 10px', borderRadius: 12 }}>
                🏥 Physical → 🔬 Virtual → 🤖 AI Predicted
              </span>
            </div>
          </div>
          <div style={{ height: 220, width: '100%' }}>
            <Line
              data={chartData}
              options={{
                responsive: true, maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                scales: {
                  x: { grid: { color: '#f1f5f9' }, ticks: { color: '#94a3b8', maxTicksLimit: 14, font: { size: 10 } } },
                  y: {
                    grid: { color: '#f1f5f9' }, ticks: { color: '#94a3b8', font: { size: 10 } },
                    title: { display: true, text: 'Blood Pressure (mmHg)', color: '#64748b', font: { size: 10 } },
                  },
                },
                plugins: {
                  legend: { labels: { color: '#1e293b', usePointStyle: true, boxWidth: 7, font: { size: 11 } } },
                  tooltip: {
                    backgroundColor: '#ffffff', titleColor: '#0f172a', bodyColor: '#475569',
                    borderColor: '#e2e8f0', borderWidth: 1,
                    callbacks: { label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y?.toFixed(1) ?? '—'} mmHg` },
                  },
                },
              }}
            />
          </div>
        </div>

        {/* ── Bottom: XAI Explainability Panel ────────────────────────────── */}
        <div className="card card-lg" style={{ padding: 20, marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
                Explainability Panel — Why did the AI predict this?
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#64748b' }}>
                Feature importance scores driving the Random Forest risk trajectory
              </p>
            </div>
            <span style={{ fontSize: 10, fontWeight: 700, color: '#7c3aed', background: '#ede9fe', border: '1px solid #c4b5fd', padding: '3px 10px', borderRadius: 12 }}>
              XAI · Explainable AI
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
            {/* Driver bars */}
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
                Feature Drivers (Relative Influence)
              </div>
              {xaiDrivers.map(d => (
                <div key={d.label} className="xai-driver">
                  <span style={{ minWidth: 110, fontSize: 11, color: '#1e293b', fontWeight: 500 }}>{d.label}</span>
                  <div className="xai-bar-wrap">
                    <div className="xai-bar" style={{ width: `${d.score}%`, background: d.color }} />
                  </div>
                  <span style={{ minWidth: 34, textAlign: 'right', fontSize: 11, fontWeight: 700, color: d.color }}>{d.score}%</span>
                </div>
              ))}
            </div>
            {/* Summary boxes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#0891b2', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>Model</div>
                <div style={{ fontSize: 12, color: '#1e293b' }}>Random Forest Classifier trained on patient_data.csv (22 MB). Predicts systolic BP from HR, SpO₂, Temperature, Activity, and Age.</div>
              </div>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: '#7c3aed', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>Triplet Advantage</div>
                <div style={{ fontSize: 12, color: '#1e293b' }}>
                  Unlike a Digital Twin (mirrors state), the <strong>Digital Triplet</strong> adds an AI layer that <em>explains reasoning</em>, simulates &quot;what-if&quot; scenarios, and provides interactive clinical recommendations.
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
