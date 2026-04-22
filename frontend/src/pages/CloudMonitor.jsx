import { useState, useEffect } from 'react'
import { useVitals } from '../hooks/useWebSocket'

function StatusCard({ status }) {
  return (
    <div className="card" style={{ padding: '18px 20px' }}>
      <div className="section-title">ThingSpeak Connection</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div>
          <div className="vital-label">Channel ID</div>
          <div className="font-mono" style={{ color: 'var(--primary)', marginTop: 4 }}>
            {status?.channel_id || 'Not configured'}
          </div>
        </div>
        <div>
          <div className="vital-label">API Key</div>
          <div className="font-mono" style={{ color: 'var(--text-muted)', marginTop: 4 }}>
            {status?.api_key_masked || '****'}
          </div>
        </div>
        <div>
          <div className="vital-label">Upload Interval</div>
          <div className="font-orbitron" style={{ color: 'var(--amber)', marginTop: 4 }}>
            {status?.upload_interval || 15}s
          </div>
        </div>
        <div>
          <div className="vital-label">Total Uploads</div>
          <div className="font-orbitron" style={{ color: 'var(--green)', marginTop: 4 }}>
            {status?.total_uploads ?? 0}
          </div>
        </div>
        <div>
          <div className="vital-label">Last Upload</div>
          <div className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>
            {status?.last_upload ? new Date(status.last_upload).toLocaleTimeString() : 'Never'}
          </div>
        </div>
        <div>
          <div className="vital-label">Status</div>
          <div style={{ marginTop: 4 }}>
            {status?.is_connected
              ? <span style={{ color: 'var(--green)', fontWeight: 700 }}>✅ Connected</span>
              : <span style={{ color: 'var(--amber)', fontWeight: 700 }}>⚠ Not configured</span>
            }
          </div>
        </div>
      </div>
    </div>
  )
}

