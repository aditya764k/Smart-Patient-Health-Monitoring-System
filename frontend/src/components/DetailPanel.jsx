import { useEffect, useRef, useState } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  Title, Tooltip, Legend, Filler
} from 'chart.js'
import { usePatientHistory } from '../hooks/useWebSocket'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

function BPGauge({ value, min = 60, max = 200 }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const w = 200, h = 140
    const dpr = window.devicePixelRatio || 1
    canvas.width = w * dpr; canvas.height = h * dpr
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, w, h)

    const cx = w / 2, cy = h - 20
    const r = 75
    const startA = Math.PI, endA = 2 * Math.PI

    // Zones for light theme: green 60-120, amber 120-160, red 160+
    const zones = [
      { from: 60, to: 120, color: '#16a34a' },
      { from: 120, to: 160, color: '#d97706' },
      { from: 160, to: 200, color: '#dc2626' },
    ]
    const range = max - min

    zones.forEach(zone => {
      const s = startA + ((zone.from - min) / range) * Math.PI
      const e = startA + ((zone.to - min) / range) * Math.PI
      ctx.beginPath()
      ctx.arc(cx, cy, r, s, e)
      ctx.strokeStyle = zone.color
      ctx.lineWidth = 14
      ctx.lineCap = 'butt'
      ctx.globalAlpha = 0.2
      ctx.stroke()
      ctx.globalAlpha = 1
    })

    // Value arc
    const pct = Math.min((value - min) / range, 1)
    const valueAngle = startA + pct * Math.PI
    ctx.beginPath()
    ctx.arc(cx, cy, r, startA, valueAngle)
    const c = value < 120 ? '#16a34a' : value < 160 ? '#d97706' : '#dc2626'
    ctx.strokeStyle = c
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.shadowColor = c
    ctx.shadowBlur = 4
    ctx.stroke()

    // Needle
    ctx.shadowBlur = 0
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(startA + pct * Math.PI)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(r - 10, 0)
    ctx.strokeStyle = '#1e293b'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()

    // Hub
    ctx.beginPath()
    ctx.arc(cx, cy, 7, 0, Math.PI * 2)
    ctx.fillStyle = '#1e293b'
    ctx.fill()

    // Value text
    ctx.font = 'bold 28px "Inter", monospace'
    ctx.fillStyle = c
    ctx.textAlign = 'center'
    ctx.fillText(Math.round(value), cx, cy - 30)
    ctx.font = '12px Inter, sans-serif'
    ctx.fillStyle = '#64748b'
    ctx.fillText('mmHg', cx, cy - 15)

    // Labels
    ctx.font = '11px Inter'
    ctx.fillStyle = '#94a3b8'
    ctx.textAlign = 'left'
    ctx.fillText('60', cx - r - 10, cy + 5)
    ctx.textAlign = 'right'
    ctx.fillText('200', cx + r + 12, cy + 5)
  }, [value, min, max])

  return <canvas ref={canvasRef} style={{ width: 200, height: 140 }} />
}

function ECGWaveform({ heartRate = 72 }) {
  const canvasRef = useRef(null)
  const offsetRef = useRef(0)
  const frameRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const h = 60
    const dpr = window.devicePixelRatio || 1
    let w = canvas.offsetWidth || 300
    
    canvas.width = w * dpr; canvas.height = h * dpr
    ctx.scale(dpr, dpr)

    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        if (entry.contentRect.width > 0) {
          w = entry.contentRect.width
          canvas.width = w * dpr
          canvas.height = h * dpr
          ctx.scale(dpr, dpr)
        }
      }
    })
    resizeObserver.observe(canvas)

    let frameId;
    const speed = (heartRate / 60) * 1.5
    const totalPoints = 80
    const period = totalPoints / (heartRate / 60)

    function ecgPoint(x) {
      const t = ((x % period) / period)
      if (t < 0.1) return h / 2 + Math.sin(t * 10 * Math.PI) * 3
      if (t < 0.2) return h / 2
      if (t > 0.42 && t < 0.45) return h / 2 - 12 * Math.sin((t - 0.42) / 0.03 * Math.PI)
      if (t > 0.45 && t < 0.5) return h / 2 - 24 * Math.sin((t - 0.45) / 0.05 * Math.PI)
      if (t > 0.5 && t < 0.54) return h / 2 + 10 * Math.sin((t - 0.5) / 0.04 * Math.PI)
      if (t > 0.6 && t < 0.75) return h / 2 - 8 * Math.sin((t - 0.6) / 0.15 * Math.PI)
      return h / 2
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      ctx.beginPath()
      for (let x = 0; x < w; x++) {
        const y = ecgPoint(x + offsetRef.current)
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = '#1e40af'
      ctx.lineWidth = 1.8
      ctx.stroke()

      offsetRef.current = (offsetRef.current + speed) % period
      frameId = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
    }
  }, [heartRate])

  return (
    <div style={{ background: '#f8fafc', borderRadius: 8, padding: '6px 10px', border: '1px solid #e2e8f0' }}>
      <div className="vital-label" style={{ fontSize: 10, marginBottom: 4, color: '#1e40af' }}>❤ ECG Waveform</div>
      <canvas ref={canvasRef} style={{ width: '100%', height: 60, display: 'block' }} />
    </div>
  )
}

function TrendArrow({ current, previous }) {
  if (!previous) return <span className="trend-stable">→</span>
  if (current > previous + 1) return <span className="trend-up">↑</span>
  if (current < previous - 1) return <span className="trend-down">↓</span>
  return <span className="trend-stable">→</span>
}

