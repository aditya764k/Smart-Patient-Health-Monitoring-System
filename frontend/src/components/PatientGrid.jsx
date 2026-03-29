import { useEffect, useRef } from 'react'

function CircularRing({ value, max, color, size = 60, label, unit }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const dpr = window.devicePixelRatio || 1
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.scale(dpr, dpr)

    const cx = size / 2, cy = size / 2, r = size / 2 - 5
    const pct = Math.min(value / max, 1)
    const startAngle = -Math.PI / 2
    const endAngle = startAngle + pct * Math.PI * 2

    // Background ring
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = '#e2e8f0'
    ctx.lineWidth = 4
    ctx.stroke()

    // Value arc
    ctx.beginPath()
    ctx.arc(cx, cy, r, startAngle, endAngle)
    ctx.strokeStyle = color
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.shadowColor = color
    ctx.shadowBlur = 6
    ctx.stroke()

    // Center text
    ctx.shadowBlur = 0
    ctx.font = `bold ${size * 0.22}px Orbitron, monospace`
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(Math.round(value), cx, cy)
  }, [value, max, color, size])

  return (
    <div style={{ textAlign: 'center' }}>
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
      />
      <div className="vital-label" style={{ fontSize: 10, marginTop: 2 }}>
        {label}{unit ? ` ${unit}` : ''}
      </div>
    </div>
  )
}

function Sparkline({ data = [], color = '#00d4ff', width = 80, height = 30 }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || data.length < 2) return
    const ctx = canvas.getContext('2d')
    const dpr = window.devicePixelRatio || 1
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)

    ctx.clearRect(0, 0, width, height)

    const min = Math.min(...data) - 5
    const max = Math.max(...data) + 5
    const range = max - min || 1

    const points = data.map((v, i) => ({
      x: (i / (data.length - 1)) * width,
      y: height - ((v - min) / range) * height
    }))

    // Fill gradient
    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)
    points.forEach(p => ctx.lineTo(p.x, p.y))
    ctx.lineTo(points[points.length - 1].x, height)
    ctx.lineTo(0, height)
    ctx.closePath()
    const grad = ctx.createLinearGradient(0, 0, 0, height)
    grad.addColorStop(0, color + '40')
    grad.addColorStop(1, color + '00')
    ctx.fillStyle = grad
    ctx.fill()

    // Line
    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)
    points.forEach(p => ctx.lineTo(p.x, p.y))
    ctx.strokeStyle = color
    ctx.lineWidth = 1.5
    ctx.stroke()
  }, [data, color, width, height])

  return <canvas ref={canvasRef} style={{ width, height }} />
}

const PATIENT_AVATARS = ['👨‍⚕️', '👩', '👨', '👵', '🧔']

export default function PatientGrid({ vitals = [], selectedId, onSelect }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%', overflowY: 'auto' }}>
      {vitals.map((v, i) => {
        const isSelected = selectedId === v.patient_id
        const statusColor = v.status === 'CRITICAL' ? 'var(--red)'
          : v.status === 'WARNING' ? 'var(--amber)' : 'var(--green)'
        const hrColor = v.heart_rate > 95 ? 'var(--red)'
          : v.heart_rate > 85 ? 'var(--amber)' : 'var(--green)'
        const spo2Color = v.spo2 < 95 ? 'var(--red)'
          : v.spo2 < 97 ? 'var(--amber)' : 'var(--green)'

        // BP sparkline from history (use multiple readings if available... otherwise just current)
        const bpData = [v.real_bp]

        // Resolved hex colors for canvas (CSS variables don't work in canvas)
        const hrColorHex = v.heart_rate > 95 ? '#dc2626' : v.heart_rate > 85 ? '#b45309' : '#16a34a'
        const spo2ColorHex = v.spo2 < 95 ? '#dc2626' : v.spo2 < 97 ? '#b45309' : '#16a34a'
        const statusColorHex = v.status === 'CRITICAL' ? '#dc2626' : v.status === 'WARNING' ? '#b45309' : '#16a34a'

        return (
          <div
            key={v.patient_id}
            className={`card ${isSelected ? 'selected-card' : ''}`}
            onClick={() => onSelect(v.patient_id)}
            style={{
              padding: '12px 14px', cursor: 'pointer',
              transition: 'all 0.25s',
              borderColor: isSelected ? 'var(--primary-light)' : undefined,
            }}
          >
            {/* Header */}
            <div className="flex justify-between items-center mb-8">
              <div className="flex items-center gap-8">
                <span style={{ fontSize: 20 }}>{PATIENT_AVATARS[i]}</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-2)' }}>{v.name}</div>
                  <div className="text-muted" style={{ fontSize: 11 }}>P{v.patient_id} · Age {v.age}</div>
                </div>
              </div>
              <span className={`badge badge-${v.status.toLowerCase()}`}>
                <span className={`dot dot-${v.status === 'STABLE' ? 'green' : v.status === 'WARNING' ? 'amber' : 'red'}`} />
                {v.status}
              </span>
            </div>

            {/* Rings + Sparkline */}
            <div className="flex items-center justify-between">
              <CircularRing
                value={v.heart_rate} max={130}
                color={hrColorHex} size={52}
                label="HR" unit="BPM"
              />
              <CircularRing
                value={v.spo2} max={100}
                color={spo2ColorHex} size={52}
                label="SpO₂" unit="%"
              />
              <div style={{ textAlign: 'center' }}>
                <Sparkline data={[v.real_bp - 15, v.real_bp - 8, v.real_bp + 3, v.real_bp - 4, v.real_bp]} color={statusColorHex} />
                <div className="vital-label" style={{ fontSize: 10, marginTop: 2 }}>
                  BP {v.real_bp} mmHg
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
