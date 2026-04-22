import { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useVitals } from '../hooks/useWebSocket'

function ClockDisplay() {
  const [time, setTime] = useState('')
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString('en-IN', { hour12: false }))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [])
  return <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600, fontSize: 13 }}>{time}</span>
}

function HospitalCrossIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none">
      <rect width="30" height="30" rx="7" fill="#1e40af"/>
      <rect x="12" y="5.5" width="5.5" height="19" rx="2.5" fill="white"/>
      <rect x="5.5" y="12" width="19" height="5.5" rx="2.5" fill="white"/>
    </svg>
  )
}

const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: '⊞' },
  { to: '/analytics', label: 'Analytics', icon: '📊' },
  { to: '/digital-triplet', label: 'Digital Triplet', icon: '🧬' },
  { to: '/cloud-monitor', label: 'Cloud Monitor', icon: '☁' },
]

export default function Navbar({ onLogout }) {
  const { connected } = useVitals()
  const navigate = useNavigate()

  return (
    <nav style={{
      background: '#ffffff',
      borderBottom: '1px solid #e2e8f0',
      padding: '0 24px',
      height: 60,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      position: 'sticky', top: 0, zIndex: 1000,
      boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
    }}>
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 200 }}>
        <HospitalCrossIcon />
        <div>
          <div style={{ fontWeight: 800, fontSize: 14, color: '#1e40af', letterSpacing: '-0.2px' }}>
            VirtualCare Monitor
          </div>
          <div style={{ fontSize: 10, color: '#94a3b8' }}>AI Powered Hospital IoT System</div>
        </div>
      </div>

      {/* Nav links */}
      <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
        {NAV_LINKS.map(link => (
          <NavLink
            key={link.to}
            to={link.to}
            style={({ isActive }) => ({
              padding: '7px 14px',
              borderRadius: 7,
              fontSize: 13,
              fontWeight: isActive ? 700 : 500,
              color: isActive ? '#1e40af' : '#475569',
              background: isActive ? '#eff6ff' : 'transparent',
              textDecoration: 'none',
              display: 'flex', alignItems: 'center', gap: 6,
              transition: 'all 0.15s',
              border: isActive ? '1px solid #bfdbfe' : '1px solid transparent',
            })}
          >
            <span style={{ fontSize: 12 }}>{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </div>

      {/* Right side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 200, justifyContent: 'flex-end' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '5px 10px', borderRadius: 7,
          background: '#f8fafc', border: '1px solid #e2e8f0',
          color: '#475569', fontSize: 13,
        }}>
          🕐 <ClockDisplay />
        </div>

        {connected ? (
          <span className="live-badge">
            <span className="dot dot-green" />
            LIVE
          </span>
        ) : (
          <span className="offline-badge">
            <span className="dot dot-amber" />
            OFFLINE
          </span>
        )}

        <button
          onClick={() => {
            if (onLogout) onLogout()
            navigate('/login')
          }}
          style={{
            background: 'none', border: '1px solid #e2e8f0',
            borderRadius: 7, padding: '5px 12px',
            color: '#64748b', fontSize: 12, cursor: 'pointer',
            fontFamily: 'inherit', fontWeight: 500,
            transition: 'all 0.15s',
          }}
          onMouseOver={e => e.currentTarget.style.background = '#f1f5f9'}
          onMouseOut={e => e.currentTarget.style.background = 'none'}
        >
          Sign Out
        </button>
      </div>
    </nav>
  )
}
