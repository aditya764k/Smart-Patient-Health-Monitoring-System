import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const CREDENTIALS = { username: 'admin', password: 'admin123' }

function HospitalCrossIcon() {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
      <rect width="36" height="36" rx="9" fill="#1e40af"/>
      <rect x="15" y="7" width="6" height="22" rx="3" fill="white"/>
      <rect x="7" y="15" width="22" height="6" rx="3" fill="white"/>
    </svg>
  )
}

export default function LandingPage({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    // Simulate network delay
    await new Promise(r => setTimeout(r, 600))
    if (username === CREDENTIALS.username && password === CREDENTIALS.password) {
      onLogin()
      navigate('/dashboard')
    } else {
      setError('Invalid credentials. Use admin / admin123')
    }
    setLoading(false)
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top bar */}
      <header style={{
        background: '#ffffff', borderBottom: '1px solid #e2e8f0',
        padding: '0 40px', height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 1px 3px rgba(0,0,0,0.07)',
        position: 'sticky', top: 0, zIndex: 100,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <HospitalCrossIcon />
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: '#1e40af', letterSpacing: '-0.3px' }}>
              VirtualCare Monitor
            </div>
            <div style={{ fontSize: 11, color: '#64748b' }}>AI-Powered Hospital IoT System</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <span style={{
            background: '#f0fdf4', color: '#16a34a',
            border: '1px solid #bbf7d0', borderRadius: 20,
            padding: '4px 12px', fontSize: 11, fontWeight: 700,
          }}>
            ● System Online
          </span>
        </div>
      </header>

      {/* Hero + Login */}
      <main style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 480px', minHeight: 'calc(100vh - 64px)' }}>
        {/* Hero left */}
        <div style={{ position: 'relative', overflow: 'hidden' }}>
          <img
            src="/hero.png"
            alt="Hospital IoT Monitoring"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          {/* Overlay content */}
          <div style={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(135deg, rgba(15,23,42,0.78) 0%, rgba(30,64,175,0.6) 100%)',
            display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
            padding: '60px 56px',
          }}>
            <div style={{ color: 'white' }}>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: 'rgba(255,255,255,0.15)',
                border: '1px solid rgba(255,255,255,0.25)',
                borderRadius: 20, padding: '5px 14px',
                fontSize: 12, fontWeight: 600, marginBottom: 20,
              }}>
                🏥 AI-Powered Patient Monitoring System
              </div>
              <h1 style={{
                fontSize: 44, fontWeight: 800, lineHeight: 1.15,
                marginBottom: 18, letterSpacing: '-1px',
              }}>
                Real-Time Hospital<br/>
                <span style={{ color: '#93c5fd' }}>Ward Monitoring</span> System
              </h1>
              <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.78)', lineHeight: 1.7, maxWidth: 480, marginBottom: 36 }}>
                Monitor 5 patient beds live with AI-predicted vitals, 3D digital twin visualization,
                ECG waveforms, and automated cloud sync via ThingSpeak IoT platform.
              </p>
              {/* Feature pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {[
                  '🤖 Predictive AI', '📡 WebSocket Live Data',
                  '☁️ ThingSpeak Cloud', '🧬 3D Digital Twin', '📊 Real-Time Analytics'
                ].map(f => (
                  <span key={f} style={{
                    background: 'rgba(255,255,255,0.12)',
                    border: '1px solid rgba(255,255,255,0.2)',
                    color: 'white', borderRadius: 20,
                    padding: '5px 13px', fontSize: 12, fontWeight: 600,
                  }}>{f}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Login right panel */}
        <div style={{
          background: '#f8fafc',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '40px 36px',
          borderLeft: '1px solid #e2e8f0',
        }}>
          <div style={{ width: '100%', maxWidth: 380 }}>
            {/* Logo */}
            <div style={{ textAlign: 'center', marginBottom: 36 }}>
              <HospitalCrossIcon />
              <h2 style={{ marginTop: 14, fontSize: 22, fontWeight: 800, color: '#0f172a', letterSpacing: '-0.5px' }}>
                Welcome Back
              </h2>
              <p style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
                Sign in to access the monitoring dashboard
              </p>
            </div>

            {/* Demo credentials hint */}
            <div style={{
              background: '#eff6ff', border: '1px solid #bfdbfe',
              borderRadius: 8, padding: '10px 14px', marginBottom: 22,
              fontSize: 12, color: '#1e40af',
            }}>
              <strong>Demo credentials:</strong> admin / admin123
            </div>

            {/* Login form */}
            <form onSubmit={handleLogin}>
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                  Username
                </label>
                <input
                  className="input"
                  type="text"
                  placeholder="Enter username"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                />
              </div>

              <div style={{ marginBottom: 22 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                  Password
                </label>
                <input
                  className="input"
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>

              {error && (
                <div style={{
                  background: '#fef2f2', border: '1px solid #fecaca',
                  borderRadius: 8, padding: '10px 14px', marginBottom: 16,
                  fontSize: 12, color: '#dc2626', fontWeight: 500,
                }}>
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '11px 18px', fontSize: 14 }}
              >
                {loading ? (
                  <span>Signing in...</span>
                ) : (
                  <span>→ Sign In to Dashboard</span>
                )}
              </button>
            </form>

            {/* Stats */}
            <div style={{
              marginTop: 36, padding: '18px 0 0',
              borderTop: '1px solid #e2e8f0',
              display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12,
              textAlign: 'center',
            }}>
              {[
                { val: '5', label: 'Patients' },
                { val: 'AI', label: 'BP Sensor' },
                { val: 'Live', label: 'ThingSpeak' },
              ].map(s => (
                <div key={s.label}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#1e40af' }}>{s.val}</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