function LogTable({ logs }) {
  return (
    <div className="card" style={{ padding: '18px 20px' }}>
      <div className="section-title">Upload Log</div>
      <div style={{ overflowY: 'auto', maxHeight: 300 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Patient</th>
              <th>HR</th>
              <th>SpO₂</th>
              <th>Temp</th>
              <th>Real BP</th>
              <th>AI BP</th>
              <th>P. Status</th>
              <th>Sync</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px' }}>
                No uploads yet — ThingSpeak sync pending
              </td></tr>
            ) : [...logs].reverse().map((log, i) => (
              <tr key={i}>
                <td className="font-mono text-muted" style={{ fontSize: 11 }}>
                  {new Date(log.timestamp).toLocaleTimeString()}
                </td>
                <td style={{ color: 'var(--primary)' }}>P{log.patient_id}</td>
                <td>{log.heart_rate}</td>
                <td>{log.spo2}%</td>
                <td>{log.temperature}°C</td>
                <td>{log.real_bp} mmHg</td>
                <td style={{ color: 'var(--amber)' }}>{log.predicted_bp} mmHg</td>
                <td>
                  {log.status ? (
                    <span className={`badge badge-${log.status.toLowerCase()}`} style={{ transform: 'scale(0.8)', transformOrigin: 'left' }}>
                      {log.status}
                    </span>
                  ) : <span className="text-muted">—</span>}
                </td>
                <td>
                  {log.success
                    ? <span style={{ color: 'var(--green)' }}>✅ {log.http_status}</span>
                    : <span style={{ color: 'var(--red-alert)' }}>❌ {log.http_status || 'Error'}</span>
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function CloudMonitor() {
  const { vitals } = useVitals()
  const [tsStatus, setTsStatus] = useState(null)
  const [logs, setLogs] = useState([])
  const [embedUrl, setEmbedUrl] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState(null)

  const fetchData = () => {
    fetch('http://localhost:8000/thingspeak/status')
      .then(r => r.json()).then(setTsStatus).catch(() => {})
    fetch('http://localhost:8000/thingspeak/log')
      .then(r => r.json()).then(d => setLogs(d.logs || [])).catch(() => {})
    fetch('http://localhost:8000/thingspeak/embed_url')
      .then(r => r.json()).then(d => setEmbedUrl(d.url || '')).catch(() => {})
  }

  useEffect(() => {
    fetchData()
    const t = setInterval(fetchData, 5000)
    return () => clearInterval(t)
  }, [])

  const handleForceSync = async () => {
    setSyncing(true)
    setSyncResult(null)
    try {
      const r = await fetch('http://localhost:8000/thingspeak/sync', { method: 'POST' })
      const d = await r.json()
      setSyncResult(d.results?.length > 0 ? `✅ Synced ${d.results.length} patients` : '⚠ Sync attempted')
      fetchData()
    } catch {
      setSyncResult('❌ Sync failed — check backend')
    }
    setSyncing(false)
  }

  return (
    <div style={{ padding: '20px 24px', minHeight: 'calc(100vh - 60px)' }}>
      <div style={{ marginBottom: 20 }}>
        <h1 className="font-orbitron" style={{ fontSize: 20, color: 'var(--text-2)', marginBottom: 4 }}>
          Cloud Monitor
        </h1>
        <p className="text-muted" style={{ fontSize: 13 }}>ThingSpeak IoT integration and upload tracking</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        <StatusCard status={tsStatus} />

        <div className="card" style={{ padding: '18px 20px' }}>
          <div className="section-title">Controls</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="text-muted" style={{ fontSize: 12 }}>
              Force an immediate upload of all patient vitals to ThingSpeak, bypassing the 15-second cycle.
            </p>
            <button
              className="btn btn-primary"
              onClick={handleForceSync}
              disabled={syncing}
            >
              {syncing ? '⟳ Syncing...' : '⚡ Force Sync Now'}
            </button>
            {syncResult && (
              <div style={{ fontSize: 13, fontWeight: 600, color: syncResult.startsWith('✅') ? 'var(--green)' : 'var(--red-alert)' }}>
                {syncResult}
              </div>
            )}
            <div className="divider" />
            <div className="text-muted" style={{ fontSize: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <div><strong style={{ color: 'var(--text)' }}>Field 1:</strong> Heart Rate</div>
                <div><strong style={{ color: 'var(--text)' }}>Field 2:</strong> SpO₂</div>
                <div><strong style={{ color: 'var(--text)' }}>Field 3:</strong> Temperature</div>
                <div><strong style={{ color: 'var(--text)' }}>Field 4:</strong> Real BP</div>
                <div><strong style={{ color: 'var(--text)' }}>Field 5:</strong> AI Predicted BP</div>
                <div><strong style={{ color: 'var(--text)' }}>Field 6:</strong> Patient Status <span className="text-muted" style={{fontSize: 10}}>(0=Stable, 1=Warn, 2=Critical)</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ThingSpeak iframe */}
      <div className="card" style={{ padding: '18px 20px', marginBottom: 16 }}>
        <div className="section-title">ThingSpeak Live Visualization</div>
        {tsStatus?.channel_id ? (
          <>
            <div style={{ marginBottom: '16px', background: 'rgba(217, 119, 6, 0.1)', color: '#b45309', padding: '10px 14px', borderRadius: 8, fontSize: 13 }}>
              <strong>Permission Note:</strong> If charts fail to load or show "Private", go to your <a href="https://thingspeak.com/" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>ThingSpeak</a> → <strong>Sharing</strong> → <strong>Share channel view with everyone</strong>.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {[
                { field: 1, title: 'Heart Rate', color: 'dc2626' },
                { field: 2, title: 'SpO2', color: '16a34a' },
                { field: 3, title: 'Temperature', color: 'd97706' },
                { field: 4, title: 'Real BP', color: '1e40af' },
                { field: 5, title: 'AI BP', color: '8b5cf6' },
                { field: 6, title: 'Status', color: '64748b' },
              ].map(c => (
                <iframe
                  key={c.field}
                  src={`https://thingspeak.com/channels/${tsStatus.channel_id}/charts/${c.field}?bgcolor=%23ffffff&color=%23${c.color}&dynamic=true&results=60&type=line&update=15`}
                  width="100%" height="240"
                  style={{ border: '1px solid var(--border)', borderRadius: 8 }}
                  title={`ThingSpeak ${c.title}`}
                />
              ))}
            </div>
          </>
        ) : (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Channel not configured</div>
        )}
      </div>

      {/* Log table */}
      <LogTable logs={logs} />
    </div>
  )
}
