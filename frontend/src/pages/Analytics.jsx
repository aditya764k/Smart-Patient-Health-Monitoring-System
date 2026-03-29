import { useState, useEffect, useRef } from 'react'
import { Line, Scatter, Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Title, Tooltip, Legend, Filler
} from 'chart.js'
import { useVitals, usePatientHistory } from '../hooks/useWebSocket'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler)

// Light theme patient colors
const PATIENT_COLORS = ['#1e40af', '#dc2626', '#16a34a', '#d97706', '#a855f7']
const PATIENT_NAMES = ['Rajesh K.', 'Meera S.', 'Arjun P.', 'Lakshmi D.', 'Vikram S.']

function SummaryCards({ vitals, modelAccuracy }) {
  const avgBP = vitals.length ? (vitals.reduce((s, v) => s + v.real_bp, 0) / vitals.length).toFixed(1) : '--'
  const criticalPatient = vitals.find(v => v.status === 'CRITICAL') || vitals.find(v => v.status === 'WARNING')

  const cards = [
    { label: 'Avg Ward BP', value: avgBP, unit: 'mmHg', color: 'var(--primary)' },
    { label: 'Most Critical', value: criticalPatient?.name?.split(' ')[0] || 'None', unit: '', color: criticalPatient ? 'var(--red)' : 'var(--green)' },
    { label: 'ThingSpeak', value: 'LIVE', unit: '', color: 'var(--green)' },
  ]

  return (
    <div className="grid-3" style={{ marginBottom: 20 }}>
      {cards.map((c, i) => (
        <div key={i} className="card" style={{ padding: '14px 18px', boxShadow: 'var(--shadow-sm)' }}>
          <div className="vital-label">{c.label}</div>
          <div className="font-orbitron" style={{ fontSize: 22, color: c.color, fontWeight: 700, marginTop: 6 }}>
            {c.value}
          </div>
          {c.unit && <div className="vital-unit" style={{ marginTop: 2 }}>{c.unit}</div>}
        </div>
      ))}
    </div>
  )
}

function HeatmapGrid({ vitals }) {
  const canvasRef = useRef(null)
  const vitalsKeys = ['heart_rate', 'spo2', 'temperature', 'activity', 'real_bp']
  const vitalsLabels = ['HR', 'SpO₂', 'Temp', 'Activity', 'Blood Pressure']

  const ranges = {
    heart_rate: [50, 120], spo2: [88, 100], temperature: [35, 40],
    activity: [0, 10], real_bp: [80, 200], predicted_bp: [80, 200]
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !vitals.length) return
    const ctx = canvas.getContext('2d')
    const cellW = 80, cellH = 40
    const offsetX = 80, offsetY = 30
    const w = offsetX + cellW * vitalsKeys.length + 10
    const h = offsetY + cellH * vitals.length + 10
    const dpr = window.devicePixelRatio || 1
    canvas.width = w * dpr; canvas.height = h * dpr
    ctx.scale(dpr, dpr)
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px'
    ctx.clearRect(0, 0, w, h)

    // Header
    ctx.font = '12px Inter, sans-serif'
    ctx.fillStyle = '#64748b'
    ctx.fontWeight = '600'
    vitalsLabels.forEach((label, j) => {
      ctx.textAlign = 'center'
      ctx.fillText(label, offsetX + j * cellW + cellW / 2, 20)
    })

    // Cells
    vitals.forEach((v, i) => {
      ctx.font = '600 12px Inter, sans-serif'
      ctx.textAlign = 'right'
      ctx.fillStyle = '#475569'
      ctx.fillText(`P${v.patient_id}`, offsetX - 12, offsetY + i * cellH + 24)

      vitalsKeys.forEach((key, j) => {
        const val = v[key]
        const [min, max] = ranges[key] || [0, 100]
        let pct = (val - min) / (max - min)

        // Invert for spo2 (higher = better = green)
        if (key === 'spo2') pct = 1 - pct

        pct = Math.max(0, Math.min(1, pct))

        // Color: green (0) -> amber (0.5) -> red (1) for light theme
        let r, g, b
        if (pct < 0.5) { 
          // 0 to 0.5 -> Green to Amber
          r = Math.round(22 + pct * 2 * (217 - 22))
          g = Math.round(163 - pct * 2 * (163 - 119))
          b = Math.round(74 - pct * 2 * (74 - 6))
        } else { 
          // 0.5 to 1.0 -> Amber to Red
          const p2 = (pct - 0.5) * 2;
          r = Math.round(217 + p2 * (220 - 217));
          g = Math.round(119 - p2 * (119 - 38));
          b = Math.round(6 - p2 * (6 - 38));
        }

        ctx.fillStyle = `rgba(${r},${g},${b},0.85)`
        ctx.fillRect(offsetX + j * cellW + 2, offsetY + i * cellH + 4, cellW - 4, cellH - 6)

        ctx.font = 'bold 12px monospace'
        ctx.fillStyle = '#ffffff'
        ctx.textAlign = 'center'
        ctx.fillText(
          typeof val === 'number' ? val.toFixed(key === 'temperature' ? 1 : 0) : val,
          offsetX + j * cellW + cellW / 2,
          offsetY + i * cellH + 24
        )
      })
    })
  }, [vitals])

  return <canvas ref={canvasRef} style={{ display: 'block' }} />
}

