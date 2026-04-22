import { useState, useCallback } from 'react'
import { useVitals } from '../hooks/useWebSocket'
import HospitalRoom3D from '../components/HospitalRoom3D'
import PatientGrid from '../components/PatientGrid'
import DetailPanel from '../components/DetailPanel'
import AlertTicker from '../components/AlertTicker'
import BottomStatsBar from '../components/BottomStatsBar'

export default function Dashboard() {
  const { vitals } = useVitals()
  const [selectedId, setSelectedId] = useState(null)

  const selectedPatient = vitals.find(v => v.patient_id === selectedId) || null

  const handleSelect = useCallback((id) => {
    setSelectedId(prev => prev === id ? null : id)
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 60px)' }}>
      {/* Alert Ticker */}
      <AlertTicker vitals={vitals} />

      {/* Main layout */}
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '260px 1fr 300px', gap: 0, minHeight: 0 }}>

        {/* Left: Patient Grid */}
        <div style={{ padding: '14px 12px 14px 16px', overflowY: 'auto', borderRight: '1px solid var(--border)', minHeight: 0 }}>
          <div className="section-title">Ward Patients</div>
          <PatientGrid vitals={vitals} selectedId={selectedId} onSelect={handleSelect} />
        </div>

        {/* Center: 3D Room */}
        <div style={{ position: 'relative', overflow: 'hidden', minHeight: 0 }}>
          <HospitalRoom3D
            vitals={vitals}
            selectedId={selectedId}
            onSelectPatient={handleSelect}
          />
          {/* Overlay hint */}
          <div style={{
            position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)',
            background: 'var(--surface-3)', border: '1px solid var(--border)',
            borderRadius: 20, padding: '4px 14px',
            fontSize: 11, color: 'var(--text-muted)',
            pointerEvents: 'none', boxShadow: 'var(--shadow-sm)'
          }}>
            🖱 Drag to orbit · Scroll to zoom · Click bed to select
          </div>
        </div>

        {/* Right: Detail Panel */}
        <div style={{ padding: '14px 16px 14px 12px', borderLeft: '1px solid var(--border)', minHeight: 0 }}>
          <div className="section-title">Patient Monitor</div>
          <div style={{ height: 'calc(100% - 40px)' }}>
            <DetailPanel vitals={selectedPatient} />
          </div>
        </div>
      </div>

      {/* Bottom Stats */}
      <BottomStatsBar />
    </div>
  )
}
