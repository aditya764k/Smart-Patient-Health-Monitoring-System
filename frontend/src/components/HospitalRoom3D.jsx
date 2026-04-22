import { useRef, useEffect, useCallback } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

const PATIENT_POSITIONS = [[-3.2,0,-2],[-3.2,0,2],[0,0,0],[3.2,0,-2],[3.2,0,2]]
const STATUS_COLORS = { STABLE:0x16a34a, WARNING:0xd97706, CRITICAL:0xdc2626 }

// Build a lying patient figure on top of a bed group
function buildPatientBody(group) {
  const skinMat  = new THREE.MeshStandardMaterial({ color: 0xf4c591, roughness: 0.85, metalness: 0.0 })
  const gownMat  = new THREE.MeshStandardMaterial({ color: 0xbfdbfe, roughness: 0.9 }) // light-blue hospital gown
  const hairMat  = new THREE.MeshStandardMaterial({ color: 0x3b1f0f, roughness: 1.0 })

  const patientGroup = new THREE.Group()
  // Lie along Z axis — head at -0.7, feet at +0.7
  // Y base is on the mattress surface (0.60)

  const Y = 0.60  // mattress top

  // Torso — capsule lying along Z
  const torsoGeo = new THREE.CapsuleGeometry(0.12, 0.55, 8, 12)
  const torso = new THREE.Mesh(torsoGeo, gownMat)
  torso.rotation.x = Math.PI / 2    // lie flat
  torso.position.set(0, Y + 0.13, 0.02)
  torso.castShadow = true
  patientGroup.add(torso)

  // Head — sphere
  const headGeo = new THREE.SphereGeometry(0.115, 16, 16)
  const head = new THREE.Mesh(headGeo, skinMat)
  head.position.set(0, Y + 0.17, -0.72)
  head.castShadow = true
  patientGroup.add(head)

  // Hair cap
  const hairGeo = new THREE.SphereGeometry(0.118, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)
  const hair = new THREE.Mesh(hairGeo, hairMat)
  hair.position.set(0, Y + 0.17, -0.72)
  hair.rotation.x = 0.2
  patientGroup.add(hair)

  // Arms — thin capsules angled slightly outward
  const armGeo = new THREE.CapsuleGeometry(0.045, 0.38, 6, 8)
  const lArm = new THREE.Mesh(armGeo, skinMat)
  lArm.rotation.x = Math.PI / 2
  lArm.position.set(-0.2, Y + 0.10, 0.05)
  lArm.castShadow = true
  patientGroup.add(lArm)

  const rArm = new THREE.Mesh(armGeo, skinMat)
  rArm.rotation.x = Math.PI / 2
  rArm.position.set(0.2, Y + 0.10, 0.05)
  rArm.castShadow = true
  patientGroup.add(rArm)

  // Legs — two capsules
  const legGeo = new THREE.CapsuleGeometry(0.058, 0.44, 6, 8)
  const lLeg = new THREE.Mesh(legGeo, gownMat)
  lLeg.rotation.x = Math.PI / 2
  lLeg.position.set(-0.09, Y + 0.10, 0.56)
  lLeg.castShadow = true
  patientGroup.add(lLeg)

  const rLeg = new THREE.Mesh(legGeo, gownMat)
  rLeg.rotation.x = Math.PI / 2
  rLeg.position.set(0.09, Y + 0.10, 0.56)
  rLeg.castShadow = true
  patientGroup.add(rLeg)

  // Status glow aura — thin flat ring on mattress level, colored by status
  const auraGeo = new THREE.RingGeometry(0.28, 0.35, 32)
  const auraMat = new THREE.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  const aura = new THREE.Mesh(auraGeo, auraMat)
  aura.rotation.x = -Math.PI / 2
  aura.position.set(0, Y - 0.02, 0)
  patientGroup.add(aura)

  // Store aura for status updates
  patientGroup.userData.auraMat = auraMat

  group.add(patientGroup)
  return patientGroup
}

