import { useVitals } from '../hooks/useWebSocket'

export default function BottomStatsBar() {
  const { vitals, connected, modelAccuracy } = useVitals()

  const activeAlerts = vitals.filter(v => v.status !== 'STABLE').length
  return (
    <div style={{
      background: '#ffffff',
      borderTop: '1px solid var(--border)',
      padding: '8px 24px',
      display: 'flex', alignItems: 'center', gap: 32,
      fontSize: 12,
    }}>
      <div className="flex items-center gap-8">
        <span className="text-muted">Total Patients</span>
        <span className="font-orbitron" style={{ color: 'var(--primary)', fontWeight: 700 }}>5</span>
      </div>
      <div className="flex items-center gap-8">
        <span className="text-muted">Active Alerts</span>
        <span className="font-orbitron" style={{ color: activeAlerts > 0 ? 'var(--red)' : 'var(--green)', fontWeight: 700 }}>
          {activeAlerts}
        </span>
      </div>
      <div className="flex items-center gap-8">
        <span className="text-muted">Cloud Status</span>
        <span style={{ color: connected ? 'var(--green)' : 'var(--amber)', fontWeight: 700 }}>
          {connected ? '✅ ThingSpeak Connected' : '⚠ Connecting...'}
        </span>
      </div>
    </div>
  )
}
