import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react'

const WS_URL = 'ws://localhost:8000/ws/vitals'

const VitalsContext = createContext(null)

export function VitalsProvider({ children }) {
  const [vitals, setVitals] = useState([])
  const [connected, setConnected] = useState(false)
  const [modelAccuracy, setModelAccuracy] = useState(null)
  const wsRef = useRef(null)
  const reconnectTimer = useRef(null)

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      console.log('[WS] Connected')
    }

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data)
        if (msg.type === 'vitals') {
          setVitals(msg.data)
        }
      } catch (err) {
        console.error('[WS] Parse error:', err)
      }
    }

    ws.onerror = () => {
      setConnected(false)
    }

    ws.onclose = () => {
      setConnected(false)
      console.log('[WS] Disconnected — reconnecting in 3s...')
      reconnectTimer.current = setTimeout(connect, 3000)
    }
  }, [])

  useEffect(() => {
    connect()

    // Fetch model accuracy separately
    fetch('http://localhost:8000/model/accuracy')
      .then(r => r.json())
      .then(setModelAccuracy)
      .catch(() => {})

    return () => {
      clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
    }
  }, [connect])

  return (
    <VitalsContext.Provider value={{ vitals, connected, modelAccuracy }}>
      {children}
    </VitalsContext.Provider>
  )
}

export function useVitals() {
  const ctx = useContext(VitalsContext)
  if (!ctx) throw new Error('useVitals must be inside VitalsProvider')
  return ctx
}

export function usePatientHistory(patientId) {
  const [history, setHistory] = useState([])

  useEffect(() => {
    if (!patientId) return
    const fetchHistory = () => {
      fetch(`http://localhost:8000/patient/${patientId}/history`)
        .then(r => r.json())
        .then(d => setHistory(d.readings || []))
        .catch(() => {})
    }
    fetchHistory()
    const interval = setInterval(fetchHistory, 4000)
    return () => clearInterval(interval)
  }, [patientId])

  return history
}