export default function Analytics() {
  const { vitals, modelAccuracy } = useVitals()
  const [histories, setHistories] = useState({})

  useEffect(() => {
    const fetchAll = async () => {
      const results = {}
      for (let id = 1; id <= 5; id++) {
        try {
          const r = await fetch(`http://localhost:8000/patient/${id}/history`)
          const d = await r.json()
          results[id] = d.readings || []
        } catch { }
      }
      setHistories(results)
    }
    fetchAll()
    const t = setInterval(fetchAll, 4000)
    return () => clearInterval(t)
  }, [])

  // Multi-line BP chart
  const maxPoints = 30
  const maxLen = Math.max(...Object.values(histories).map(h => h.length), 0)
  const timeLabels = Array.from({ length: Math.min(maxLen, maxPoints) }, (_, i) =>
    `${(Math.min(maxLen, maxPoints) - i) * 2}s`)

  const multiLineData = {
    labels: timeLabels,
    datasets: [1, 2, 3, 4, 5].map((id, i) => ({
      label: PATIENT_NAMES[i],
      data: (histories[id] || []).slice(-maxPoints).map(r => r.predicted_bp),
      borderColor: PATIENT_COLORS[i],
      backgroundColor: PATIENT_COLORS[i] + '15',
      tension: 0.4,
      pointRadius: 0,
      borderWidth: 2,
      fill: false,
    }))
  }

  const chartDefaults = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#475569', font: { size: 11 } } },
    },
    scales: {
      x: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: '#f1f5f9' } },
      y: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: '#f1f5f9' } }
    }
  }

  return (
    <div className="page">
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ padding: '0 8px' }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-2)', marginBottom: 4 }}>
            Analytics Dashboard
          </h1>
          <p className="text-muted" style={{ fontSize: 13 }}>Real-time multi-patient data analysis and model performance</p>
        </div>

        <SummaryCards vitals={vitals} modelAccuracy={modelAccuracy} />

        {/* 2x2 Chart Grid */}
        <div className="grid-2" style={{ gap: 20 }}>
          {/* Chart 1: Multi-line BP */}
          <div className="card" style={{ padding: 20 }}>
            <div className="section-title">Blood Pressure Tracker — All Patients (2 min)</div>
            <div style={{ height: 260 }}>
              <Line data={multiLineData} options={chartDefaults} />
            </div>
          </div>

          {/* Chart 4: Heatmap */}
          <div className="card" style={{ padding: 20, overflowX: 'auto' }}>
            <div className="section-title">Vitals Severity Heatmap</div>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <HeatmapGrid vitals={vitals} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
