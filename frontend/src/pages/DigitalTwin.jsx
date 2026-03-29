import { useRef, useEffect, useState, useCallback } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Line } from 'react-chartjs-2'
import { useVitals, usePatientHistory } from '../hooks/useWebSocket'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, Filler, Tooltip
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip)

const PATIENT_NAMES = ['Rajesh Kumar', 'Meera Sharma', 'Arjun Patel', 'Lakshmi Devi', 'Vikram Singh']

const SENSOR_POINTS = [
  { key: 'heart_rate', label: 'Heart Rate', pos: [0, 0.6, 0.22], unit: 'BPM', normal: '60–100' },
  { key: 'real_bp', label: 'Blood Pressure', pos: [0.22, 0.35, 0.2], unit: 'mmHg', normal: '90–140' },
  { key: 'spo2', label: 'SpO₂', pos: [0.55, -0.5, 0.1], unit: '%', normal: '95–100' },
  { key: 'temperature', label: 'Temperature', pos: [0, 1.35, 0.2], unit: '°C', normal: '36–37.5' },
]

function getSphereColor(key, value) {
  if (key === 'spo2') {
    if (value < 95) return 0xdc2626 // Red
    if (value < 97) return 0xd97706 // Amber
    return 0x16a34a // Green
  }
  const thresholds = {
    heart_rate: [85, 95],
    real_bp: [140, 160],
    temperature: [37.5, 38.2],
  }
  const t = thresholds[key]
  if (!t) return 0x16a34a
  if (value >= t[1]) return 0xdc2626
  if (value >= t[0]) return 0xd97706
  return 0x16a34a
}

function hexToCSS(hex) {
  if (hex === 0xdc2626) return '#dc2626'
  if (hex === 0xd97706) return '#d97706'
  return '#16a34a'
}

