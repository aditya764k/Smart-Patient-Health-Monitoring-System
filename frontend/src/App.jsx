import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Navbar from './components/Navbar'
import Dashboard from './pages/Dashboard'
import Analytics from './pages/Analytics'
import DigitalTriplet from './pages/DigitalTriplet'
import CloudMonitor from './pages/CloudMonitor'
import LandingPage from './pages/LandingPage'
import { VitalsProvider } from './hooks/useWebSocket'

function ProtectedLayout({ children, onLogout }) {
  return (
    <VitalsProvider>
      <Navbar onLogout={onLogout} />
      {children}
    </VitalsProvider>
  )
}

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={
          isLoggedIn
            ? <Navigate to="/dashboard" replace />
            : <LandingPage onLogin={() => setIsLoggedIn(true)} />
        } />
        <Route path="/*" element={
          !isLoggedIn
            ? <Navigate to="/login" replace />
            : (
              <ProtectedLayout onLogout={() => setIsLoggedIn(false)}>
                <Routes>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/digital-triplet" element={<DigitalTriplet />} />
                  <Route path="/cloud-monitor" element={<CloudMonitor />} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </ProtectedLayout>
            )
        } />
        <Route path="/" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