export default function HospitalRoom3D({ vitals=[], selectedId, onSelectPatient }) {
  const canvasRef     = useRef(null)
  const sceneRef      = useRef(null)
  const rendererRef   = useRef(null)
  const cameraRef     = useRef(null)
  const controlsRef   = useRef(null)
  const bedsRef       = useRef({})
  const monitorsRef   = useRef({})
  const patientsRef   = useRef({})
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

      // Patient body lying on bed
      const patientBody = buildPatientBody(group)
      patientsRef.current[pid] = patientBody

      group.userData.patientId = pid
      group.traverse(c => { c.userData.patientId = pid })
      bedsRef.current[pid] = group
      scene.add(group)
    })
  }

  function buildMonitor(pid) {
    const group = new THREE.Group()

    // Pole
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.2 })
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 8), poleMat)
    pole.position.y = -0.5
    group.add(pole)

    // Screen housing — dark charcoal (ICU monitor look)
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.49, 0.055), housingMat)
    group.add(housing)

    // Screen bezel rim — thin blue accent
    const bezelEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.74, 0.49, 0.055))
    const bezel = new THREE.LineSegments(bezelEdges, new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 2 }))
    group.add(bezel)

    // ICU monitor canvas — dark screen with vivid vital text
    const cv = document.createElement('canvas')
    cv.width = 320; cv.height = 180
    const ctx = cv.getContext('2d')

    // Dark background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 180)
    grad.addColorStop(0, '#0f172a')
    grad.addColorStop(1, '#1e293b')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 320, 180)

    // Top bar — patient ID
    ctx.fillStyle = '#0ea5e9'
    ctx.fillRect(0, 0, 320, 32)
    ctx.font = 'bold 18px monospace'
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.fillText(`PATIENT  P${pid}`, 160, 22)

    // HR row
    ctx.font = 'bold 11px monospace'
    ctx.fillStyle = '#4ade80'
    ctx.textAlign = 'left'
    ctx.fillText('♥ HR', 10, 62)
    ctx.font = 'bold 28px monospace'
    ctx.fillStyle = '#4ade80'
    ctx.fillText('---', 60, 72)
    ctx.font = '10px monospace'
    ctx.fillStyle = '#86efac'
    ctx.fillText('BPM', 140, 62)

    // SpO2 row
    ctx.font = 'bold 11px monospace'
    ctx.fillStyle = '#38bdf8'
    ctx.textAlign = 'left'
    ctx.fillText('SpO₂', 10, 105)
    ctx.font = 'bold 28px monospace'
    ctx.fillStyle = '#38bdf8'
    ctx.fillText('---', 60, 115)
    ctx.font = '10px monospace'
    ctx.fillStyle = '#7dd3fc'
    ctx.fillText('%', 140, 105)

    // BP row
    ctx.font = 'bold 11px monospace'
    ctx.fillStyle = '#fb923c'
    ctx.fillText('BP', 190, 62)
    ctx.font = 'bold 18px monospace'
    ctx.fillStyle = '#fb923c'
    ctx.fillText('---', 220, 72)
    ctx.font = '9px monospace'
    ctx.fillStyle = '#fdba74'
    ctx.fillText('mmHg', 270, 62)

    // Status
    ctx.font = 'bold 11px monospace'
    ctx.fillStyle = '#4ade80'
    ctx.textAlign = 'center'
    ctx.fillText('STABLE', 160, 150)

    // Bottom line
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(0, 135); ctx.lineTo(320, 135); ctx.stroke()

    const tex = new THREE.CanvasTexture(cv)
    const display = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.41),
      new THREE.MeshBasicMaterial({ map: tex })
    )
    display.position.z = 0.03
    group.add(display)

    group.userData.ctx = ctx
    group.userData.tex = tex
    group.userData.cv  = cv

    // Strong status-colored glow — visible from any angle
    const glow = new THREE.PointLight(0x0ea5e9, 2.5, 4.0)
    glow.position.set(0, 0, 0.5)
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
      if (glow) { glow.color.setHex(col); glow.intensity = 2.8 }

      const { ctx, tex, cv } = mon.userData
      if (ctx && cv) {
        const W = cv.width, H = cv.height
        const scol = v.status === 'CRITICAL' ? '#dc2626' : v.status === 'WARNING' ? '#d97706' : '#16a34a'

        // Dark gradient bg
        const grad = ctx.createLinearGradient(0, 0, 0, H)
        grad.addColorStop(0, '#0f172a'); grad.addColorStop(1, '#1e293b')
        ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H)

        // Top header bar — colored by status
        ctx.fillStyle = scol; ctx.fillRect(0, 0, W, 32)
        ctx.font = 'bold 17px monospace'; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'
        ctx.fillText(`P${v.patient_id}  ${v.name?.split(' ')[0] || 'PATIENT'}`, W / 2, 22)

        // Divider
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(W / 2, 36); ctx.lineTo(W / 2, 130); ctx.stroke()

        // ── Left column: HR & SpO2 ───────────────────────────────────
        // HR label
        ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#4ade80'; ctx.textAlign = 'left'
        ctx.fillText('♥ HR', 10, 52)
        // HR value
        ctx.font = 'bold 30px monospace'; ctx.fillStyle = '#4ade80'
        ctx.fillText(String(v.heart_rate ?? '---'), 10, 82)
        // HR unit
        ctx.font = '9px monospace'; ctx.fillStyle = '#86efac'
        ctx.fillText('BPM', 10, 96)

        // SpO2 label
        ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#38bdf8'
        ctx.fillText('SpO₂', 10, 118)
        // SpO2 value
        ctx.font = 'bold 24px monospace'; ctx.fillStyle = '#38bdf8'
        ctx.fillText(`${v.spo2 ?? '--'}%`, 10, 142)

        // ── Right column: BP & Temp ──────────────────────────────────
        // BP label
        ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#fb923c'; ctx.textAlign = 'left'
        ctx.fillText('BP', W / 2 + 10, 52)
        // BP value  
        ctx.font = 'bold 22px monospace'; ctx.fillStyle = '#fb923c'
        ctx.fillText(`${v.real_bp ?? '--'}`, W / 2 + 10, 78)
        ctx.font = '9px monospace'; ctx.fillStyle = '#fdba74'
        ctx.fillText('mmHg', W / 2 + 10, 92)

        // Temp label
        ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#e879f9'
        ctx.fillText('TEMP', W / 2 + 10, 114)
        // Temp value
        ctx.font = 'bold 22px monospace'; ctx.fillStyle = '#e879f9'
        ctx.fillText(`${v.temperature?.toFixed(1) ?? '--'}°`, W / 2 + 10, 140)

        // Bottom status strip
        ctx.fillStyle = scol + '33'; ctx.fillRect(0, 152, W, H - 152)
        ctx.font = 'bold 12px monospace'; ctx.fillStyle = scol; ctx.textAlign = 'center'
        ctx.fillText(`● ${v.status}`, W / 2, 168)

        tex.needsUpdate = true
      }

      const outline = bed.userData.outline
      if (outline) outline.material.opacity = selectedId === v.patient_id ? 0.85 : 0

      // Update patient aura color and posture based on activity
      const patient = patientsRef.current[v.patient_id]
      if (patient) {
        if (patient.userData.auraMat) {
          patient.userData.auraMat.color.setHex(col)
        }

        const act = v.activity ?? 0
        let targetX = 0, targetY = 0, targetZ = 0, targetRotX = 0
        
        if (act >= 6) {
          // Out of Bed / Walking (stands beside bed)
          // +90 deg rotation pitches the body backwards relative to lying face up, which makes the head (z=-0.7) point to +Y.
          targetRotX = Math.PI / 2
          targetX = 1.0     // Right side of bed
          targetY = 0.56    // Shift up by 0.56 so feet (at -0.56 after rotation) touch the floor (Y=0)
          targetZ = -0.6    // Cancel out the forward shift caused by rotation
        } else if (act >= 3) {
          // Sitting Up / Awake (torso inclined up in bed)
          targetRotX = Math.PI / 4 // 45 degrees Up
          targetX = 0
          targetY = 0.18    // Lift hips back up to mattress level
          targetZ = -0.25   // Shift slightly back towards pillow
        } else {
          // Lying Down / Resting
          targetRotX = 0
          targetX = 0
          targetY = 0
          targetZ = 0
        }
        
        patient.userData.targetAnim = { x: targetX, y: targetY, z: targetZ, rx: targetRotX }
      }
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
      
      // Smoothly animate patients based on their target posture
      Object.values(patientsRef.current).forEach(p => {
        const tgt = p.userData.targetAnim
        if (tgt) {
          p.position.x += (tgt.x - p.position.x) * 0.06
          p.position.y += (tgt.y - p.position.y) * 0.06
          p.position.z += (tgt.z - p.position.z) * 0.06
          p.rotation.x += (tgt.rx - p.rotation.x) * 0.06
          
          // Add breathing/wobble animation
          if (Math.abs(tgt.rx) < 0.1) { // Lying down
             p.position.y += Math.sin(t * 2) * 0.0004
          } else if (tgt.rx > 1.0) { // Walking/Standing (PI/2 is ~1.57)
             p.position.y += Math.abs(Math.sin(t * 4)) * 0.003
          }
        }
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