function DigitalTwin3D({ vitals, selectedSensor, onSensorClick }) {
  const canvasRef = useRef(null)
  const rendererRef = useRef(null)
  const sceneRef = useRef(null)
  const cameraRef = useRef(null)
  const controlsRef = useRef(null)
  const sphereDataRef = useRef({})
  const frameRef = useRef(null)
  const clockRef = useRef(new THREE.Clock())
  const raycasterRef = useRef(new THREE.Raycaster())
  const mouseRef = useRef(new THREE.Vector2())

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    // Scene
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xf8fafc)
    scene.fog = new THREE.Fog(0xf8fafc, 5, 20)
    sceneRef.current = scene

    // Camera
    const w = canvas.clientWidth || 600
    const h = canvas.clientHeight || 500
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100)
    camera.position.set(0, 0.5, 5.5)
    camera.lookAt(0, 0.5, 0)
    cameraRef.current = camera

    // Renderer
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    renderer.setSize(w, h, false)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    rendererRef.current = renderer

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.target.set(0, 0.3, 0)
    controls.minDistance = 2.5
    controls.maxDistance = 12
    controlsRef.current = controls

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.0))
    const dir1 = new THREE.DirectionalLight(0xffffff, 1.2)
    dir1.position.set(3, 8, 5)
    scene.add(dir1)
    const dir2 = new THREE.DirectionalLight(0xe2e8f0, 0.8)
    dir2.position.set(-4, 5, -3)
    scene.add(dir2)

    // Materials - light theme clinical look
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8, roughness: 0.6, metalness: 0.0,
      transparent: true, opacity: 0.95,
    })

    // Body group
    const body = new THREE.Group()

    function addPart(geo, px, py, pz, rx = 0, ry = 0, rz = 0) {
      const m = new THREE.Mesh(geo, skinMat)
      m.position.set(px, py, pz)
      m.rotation.set(rx, ry, rz)
      m.castShadow = true
      body.add(m)
    }

    // Organic Capsule-based Body
    // Head
    addPart(new THREE.SphereGeometry(0.24, 32, 32), 0, 1.48, 0)
    // Neck
    addPart(new THREE.CylinderGeometry(0.09, 0.1, 0.2, 16), 0, 1.25, 0)
    // Torso (chest/belly)
    addPart(new THREE.CapsuleGeometry(0.28, 0.5, 16, 32), 0, 0.65, 0)
    // Pelvis
    addPart(new THREE.CapsuleGeometry(0.26, 0.1, 16, 32), 0, 0.15, 0)
    
    // Left arm
    addPart(new THREE.CapsuleGeometry(0.07, 0.65, 12, 16), -0.44, 0.5, 0, 0, 0, 0.15)
    // Right arm
    addPart(new THREE.CapsuleGeometry(0.07, 0.65, 12, 16), 0.44, 0.5, 0, 0, 0, -0.15)
    
    // Left leg
    addPart(new THREE.CapsuleGeometry(0.1, 0.9, 12, 16), -0.15, -0.65, 0)
    // Right leg
    addPart(new THREE.CapsuleGeometry(0.1, 0.9, 12, 16), 0.15, -0.65, 0)
    
    // Feet
    addPart(new THREE.CapsuleGeometry(0.06, 0.12, 12, 16), -0.15, -1.25, 0.08, Math.PI/2, 0, 0)
    addPart(new THREE.CapsuleGeometry(0.06, 0.12, 12, 16), 0.15, -1.25, 0.08, Math.PI/2, 0, 0)

    scene.add(body)

    // Floor grid (light theme)
    const grid = new THREE.GridHelper(10, 24, 0xffffff, 0xe2e8f0)
    grid.position.y = -1.33
    scene.add(grid)

    // Sensor spheres
    const sphereMeshes = []
    SENSOR_POINTS.forEach(sensor => {
      const geo = new THREE.SphereGeometry(0.12, 20, 14) // slightly larger
      const mat = new THREE.MeshStandardMaterial({
        color: 0x16a34a, emissive: 0x16a34a, emissiveIntensity: 0.6,
        roughness: 0.2, metalness: 0.1,
        transparent: true, opacity: 0.95,
      })
      const sphere = new THREE.Mesh(geo, mat)
      sphere.position.set(...sensor.pos)
      sphere.userData.sensorKey = sensor.key
      scene.add(sphere)
      sphereMeshes.push(sphere)

      // Halo ring
      const ringGeo = new THREE.RingGeometry(0.14, 0.18, 24)
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x16a34a, side: THREE.DoubleSide,
        transparent: true, opacity: 0.4
      })
      const ring = new THREE.Mesh(ringGeo, ringMat)
      ring.position.set(...sensor.pos)
      ring.lookAt(camera.position)
      scene.add(ring)

      // Point light
      const pt = new THREE.PointLight(0x16a34a, 0.8, 2.5)
      pt.position.set(...sensor.pos)
      scene.add(pt)

      sphereDataRef.current[sensor.key] = { sphere, mat, pt, ring, ringMat }
    })

    // Click handler
    const handleClick = (e) => {
      const rect = canvas.getBoundingClientRect()
      mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycasterRef.current.setFromCamera(mouseRef.current, camera)
      const hits = raycasterRef.current.intersectObjects(sphereMeshes)
      if (hits.length > 0) {
        onSensorClick(hits[0].object.userData.sensorKey)
      }
    }
    canvas.addEventListener('click', handleClick)

    // Resize handler
    const handleResize = () => {
      if (!canvas) return
      const nw = canvas.clientWidth, nh = canvas.clientHeight
      renderer.setSize(nw, nh, false)
      camera.aspect = nw / nh
      camera.updateProjectionMatrix()
    }
    window.addEventListener('resize', handleResize)

    // Animate
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate)
      const t = clockRef.current.getElapsedTime()

      // Pulse spheres
      Object.entries(sphereDataRef.current).forEach(([key, { sphere, mat, ring }], i) => {
        const scale = 1 + Math.sin(t * 2.8 + i * 1.4) * 0.14
        sphere.scale.setScalar(scale)
        mat.emissiveIntensity = 0.45 + Math.sin(t * 2.8 + i * 1.4) * 0.25

        // Slowly rotate halo ring to always face camera
        ring.lookAt(camera.position)
        ring.scale.setScalar(scale * 0.9)
      })

      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(frameRef.current)
      canvas.removeEventListener('click', handleClick)
      window.removeEventListener('resize', handleResize)
      renderer.dispose()
    }
  }, [onSensorClick])

  // Update sphere colors from vitals
  useEffect(() => {
    if (!vitals) return
    SENSOR_POINTS.forEach(sensor => {
      const data = sphereDataRef.current[sensor.key]
      if (!data) return
      const val = vitals[sensor.key]
      if (val === undefined) return
      const hex = getSphereColor(sensor.key, val)
      const c = new THREE.Color(hex)
      data.mat.color.set(c)
      data.mat.emissive.set(c)
      data.pt.color.set(c)
      data.ring.material.color.set(c)
    })
  }, [vitals])

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', cursor: 'pointer' }}
    />
  )
}

function MiniChart({ values, color }) {
  if (!values || values.length < 2) return null
  const data = {
    labels: values.map(() => ''),
    datasets: [{
      data: values,
      borderColor: color,
      backgroundColor: color + '20',
      tension: 0.4,
      pointRadius: 0,
      borderWidth: 2,
      fill: true,
    }]
  }
  return (
    <div style={{ height: 55, marginTop: 8 }}>
      <Line data={data} options={{
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { x: { display: false }, y: { display: false } }
      }} />
    </div>
  )
}

