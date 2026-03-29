import { useRef, useEffect, useCallback } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const PATIENT_POSITIONS = [[-3.2,0,-2],[-3.2,0,2],[0,0,0],[3.2,0,-2],[3.2,0,2]]
const STATUS_COLORS = { STABLE:0x16a34a, WARNING:0xd97706, CRITICAL:0xdc2626 }

export default function HospitalRoom3D({ vitals=[], selectedId, onSelectPatient }) {
  const canvasRef     = useRef(null)
  const sceneRef      = useRef(null)
  const rendererRef   = useRef(null)
  const cameraRef     = useRef(null)
  const controlsRef   = useRef(null)
  const bedsRef       = useRef({})
  const monitorsRef   = useRef({})
  const frameRef      = useRef(null)
  const raycasterRef  = useRef(new THREE.Raycaster())
  const mouseRef      = useRef(new THREE.Vector2())
  const clockRef      = useRef(new THREE.Clock())

  const initScene = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    // Scene — muted navy rather than pitch black
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xf8fafc)
    scene.fog = new THREE.Fog(0xf8fafc, 18, 32)
    sceneRef.current = scene

    // Camera — close enough to see all beds without zooming
    const w = canvas.clientWidth || 800, h = canvas.clientHeight || 500
    const camera = new THREE.PerspectiveCamera(52, w / h, 0.1, 60)
    camera.position.set(0, 5.5, 9)
    camera.lookAt(0, 0.4, 0)
    cameraRef.current = camera

    // Renderer
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    renderer.setSize(w, h, false)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.4
    rendererRef.current = renderer

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.minDistance = 4
    controls.maxDistance = 18
    controls.maxPolarAngle = Math.PI / 2.1
    controls.target.set(0, 0.3, 0)
    controlsRef.current = controls

    // Lighting — bright, clinical feel
    scene.add(new THREE.AmbientLight(0xe8f0ff, 1.0))

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.0)
    keyLight.position.set(4, 10, 6)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.setScalar(2048)
    keyLight.shadow.camera.near = 0.5
    keyLight.shadow.camera.far = 30
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xadd8ff, 1.0)
    fillLight.position.set(-5, 6, -4)
    scene.add(fillLight)

    // Overhead ceiling lights above each bed column
    ;[-3.2, 0, 3.2].forEach(x => {
      const pt = new THREE.PointLight(0xfff8f0, 1.8, 9)
      pt.position.set(x, 4.5, 0)
      scene.add(pt)
    })

    buildRoom(scene)
    buildBeds(scene)
  }, [])

  function buildRoom(scene) {
    // Floor — clinical light tile
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8, metalness: 0.05 })
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 16), floorMat)
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)

    // Subtle grid
    const grid = new THREE.GridHelper(22, 22, 0xcbd5e1, 0xe2e8f0)
    grid.position.y = 0.001
    scene.add(grid)

    // Back wall only (open plan — no front wall)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 6, 0.2), wallMat)
    backWall.position.set(0, 3, -8)
    scene.add(backWall)

    // Side walls
    const sideGeo = new THREE.BoxGeometry(0.2, 6, 16)
    const lWall = new THREE.Mesh(sideGeo, wallMat)
    lWall.position.set(-11, 3, 0)
    scene.add(lWall)
    const rWall = new THREE.Mesh(sideGeo, wallMat)
    rWall.position.set(11, 3, 0)
    scene.add(rWall)

    // Blue accent strip on back wall
    const accentMat = new THREE.MeshBasicMaterial({ color: 0x1e40af })
    const accent = new THREE.Mesh(new THREE.BoxGeometry(22, 0.08, 0.05), accentMat)
    accent.position.set(0, 1.4, -7.9)
    scene.add(accent)
  }

  function buildBeds(scene) {
    PATIENT_POSITIONS.forEach(([x, y, z], i) => {
      const pid = i + 1
      const group = new THREE.Group()
      group.position.set(x, y, z)

      // Bed frame — steel blue
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 })
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 2.1), frameMat)
      frame.position.y = 0.42; frame.castShadow = true
      group.add(frame)

      // Mattress — clean white
      const mattMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 1.95), mattMat)
      mattress.position.y = 0.54; mattress.castShadow = true
      group.add(mattress)

      // Pillow
      const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.3), pillowMat)
      pillow.position.set(0, 0.625, -0.75)
      group.add(pillow)

      // Blue bed sheet stripe
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.9 })
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.015, 0.8), stripeMat)
      stripe.position.set(0, 0.595, 0.35)
      group.add(stripe)

      // Headboard
      const hbMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.2, roughness: 0.8 })
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.65, 0.08), hbMat)
      headboard.position.set(0, 0.76, -1.09)
      group.add(headboard)

      // Legs
      const legMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.15 })
      const legGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8)
      ;[[-0.43,0,-0.88],[0.43,0,-0.88],[-0.43,0,0.88],[0.43,0,0.88]].forEach(([lx,,lz]) => {
        const leg = new THREE.Mesh(legGeo, legMat)
        leg.position.set(lx, 0.21, lz)
        group.add(leg)
      })

      // Selection glow outline (invisible by default)
      const outlineMat = new THREE.MeshBasicMaterial({ color:0x2563eb, side:THREE.BackSide, transparent:true, opacity:0 })
      const outline = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 2.25), outlineMat)
      outline.position.y = 0.42
      group.add(outline)
      group.userData.outline = outline

      // Monitor pole + screen
      const monGroup = buildMonitor(pid)
      monGroup.position.set(0.6, 1.35, -0.7)
      group.add(monGroup)
      monitorsRef.current[pid] = monGroup

      group.userData.patientId = pid
      group.traverse(c => { c.userData.patientId = pid })
      bedsRef.current[pid] = group
      scene.add(group)
    })
  }

  function buildMonitor(pid) {
    const group = new THREE.Group()

    // Pole
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 8), poleMat)
    pole.position.y = -0.5
    group.add(pole)

    // Screen body
    const screenMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.6 })
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.04), screenMat)
    group.add(screen)

    // Screen border (blue)
    const borderEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.7, 0.45, 0.04))
    const border = new THREE.LineSegments(borderEdges, new THREE.LineBasicMaterial({ color: 0x2563eb }))
    group.add(border)

    // Patient ID canvas texture
    const cv = document.createElement('canvas')
    cv.width = 256; cv.height = 128
    const ctx = cv.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 256, 128)
    ctx.font = 'bold 26px monospace'
    ctx.fillStyle = '#1e40af'
    ctx.textAlign = 'center'
    ctx.fillText(`P${pid}`, 128, 48)
    ctx.font = '15px sans-serif'
    ctx.fillStyle = '#64748b'
    ctx.fillText('PATIENT', 128, 80)

    const tex = new THREE.CanvasTexture(cv)
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.37),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    )
    label.position.z = 0.025
    group.add(label)

    group.userData.ctx = ctx
    group.userData.tex = tex
    group.userData.cv = cv

    // Soft glow
    const glow = new THREE.PointLight(0x2563eb, 0.6, 2.5)
    glow.position.z = 0.3
    group.add(glow)
    group.userData.glow = glow

    return group
  }

  // Update monitor labels & selection from vitals
  useEffect(() => {
    vitals.forEach(v => {
      const bed = bedsRef.current[v.patient_id]
      const mon = monitorsRef.current[v.patient_id]
      if (!bed || !mon) return

      const col = STATUS_COLORS[v.status] || STATUS_COLORS.STABLE
      const glow = mon.userData.glow
      if (glow) glow.color.setHex(col)

      const { ctx, tex, cv } = mon.userData
      if (ctx && cv) {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, 256, 128)
        ctx.font = 'bold 20px monospace'
        ctx.fillStyle = '#1e40af'
        ctx.textAlign = 'center'
        ctx.fillText(`P${v.patient_id} · ${v.name?.split(' ')[0] || ''}`, 128, 30)
        const scol = v.status === 'CRITICAL' ? '#dc2626' : v.status === 'WARNING' ? '#d97706' : '#16a34a'
        ctx.font = 'bold 14px sans-serif'
        ctx.fillStyle = scol
        ctx.fillText(`HR: ${v.heart_rate} BPM  SpO₂: ${v.spo2}%`, 128, 58)
        ctx.font = '13px sans-serif'
        ctx.fillStyle = '#475569'
        ctx.fillText(`BP: ${v.real_bp} mmHg  ${v.status}`, 128, 82)
        tex.needsUpdate = true
      }

      const outline = bed.userData.outline
      if (outline) outline.material.opacity = selectedId === v.patient_id ? 0.85 : 0
    })
  }, [vitals, selectedId])

  // Click
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const handleClick = e => {
      const rect = canvas.getBoundingClientRect()
      mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current)
      const meshes = []
      Object.values(bedsRef.current).forEach(g => g.traverse(c => { if (c.isMesh) meshes.push(c) }))
      const hits = raycasterRef.current.intersectObjects(meshes)
      if (hits.length > 0) {
        const pid = hits[0].object.userData.patientId
        if (pid) onSelectPatient(pid)
      }
    }
    canvas.addEventListener('click', handleClick)
    return () => canvas.removeEventListener('click', handleClick)
  }, [onSelectPatient])

  // Resize
  useEffect(() => {
    const onResize = () => {
      const canvas = canvasRef.current, r = rendererRef.current, cam = cameraRef.current
      if (!canvas || !r || !cam) return
      const w = canvas.clientWidth, h = canvas.clientHeight
      r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix()
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Init + animate
  useEffect(() => {
    initScene()
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate)
      const t = clockRef.current.getElapsedTime()
      Object.values(monitorsRef.current).forEach((m, i) => {
        m.position.y = 1.35 + Math.sin(t * 1.2 + i * 1.1) * 0.045
      })
      controlsRef.current?.update()
      rendererRef.current?.render(sceneRef.current, cameraRef.current)
    }
    animate()
    return () => { cancelAnimationFrame(frameRef.current); rendererRef.current?.dispose() }
  }, [initScene])

  return (
    <div style={{ width:'100%', height:'100%', position:'relative' }}>
      <canvas ref={canvasRef} style={{ width:'100%', height:'100%', display:'block', cursor:'grab' }} />
      <div style={{
        position:'absolute', bottom:10, left:'50%', transform:'translateX(-50%)',
        background:'rgba(255,255,255,0.95)',
        color:'#475569', fontSize:12, fontWeight: 500, padding:'6px 16px', borderRadius:20,
        boxShadow:'0 2px 6px rgba(0,0,0,0.1)', border:'1px solid #e2e8f0',
        whiteSpace:'nowrap',
      }}>
        🖱 Drag to orbit · Scroll to zoom · Click bed to select
      </div>
    </div>
  )
}