export default function DetailPanel({ vitals }) {
  const history = usePatientHistory(vitals?.patient_id)
  const prev = history.length > 1 ? history[history.length - 2] : null

  if (!vitals) {
    return (
      <div className="card" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, color: 'var(--text-muted)' }}>
        <span style={{ fontSize: 32 }}>🏥</span>
        <div style={{ fontWeight: 600 }}>Select a patient bed</div>
        <div style={{ fontSize: 12 }}>Click a bed in the 3D scene</div>
      </div>
    )
  }

  const last60Readings = history.slice(-30)
  const labels = last60Readings.map((r, i) => i % 5 === 0 ? `${(last60Readings.length - i) * 2}s` : '')
  const realBPs = last60Readings.map(r => r.real_bp)
  const predBPs = last60Readings.map(r => r.predicted_bp)

  const bpDiff = vitals.real_bp && vitals.predicted_bp
    ? Math.abs(vitals.real_bp - vitals.predicted_bp).toFixed(1)
    : '—'
  const bpDiffPct = vitals.real_bp
    ? ((Math.abs(vitals.real_bp - vitals.predicted_bp) / vitals.real_bp) * 100).toFixed(1)
    : '—'

  const lineData = {
    labels,
    datasets: [
      {
        label: 'Real BP',
        data: realBPs,
        borderColor: '#1e40af',
        backgroundColor: 'rgba(30,64,175,0.08)',
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        borderWidth: 2,
      },
      {
        label: 'Predicted BP (AI)',
        data: predBPs,
        borderColor: '#0ea5e9',
        backgroundColor: 'rgba(14,165,233,0.06)',
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        borderWidth: 2,
        borderDash: [5, 3],
      }
    ]
  }

  const lineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 300 },
    plugins: {
      legend: { labels: { color: '#475569', font: { size: 11 }, boxWidth: 20 } },
      tooltip: { mode: 'index', intersect: false }
    },
    scales: {
      x: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: '#f1f5f9' } },
      y: { ticks: { color: '#64748b', font: { size: 10 } }, grid: { color: '#f1f5f9' } }
    }
  }

  return (
    <div className="card card-lg" style={{ height: '100%', padding: '18px 16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary)' }}>
            Patient P{vitals.patient_id}
          </div>
          <div className="text-muted" style={{ fontSize: 12 }}>{vitals.name} · {vitals.age}y</div>
        </div>
        <span className={`badge badge-${vitals.status.toLowerCase()}`}>
          {vitals.status}
        </span>
      </div>

      {/* BP Gauge */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <BPGauge value={vitals.real_bp} />
      </div>

      {/* Real vs Predicted BP */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '10px 14px' }}>
        <div className="section-title" style={{ marginBottom: 10 }}>BP Comparison</div>
        <div className="flex justify-between">
          <div style={{ textAlign: 'center' }}>
            <div className="vital-label">Real Sensor</div>
            <div className="vital-value" style={{ fontSize: 20, color: '#1e40af' }}>{vitals.real_bp}</div>
            <div className="vital-unit">mmHg</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>Δ {bpDiff}</div>
            <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>{bpDiffPct}%</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div className="vital-label">AI Predicted</div>
            <div className="vital-value" style={{ fontSize: 20, color: '#0ea5e9' }}>{vitals.predicted_bp}</div>
            <div className="vital-unit">mmHg</div>
          </div>
        </div>
      </div>

      {/* ECG */}
      <ECGWaveform heartRate={vitals.heart_rate} />

      {/* BP Line Chart */}
      <div>
        <div className="section-title">Live BP Trend (60s)</div>
        <div style={{ height: 130 }}>
          {last60Readings.length > 1
            ? <Line data={lineData} options={lineOptions} />
            : <div className="text-muted" style={{ textAlign: 'center', paddingTop: 40, fontSize: 12 }}>Collecting data...</div>
          }
        </div>
      </div>

      {/* SpO2 + Temp */}
      <div className="flex gap-8">
        <div className="card" style={{ flex: 1, padding: '12px', textAlign: 'center', boxShadow: 'var(--shadow-sm)' }}>
          <div className="vital-label">SpO₂</div>
          <div className="vital-value" style={{ fontSize: 24, color: vitals.spo2 < 95 ? 'var(--red)' : vitals.spo2 < 97 ? 'var(--amber)' : 'var(--green)' }}>
            {vitals.spo2}%
          </div>
          <TrendArrow current={vitals.spo2} previous={prev?.spo2} />
        </div>
        <div className="card" style={{ flex: 1, padding: '12px', textAlign: 'center', boxShadow: 'var(--shadow-sm)' }}>
          <div className="vital-label">Temp</div>
          <div className="vital-value" style={{ fontSize: 24, color: vitals.temperature > 38 ? 'var(--amber)' : 'var(--green)' }}>
            {vitals.temperature}°C
          </div>
          <TrendArrow current={vitals.temperature} previous={prev?.temperature} />
        </div>
        <div className="card" style={{ flex: 1, padding: '12px', textAlign: 'center', boxShadow: 'var(--shadow-sm)' }}>
          <div className="vital-label">Activity</div>
          <div className="vital-value" style={{ fontSize: 24, color: 'var(--primary-light)' }}>
            {vitals.activity}
          </div>
          <div className="vital-unit">/10</div>
        </div>
      </div>

    </div>
  )
}