export default function DigitalTwin() {
  const { vitals } = useVitals()
  const [selectedPatientId, setSelectedPatientId] = useState(1)
  const [selectedSensor, setSelectedSensor] = useState(null)

  const selectedVitals = vitals.find(v => v.patient_id === selectedPatientId) || null
  const history = usePatientHistory(selectedPatientId)

  const handleSensorClick = useCallback((key) => {
    setSelectedSensor(prev => prev === key ? null : key)
  }, [])

  const selectedSensorInfo = SENSOR_POINTS.find(s => s.key === selectedSensor)
  const selectedSensorVal = selectedVitals?.[selectedSensor]
  const selectedColor = selectedSensor
    ? hexToCSS(getSphereColor(selectedSensor, selectedSensorVal ?? 0))
    : '#16a34a'
  const sensorHistory = history.slice(-20).map(r => r[selectedSensor]).filter(Boolean)

  return (
    <div className="page">
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Header */}
        <div className="flex justify-between items-center bg-white" style={{ padding: '0 8px' }}>
          <div>
            <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-2)' }}>
              Digital Twin — 3D Patient Model
            </h1>
            <p className="text-muted" style={{ fontSize: 13 }}>
              Click glowing spheres to inspect vitals • Drag to orbit • Scroll to zoom
            </p>
          </div>
          <div className="flex items-center gap-12">
            <label className="text-muted" style={{ fontSize: 13, fontWeight: 600 }}>Patient:</label>
            <select
              className="select"
              value={selectedPatientId}
              onChange={e => { setSelectedPatientId(Number(e.target.value)); setSelectedSensor(null) }}
              style={{ padding: '8px 14px', fontSize: 14 }}
            >
              {PATIENT_NAMES.map((name, i) => (
                <option key={i + 1} value={i + 1}>P{i + 1} — {name}</option>
              ))}
            </select>
            {selectedVitals && (
              <span className={`badge badge-${selectedVitals.status.toLowerCase()}`}>
                {selectedVitals.status}
              </span>
            )}
          </div>
        </div>

        {/* Main content */}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 280px', gap: 16, minHeight: '500px' }}>
          {/* 3D scene Container */}
          <div className="card" style={{ overflow: 'hidden', position: 'relative', display: 'flex' }}>
            <DigitalTwin3D
              vitals={selectedVitals}
              selectedSensor={selectedSensor}
              onSensorClick={handleSensorClick}
            />
            {/* Sensor legend - adapted for light theme */}
            <div style={{
              position: 'absolute', bottom: 16, left: 16,
              display: 'flex', gap: 10, flexWrap: 'wrap'
            }}>
              {SENSOR_POINTS.map(s => {
                const val = selectedVitals?.[s.key]
                const col = val !== undefined ? hexToCSS(getSphereColor(s.key, val)) : '#94a3b8'
                const isSelected = selectedSensor === s.key
                return (
                  <div
                    key={s.key}
                    onClick={() => handleSensorClick(s.key)}
                    style={{
                      background: isSelected ? '#ffffff' : '#f8fafc',
                      border: `1.5px solid ${isSelected ? col : '#e2e8f0'}`,
                      borderRadius: 20, padding: '5px 14px',
                      fontSize: 12, color: isSelected ? col : 'var(--text-muted)',
                      cursor: 'pointer', fontWeight: 600,
                      boxShadow: isSelected ? `0 2px 8px ${col}30` : 'var(--shadow-sm)',
                      transition: 'all 0.2s',
                      display: 'flex', alignItems: 'center', gap: 6,
                    }}
                  >
                    <span style={{ color: col, fontSize: 14 }}>●</span> {s.label}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Right panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
            {/* Sensor boxes */}
            {SENSOR_POINTS.map(sensor => {
              const val = selectedVitals?.[sensor.key]
              const col = val !== undefined ? hexToCSS(getSphereColor(sensor.key, val)) : '#94a3b8'
              const isSelected = selectedSensor === sensor.key
              return (
                <div
                  key={sensor.key}
                  className={`card ${isSelected ? 'selected-card' : ''}`}
                  onClick={() => handleSensorClick(sensor.key)}
                  style={{
                    padding: '16px', cursor: 'pointer', transition: 'all 0.2s',
                    borderColor: isSelected ? col : undefined,
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {sensor.label}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginTop: 4 }}>
                    <div style={{ fontSize: 28, fontWeight: 700, color: col, lineHeight: 1 }}>
                      {val !== undefined ? (typeof val === 'number' ? val.toFixed(1) : val) : '—'}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{sensor.unit}</div>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-light)', marginTop: 8, background: 'var(--surface-3)', padding: '4px 8px', borderRadius: 4, display: 'inline-block' }}>
                    Normal range: {sensor.normal}
                  </div>
                </div>
              )
            })}

            {/* Selected sensor detailed chart */}
            {selectedSensor && selectedSensorInfo && (
              <div className="card" style={{
                padding: '16px', marginTop: 8,
                borderTop: `4px solid ${selectedColor}`,
                background: 'var(--surface-2)'
              }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-2)', marginBottom: 10 }}>
                  Live Analytics: {selectedSensorInfo.label}
                </div>
                <MiniChart values={sensorHistory} color={selectedColor} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
