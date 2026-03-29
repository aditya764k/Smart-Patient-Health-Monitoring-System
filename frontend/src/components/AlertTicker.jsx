export default function AlertTicker({ vitals = [] }) {
  const criticals = vitals.filter(v => v.status === 'CRITICAL')
  const warnings = vitals.filter(v => v.status === 'WARNING')

  if (criticals.length === 0 && warnings.length === 0) return null

  const alerts = [
    ...criticals.map(v => `⚠ Patient ${v.name} (P${v.patient_id}) — CRITICAL: BP ${v.real_bp} mmHg · HR ${v.heart_rate} BPM · SpO₂ ${v.spo2}%`),
    ...warnings.map(v => `⚡ Patient ${v.name} (P${v.patient_id}) — WARNING: BP ${v.real_bp} mmHg · HR ${v.heart_rate} BPM`),
  ]

  const text = alerts.join('     ·     ')

  return (
    <div className="alert-ticker-wrap">
      <span style={{
        display: 'inline-block',
        animation: 'ticker-slide 25s linear infinite',
        color: criticals.length > 0 ? 'var(--red)' : 'var(--amber)',
        fontWeight: 600,
        fontSize: 12,
        padding: '0 20px',
        whiteSpace: 'nowrap',
        letterSpacing: 0.3,
      }}>
        {text}
      </span>
    </div>
  )
}
