import { useEffect, useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Eraser,
  Hand,
  Info,
  Layers,
  PenTool,
  Plus,
  RotateCcw,
  ScanFace,
  Search,
  Shuffle,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  appendInkPoint,
  beginVerticalHoist,
  clearAllInk,
  createInitialWorld,
  endInkStroke,
  endPointerInteraction,
  eraseInkAt,
  handleDoubleTap,
  MARKER_COLORS,
  movePointerInteraction,
  releaseVerticalHoist,
  removePiece,
  resizeWorld,
  rotatePieceByWheel,
  scatterWorld,
  SPAWN_PRESETS,
  spawnLetterPiece,
  spawnPieceFromPreset,
  startInkStroke,
  startPointerInteraction,
  stepWorld,
  type InteractionMode,
  type SpawnPreset,
  type TableWorld,
} from '../lib/lightTableEngine'
import { renderLightTable } from '../lib/lightTableRenderer'
import { isSfxEnabled, playClick, setSfxEnabled, unlockAudio } from '../lib/sound'

export const Route = createFileRoute('/light-table')({
  component: LightTablePage,
})

function PresetSwatch({ preset }: { preset: SpawnPreset }) {
  const fill = preset.color
  const stroke = preset.edgeColor

  switch (preset.kind) {
    case 'disc':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <circle cx="16" cy="16" r="11" fill={fill} fillOpacity="0.88" stroke={stroke} strokeWidth="1.2" />
        </svg>
      )
    case 'marble':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <circle cx="11" cy="14" r="5.5" fill="#38d8f7" fillOpacity="0.9" />
          <circle cx="21" cy="13" r="5" fill="#f536d8" fillOpacity="0.88" />
          <circle cx="16" cy="22" r="5" fill="#faf034" fillOpacity="0.92" />
        </svg>
      )
    case 'ring':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <circle cx="16" cy="16" r="9.5" fill="none" stroke={fill} strokeWidth="5.2" strokeOpacity="0.85" />
        </svg>
      )
    case 'triangle':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <polygon points="16,5 27,26 5,26" fill={fill} fillOpacity="0.86" stroke={stroke} strokeWidth="1.2" />
        </svg>
      )
    case 'crescent':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M21 6 A11 11 0 1 0 21 26 A8.5 8.5 0 1 1 21 6 Z" fill={fill} fillOpacity="0.88" stroke={stroke} strokeWidth="1.1" />
        </svg>
      )
    case 'spiral':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M16 16 C16 13 20 13 20 16 C20 20 12 21 11 16 C10 10 22 8 24 16 C25 22 15 26 9 22" fill="none" stroke={fill} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      )
    case 'perforated':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M5 9 H27 V23 H5 Z M11 16 A2.5 2.5 0 1 0 11 15.99 Z M21 16 A3 3 0 1 0 21 15.99 Z" fill={fill} fillRule="evenodd" fillOpacity="0.86" stroke={stroke} strokeWidth="1" />
        </svg>
      )
    case 'comb':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M5 10 H27 V15 H24 V23 H22 V15 H19 V23 H17 V15 H14 V23 H12 V15 H9 V23 H7 V15 H5 Z" fill={fill} fillOpacity="0.88" stroke={stroke} strokeWidth="0.9" />
        </svg>
      )
    case 'polarizer':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="4" y="6" width="15" height="15" rx="1.2" fill="#d3d9e0" fillOpacity="0.75" stroke="#8a94a0" strokeWidth="1" />
          <rect x="13" y="11" width="15" height="15" rx="1.2" fill="#d3d9e0" fillOpacity="0.75" stroke="#8a94a0" strokeWidth="1" />
          <rect x="13" y="11" width="6" height="10" fill="#181a1f" fillOpacity="0.85" />
        </svg>
      )
    case 'reeded-glass':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="5" y="7" width="22" height="18" rx="1.5" fill="#e6eff5" stroke="#8aa2b5" strokeWidth="1.2" />
          <path d="M9 7 V25 M13 7 V25 M17 7 V25 M21 7 V25 M25 7 V25" stroke="#8aa2b5" strokeWidth="1" strokeOpacity="0.65" />
        </svg>
      )
    case 'frosted-glass':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="6" y="7" width="20" height="18" rx="2" fill="#f1f4f8" stroke="#adb6c2" strokeWidth="1.3" strokeDasharray="3 1.5" />
        </svg>
      )
    case 'moire-lines':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="5" y="6" width="22" height="20" rx="1" fill="none" stroke="#8892a0" strokeWidth="0.9" />
          <path d="M8 6 V26 M12 6 V26 M16 6 V26 M20 6 V26 M24 6 V26" stroke="#222730" strokeWidth="1.1" />
          <path d="M7 6 L25 26 M12 6 L27 23 M5 10 L20 26" stroke="#222730" strokeWidth="0.8" strokeOpacity="0.55" />
        </svg>
      )
    case 'moire-rings':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <circle cx="16" cy="16" r="11" fill="none" stroke="#222730" strokeWidth="1.1" />
          <circle cx="16" cy="16" r="7.5" fill="none" stroke="#222730" strokeWidth="1.1" />
          <circle cx="16" cy="16" r="4" fill="none" stroke="#222730" strokeWidth="1.1" />
        </svg>
      )
    case 'dichroic':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <defs>
            <linearGradient id="dichSw" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#3de8ee" />
              <stop offset="50%" stopColor="#f8e443" />
              <stop offset="100%" stopColor="#ec36d6" />
            </linearGradient>
          </defs>
          <polygon points="16,4 27,12 23,26 9,26 5,12" fill="url(#dichSw)" fillOpacity="0.88" stroke="#9932c9" strokeWidth="1.1" />
        </svg>
      )
    case 'stepped-wedge':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="4" y="9" width="6" height="14" fill="#46c6f5" fillOpacity="0.28" />
          <rect x="10" y="9" width="6" height="14" fill="#46c6f5" fillOpacity="0.52" />
          <rect x="16" y="9" width="6" height="14" fill="#46c6f5" fillOpacity="0.74" />
          <rect x="22" y="9" width="6" height="14" fill="#1898d4" fillOpacity="0.92" />
          <rect x="4" y="9" width="24" height="14" fill="none" stroke="#0c7eb8" strokeWidth="1" />
        </svg>
      )
    case 'acetate':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="5" y="7" width="22" height="18" rx="1" fill="#edf5fb" fillOpacity="0.45" stroke="#8aa3b8" strokeWidth="1.1" />
          <path d="M9 18 Q13 12 17 16 T24 14" fill="none" stroke="#ec2ad4" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'eraser':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="5" y="10" width="22" height="10" rx="1.5" fill="#ebe5da" stroke="#a69e92" strokeWidth="1.1" />
          <rect x="5" y="19" width="22" height="4" rx="1" fill="#47433e" />
        </svg>
      )
    case 'leaf':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M16 27 C7 22 7 11 16 4 C25 11 25 22 16 27 Z" fill="#7ab35c" fillOpacity="0.82" stroke="#487330" strokeWidth="1.1" />
          <path d="M16 28 V7" stroke="#487330" strokeWidth="1.2" />
        </svg>
      )
    case 'key':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <circle cx="10" cy="16" r="5" fill="none" stroke="#2b2824" strokeWidth="2.4" />
          <path d="M15 16 H27 M22 16 V21 M25 16 V20" stroke="#2b2824" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )
    case 'paperclip':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M10 14 H21 A3 3 0 0 1 21 20 H9 A4 4 0 0 1 9 12 H23 A4.5 4.5 0 0 1 23 21 H14" fill="none" stroke="#25282e" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )
    case 'letter':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <text x="16" y="23" textAnchor="middle" fontSize="20" fontWeight="800" fill={fill} fillOpacity="0.88">
            {preset.glyph || 'A'}
          </text>
        </svg>
      )
    case 'mesh':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path
            d="M11 6 C21 5 26 12 24 20 C22 27 11 27 8 20 C6 14 7 7 11 6 Z"
            fill="none"
            stroke={stroke}
            strokeWidth="1.2"
            strokeDasharray="2 2"
          />
          <path d="M9 12 L22 22 M12 8 L24 17 M8 17 L18 25 M21 8 L9 20 M24 13 L13 24" stroke={fill} strokeWidth="0.9" strokeOpacity="0.7" />
        </svg>
      )
    case 'folded-u':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M6 22 L10 10 L22 10 L26 22" fill={fill} fillOpacity="0.45" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="9" y="10" width="14" height="8" fill={fill} fillOpacity="0.82" stroke={stroke} strokeWidth="1" />
        </svg>
      )
    case 'folded-arch':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M6 23 L6 10 L26 10 L26 23" fill="none" stroke={fill} strokeWidth="3.2" strokeLinejoin="round" />
        </svg>
      )
    case 'folded-l':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M8 6 L8 24 L25 24 L25 17 L15 17 L15 6 Z" fill={fill} fillOpacity="0.85" stroke={stroke} strokeWidth="1.2" />
        </svg>
      )
    case 'chromatic-cube':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <polygon points="16,4 26,10 16,16 6,10" fill="#faf038" fillOpacity="0.85" />
          <polygon points="6,10 16,16 16,28 6,22" fill="#f236d4" fillOpacity="0.82" />
          <polygon points="26,10 16,16 16,28 26,22" fill="#3ad8f7" fillOpacity="0.85" />
        </svg>
      )
    case 'glasses':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="4" y="11" width="10" height="8" rx="3" fill="none" stroke={stroke} strokeWidth="1.8" />
          <rect x="18" y="11" width="10" height="8" rx="3" fill="none" stroke={stroke} strokeWidth="1.8" />
          <path d="M14 14 Q16 12 18 14" fill="none" stroke={stroke} strokeWidth="1.6" />
        </svg>
      )
    case 'mirror':
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="6" y="6" width="20" height="20" rx="1.5" fill="#4f4034" stroke="#362a21" strokeWidth="1.2" />
          <circle cx="16" cy="13.5" r="3.4" fill="#d9cbbd" fillOpacity="0.35" />
          <path d="M10.5 23 C11.5 18.8 20.5 18.8 21.5 23" fill="#d9cbbd" fillOpacity="0.3" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <rect x="6" y="8" width="20" height="16" rx="1.5" fill={fill} fillOpacity="0.88" stroke={stroke} strokeWidth="1.2" />
        </svg>
      )
  }
}

function LightTablePage() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const worldRef = useRef<TableWorld | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const cameraActiveRef = useRef(false)
  const cameraBusyRef = useRef(false)
  const cameraToastTimerRef = useRef<number | null>(null)
  const handCursorRef = useRef(true)
  const markerColorRef = useRef<string>(MARKER_COLORS[0].hex)
  const drawEraserRef = useRef(false)
  const isDrawingRef = useRef(false)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const lastTapRef = useRef<{ time: number; x: number; y: number }>({
    time: 0,
    x: 0,
    y: 0,
  })

  const [mode, setMode] = useState<InteractionMode>('overlap')
  const [trayOpen, setTrayOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [markerColor, setMarkerColor] = useState<string>(MARKER_COLORS[0].hex)
  const [drawEraser, setDrawEraser] = useState(false)
  const [handCursor, setHandCursor] = useState(true)
  const [sfx, setSfx] = useState(() => isSfxEnabled())
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraNotice, setCameraNotice] = useState<string | null>(null)
  const [hasInteracted, setHasInteracted] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [isHoveringPiece, setIsHoveringPiece] = useState(false)
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null)
  const [pieceCount, setPieceCount] = useState(0)

  useEffect(() => {
    handCursorRef.current = handCursor
  }, [handCursor])

  useEffect(() => {
    markerColorRef.current = markerColor
  }, [markerColor])

  useEffect(() => {
    drawEraserRef.current = drawEraser
  }, [drawEraser])

  useEffect(() => {
    if (worldRef.current) {
      worldRef.current.mode = mode
    }
  }, [mode])

  // Autofocus search bar whenever Add modal opens
  useEffect(() => {
    if (trayOpen) {
      setSearchQuery('')
      setActiveIndex(0)
      requestAnimationFrame(() => {
        searchInputRef.current?.focus()
      })
    }
  }, [trayOpen])

  function openAddTray() {
    playClick('press')
    setTrayOpen(true)
  }

  function showCameraNotice(msg: string) {
    setCameraNotice(msg)
    if (cameraToastTimerRef.current !== null) {
      window.clearTimeout(cameraToastTimerRef.current)
    }
    cameraToastTimerRef.current = window.setTimeout(() => {
      setCameraNotice(null)
      cameraToastTimerRef.current = null
    }, 3200)
  }

  function stopCamera() {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
      videoRef.current = null
    }
    cameraActiveRef.current = false
    setCameraActive(false)
  }

  async function startCamera() {
    if (cameraActiveRef.current || cameraBusyRef.current) return
    if (!navigator.mediaDevices?.getUserMedia) {
      showCameraNotice('Camera access is not available in this browser')
      return
    }
    cameraBusyRef.current = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      })
      const video = document.createElement('video')
      video.srcObject = stream
      video.muted = true
      video.playsInline = true
      video.autoplay = true
      await video.play()

      streamRef.current = stream
      videoRef.current = video
      cameraActiveRef.current = true
      setCameraActive(true)
      setCameraNotice(null)
    } catch {
      stopCamera()
      showCameraNotice('Camera access declined — mirror stays matte')
    } finally {
      cameraBusyRef.current = false
    }
  }

  function toggleCamera() {
    playClick('toggle')
    if (cameraActiveRef.current) {
      stopCamera()
    } else {
      void startCamera()
    }
  }

  useEffect(() => {
    return () => {
      stopCamera()
      if (cameraToastTimerRef.current !== null) {
        window.clearTimeout(cameraToastTimerRef.current)
      }
    }
  }, [])

  // Main Canvas sizing + 60/120fps physics & optical render loop
  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    let width = Math.max(320, container.clientWidth)
    let height = Math.max(320, container.clientHeight)
    let dpr = Math.min(2, window.devicePixelRatio || 1)

    const applySize = (w: number, h: number) => {
      width = Math.max(320, w)
      height = Math.max(320, h)
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`

      if (!worldRef.current) {
        const w0 = createInitialWorld(width, height)
        w0.mode = mode
        worldRef.current = w0
        setPieceCount(w0.pieces.length)
      } else {
        resizeWorld(worldRef.current, width, height)
      }
    }

    applySize(container.clientWidth, container.clientHeight)

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const cr = entry.contentRect
        if (cr.width > 0 && cr.height > 0) {
          applySize(cr.width, cr.height)
        }
      }
    })
    ro.observe(container)

    let rafId = 0
    let lastTs = performance.now()

    const frame = (ts: number) => {
      const dt = (ts - lastTs) / 1000
      lastTs = ts

      const world = worldRef.current
      if (world) {
        stepWorld(world, dt)
        ctx.save()
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        renderLightTable(ctx, world, {
          mirrorVideo: videoRef.current,
          cameraActive: cameraActiveRef.current,
          handCursorEnabled: handCursorRef.current,
          activeMarkerColor: drawEraserRef.current ? '#ffffff' : markerColorRef.current,
          dpr,
        })
        ctx.restore()
      }

      rafId = window.requestAnimationFrame(frame)
    }

    rafId = window.requestAnimationFrame(frame)

    return () => {
      window.cancelAnimationFrame(rafId)
      ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const world = worldRef.current
      if (!world) return

      // Cmd/Ctrl+K always toggles the quick-add palette
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault()
        setHasInteracted(true)
        setTrayOpen((o) => !o)
        return
      }

      if (e.key === 'Escape') {
        setTrayOpen(false)
        setInfoOpen(false)
        return
      }

      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      if (e.key === 'Tab') {
        e.preventDefault()
        setHasInteracted(true)
        playClick('toggle')
        setMode((prev) => (prev === 'push' ? 'overlap' : 'push'))
        return
      }

      if (e.metaKey || e.ctrlKey) return

      // Quick-add shortcut: A or /
      if (e.key === 'a' || e.key === 'A' || e.key === '/') {
        e.preventDefault()
        setHasInteracted(true)
        openAddTray()
        return
      }

      if (e.key === 'o' || e.key === 'O') {
        setHasInteracted(true)
        playClick('toggle')
        setMode('overlap')
        return
      }

      if (e.key === 'p' || e.key === 'P') {
        setHasInteracted(true)
        playClick('toggle')
        setMode('push')
        return
      }

      if (e.key === 'd' || e.key === 'D') {
        setHasInteracted(true)
        playClick('toggle')
        setMode((prev) => (prev === 'draw' ? 'overlap' : 'draw'))
        return
      }

      if (e.key === 'h' || e.key === 'H') {
        playClick('toggle')
        setHandCursor((v) => !v)
        return
      }

      if (e.key === 'Shift') {
        world.shiftHeld = true
        return
      }

      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault()
        if (!e.repeat) {
          setHasInteracted(true)
          if (beginVerticalHoist(world)) {
            setSelectedPieceId(world.selectedId)
          }
        }
        return
      }

      if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault()
        releaseVerticalHoist(world, 4.5)
        return
      }

      if (e.key === ' ' && !e.repeat) {
        e.preventDefault()
        setHasInteracted(true)
        scatterWorld(world)
        return
      }

      if (e.key === 'r' || e.key === 'R') {
        const fresh = createInitialWorld(world.width, world.height)
        fresh.mode = world.mode
        worldRef.current = fresh
        setSelectedPieceId(null)
        setPieceCount(fresh.pieces.length)
        playClick('toggle')
        return
      }

      const activeId = world.selectedId ?? world.hoveredId
      if (!activeId) return
      const piece = world.pieces.find((p) => p.id === activeId)
      if (!piece) return

      if (e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') {
        piece.omega -= 2.2
        piece.z = Math.max(piece.z, 5)
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'ArrowRight') {
        piece.omega += 2.2
        piece.z = Math.max(piece.z, 5)
      } else if (
        (e.key === 'Backspace' || e.key === 'Delete') &&
        world.pieces.length > 1
      ) {
        e.preventDefault()
        removePiece(world, piece.id)
        setSelectedPieceId(null)
        setPieceCount(world.pieces.length)
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      const world = worldRef.current
      if (!world) return
      if (e.key === 'Shift') {
        world.shiftHeld = false
      }
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        releaseVerticalHoist(world)
      }
    }

    const onBlur = () => {
      const world = worldRef.current
      if (!world) return
      world.shiftHeld = false
      world.cursor.inside = false
      world.cursor.pressing = false
      releaseVerticalHoist(world)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  function getCanvasCoords(clientX: number, clientY: number) {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    unlockAudio()
    const world = worldRef.current
    if (!world) return
    e.currentTarget.setPointerCapture(e.pointerId)

    const { x, y } = getCanvasCoords(e.clientX, e.clientY)
    world.cursor.x = x
    world.cursor.y = y
    world.cursor.inside = true
    world.cursor.pressing = true

    setHasInteracted(true)
    if (trayOpen) setTrayOpen(false)
    if (infoOpen) setInfoOpen(false)

    // Draw mode: translucent marker ink (auto-attaches to clear Acetate sheets if under cursor!) or Eraser
    if (world.mode === 'draw' && e.button === 0 && !e.altKey) {
      isDrawingRef.current = true
      setIsDragging(true)
      if (drawEraserRef.current) {
        eraseInkAt(world, x, y, 24, 180)
      } else {
        startInkStroke(world, x, y, markerColorRef.current, 7)
      }
      return
    }

    const edgeStand = e.button === 2 || e.altKey

    if (!edgeStand) {
      const now = performance.now()
      const prev = lastTapRef.current
      const dist = Math.hypot(x - prev.x, y - prev.y)
      if (now - prev.time < 280 && dist < 24) {
        handleDoubleTap(world, x, y)
        lastTapRef.current = { time: 0, x: 0, y: 0 }
      } else {
        lastTapRef.current = { time: now, x, y }
      }
    }

    startPointerInteraction(world, e.pointerId, x, y, { edgeStand })
    setSelectedPieceId(world.selectedId)
    setIsDragging(true)
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const world = worldRef.current
    if (!world) return
    const { x, y } = getCanvasCoords(e.clientX, e.clientY)
    world.cursor.x = x
    world.cursor.y = y
    world.cursor.inside = true

    if (isDrawingRef.current) {
      if (drawEraserRef.current) {
        eraseInkAt(world, x, y, 24, 240)
      } else {
        appendInkPoint(world, x, y)
      }
      return
    }

    movePointerInteraction(world, e.pointerId, x, y)
    if (world.grabs.size === 0 && world.pushers.size === 0) {
      setIsHoveringPiece(Boolean(world.hoveredId))
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const world = worldRef.current
    if (!world) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    world.cursor.pressing = false

    if (isDrawingRef.current) {
      isDrawingRef.current = false
      endInkStroke(world)
      setIsDragging(false)
      return
    }

    // Quick tap on the plastic mirror when camera is off enables the live matte reflection!
    const grab = world.grabs.get(e.pointerId)
    if (grab && !grab.edgeStand && grab.movedDist < 6 && !cameraActiveRef.current) {
      const tapped = world.pieces.find((p) => p.id === grab.pieceId)
      if (tapped?.kind === 'mirror') {
        void startCamera()
      }
    }

    endPointerInteraction(world, e.pointerId)
    setIsDragging(world.grabs.size > 0 || world.pushers.size > 0)
  }

  function handlePointerLeave() {
    if (worldRef.current && !isDragging) {
      worldRef.current.cursor.inside = false
    }
  }

  function handleWheel(e: React.WheelEvent<HTMLCanvasElement>) {
    const world = worldRef.current
    if (!world) return
    const { x, y } = getCanvasCoords(e.clientX, e.clientY)
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX
    if (Math.abs(delta) > 0.5) {
      setHasInteracted(true)
      rotatePieceByWheel(world, x, y, delta)
      setSelectedPieceId(world.selectedId)
    }
  }

  function handleSpawn(preset: SpawnPreset) {
    const world = worldRef.current
    if (!world) return
    setHasInteracted(true)
    const dropX = world.cursor.inside ? world.cursor.x : undefined
    const dropY = world.cursor.inside ? world.cursor.y : undefined
    if (preset.kind === 'letter') {
      const alphabet = 'SFMOMAPLAYLIGHT'
      const ch = alphabet[world.nextId % alphabet.length]
      spawnLetterPiece(world, ch, dropX, dropY)
    } else {
      spawnPieceFromPreset(world, preset, dropX, dropY)
    }
    setSelectedPieceId(world.selectedId)
    setPieceCount(world.pieces.length)
    setTrayOpen(false)
  }

  function handleDropWord(raw: string) {
    const world = worldRef.current
    if (!world) return
    const chars = raw.replace(/\s+/g, '').slice(0, 8)
    if (!chars) return
    setHasInteracted(true)
    const spacing = Math.min(82, (world.width * 0.65) / Math.max(1, chars.length))
    const startX = world.width * 0.5 - ((chars.length - 1) * spacing) * 0.5
    const y = world.height * 0.44
    for (let i = 0; i < chars.length; i++) {
      spawnLetterPiece(
        world,
        chars[i],
        startX + i * spacing,
        y + (Math.random() - 0.5) * 14,
      )
    }
    setSelectedPieceId(world.selectedId)
    setPieceCount(world.pieces.length)
    setTrayOpen(false)
  }

  function handleDeleteSelected() {
    const world = worldRef.current
    if (!world || !selectedPieceId || world.pieces.length <= 1) return
    removePiece(world, selectedPieceId)
    setSelectedPieceId(null)
    setPieceCount(world.pieces.length)
  }

  function handleScatter() {
    const world = worldRef.current
    if (!world) return
    setHasInteracted(true)
    scatterWorld(world)
  }

  function handleReset() {
    const world = worldRef.current
    if (!world) return
    const fresh = createInitialWorld(world.width, world.height)
    fresh.mode = mode
    worldRef.current = fresh
    setSelectedPieceId(null)
    setPieceCount(fresh.pieces.length)
    playClick('toggle')
  }

  function handleToggleSfx() {
    const next = !sfx
    setSfxEnabled(next)
    setSfx(next)
    if (next) playClick('toggle')
  }

  function handleSaveSnapshot() {
    const canvas = canvasRef.current
    if (!canvas) return
    playClick('press')
    const url = canvas.toDataURL('image/png')
    const a = document.createElement('a')
    a.href = url
    a.download = `light-table-${Date.now()}.png`
    a.click()
  }

  const cursorClass = handCursor
    ? 'cursor-none'
    : mode === 'draw'
      ? 'cursor-crosshair'
      : isDragging
        ? 'cursor-grabbing'
        : isHoveringPiece
          ? 'cursor-grab'
          : 'cursor-default'

  const trimmedQuery = searchQuery.trim().toLowerCase()
  const orderedPresets = [
    ...SPAWN_PRESETS.filter((p) => p.category === 'materials'),
    ...SPAWN_PRESETS.filter((p) => p.category === 'shapes'),
    ...SPAWN_PRESETS.filter((p) => p.category === 'curios'),
  ]
  const matchingPresets = trimmedQuery
    ? orderedPresets.filter((p) => {
        const hay = `${p.name} ${p.kind} ${p.category} ${
          p.kind === 'crescent' ? 'moon' : ''
        } ${p.kind === 'frosted-glass' ? 'blur milk diffuse' : ''} ${
          p.kind === 'reeded-glass' ? 'fluted ribbed lens' : ''
        } ${p.kind === 'acetate' ? 'film transparency draw write' : ''} ${
          p.kind === 'comb' ? 'comb rake' : ''
        } ${p.kind === 'perforated' ? 'swiss cheese holes' : ''} ${
          p.kind === 'letter' ? 'text alphabet word' : ''
        }`.toLowerCase()
        return hay.includes(trimmedQuery)
      })
    : orderedPresets

  const clampedActiveIndex =
    matchingPresets.length > 0
      ? Math.min(activeIndex, matchingPresets.length - 1)
      : 0

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const count = matchingPresets.length
    const cols = 6

    if (e.key === 'Escape') {
      e.preventDefault()
      setTrayOpen(false)
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (count > 0) {
        handleSpawn(matchingPresets[clampedActiveIndex])
      } else if (trimmedQuery) {
        handleDropWord(searchQuery)
      }
      return
    }
    if (count === 0) return

    if (e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) {
      e.preventDefault()
      setActiveIndex((clampedActiveIndex + 1) % count)
    } else if (e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) {
      e.preventDefault()
      setActiveIndex((clampedActiveIndex - 1 + count) % count)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex(Math.min(count - 1, clampedActiveIndex + cols))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex(Math.max(0, clampedActiveIndex - cols))
    }
  }

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-white select-none">
      {/* Full-bleed Bright White Light Table Canvas */}
      <div ref={containerRef} className="relative z-10 h-full w-full bg-white">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onContextMenu={(e) => e.preventDefault()}
          onWheel={handleWheel}
          className={`block h-full w-full touch-none ${cursorClass}`}
        />
      </div>

      {/* Whisper-quiet Top-Left Return Link */}
      <div
        className={`fixed left-4 top-4 z-30 flex items-center gap-2 transition-opacity duration-300 ${
          isDragging ? 'pointer-events-none opacity-20' : 'opacity-100'
        }`}
      >
        <Link
          to="/"
          onClick={() => playClick('press')}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/80 px-3 py-1.5 font-mono-hw text-[11px] font-medium tracking-[0.06em] text-neutral-600 no-underline shadow-[0_2px_12px_rgba(0,0,0,0.04)] backdrop-blur-md transition-all hover:border-black/15 hover:text-neutral-950"
        >
          <ArrowLeft className="h-3 w-3" />
          <span>TEDIS.ME</span>
        </Link>
      </div>

      {/* Whisper-quiet Top-Right Utility Icons (keeps bottom dock minimal!) */}
      <div
        className={`fixed right-4 top-4 z-30 flex items-center gap-1 rounded-full border border-black/[0.06] bg-white/75 p-1 backdrop-blur-md transition-opacity duration-300 ${
          isDragging
            ? 'pointer-events-none opacity-15'
            : 'opacity-70 hover:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            playClick('toggle')
            setHandCursor((v) => !v)
          }}
          className={`inline-flex items-center rounded-full p-1.5 transition-colors ${
            handCursor
              ? 'bg-neutral-900/10 text-neutral-950'
              : 'text-neutral-500 hover:bg-black/5 hover:text-neutral-900'
          }`}
          title={handCursor ? 'Hide hand cursor (H)' : 'Show hand cursor (H)'}
          aria-label="Toggle hand cursor"
        >
          <Hand className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={handleToggleSfx}
          className="inline-flex items-center rounded-full p-1.5 text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-950"
          title={sfx ? 'Mute sounds' : 'Enable sounds'}
          aria-label={sfx ? 'Mute sounds' : 'Enable sounds'}
        >
          {sfx ? (
            <Volume2 className="h-3.5 w-3.5" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 opacity-50" />
          )}
        </button>

        <button
          type="button"
          onClick={handleSaveSnapshot}
          className="inline-flex items-center rounded-full p-1.5 text-neutral-500 transition-colors hover:bg-black/5 hover:text-neutral-950"
          title="Save snapshot PNG"
          aria-label="Save snapshot PNG"
        >
          <Camera className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            playClick('toggle')
            setInfoOpen((v) => !v)
          }}
          className={`inline-flex items-center rounded-full p-1.5 transition-colors ${
            infoOpen
              ? 'bg-neutral-900 text-white'
              : 'text-neutral-500 hover:bg-black/5 hover:text-neutral-950'
          }`}
          title="About Light Table & controls"
          aria-label="About Light Table & controls"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Minimal Gallery Wall Placard (SFMOMA attribution + controls) */}
      {infoOpen ? (
        <div className="fixed right-4 top-14 z-30 w-[290px] max-w-[calc(100vw-2rem)] rounded-2xl border border-black/[0.08] bg-white/95 p-4 text-neutral-800 shadow-[0_16px_44px_rgba(0,0,0,0.11)] backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono-hw text-[9.5px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                Gallery Placard
              </div>
              <h2 className="mt-0.5 text-sm font-bold tracking-tight text-neutral-950">
                Light Table
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              className="rounded-full p-1 text-neutral-400 transition-colors hover:bg-black/5 hover:text-neutral-700"
              aria-label="Close info"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-neutral-600">
            Inspired by the interactive backlit light table installation at the{' '}
            <a
              href="https://www.sfmoma.org"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-2 transition-colors hover:decoration-neutral-900"
            >
              <span>San Francisco Museum of Modern Art</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
            . Glide translucent acrylic shapes, mix light, and play.
          </p>

          <div className="mt-3 space-y-1.5 border-t border-black/[0.06] pt-3 font-mono-hw text-[10px] text-neutral-500">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-800">Tab</span>
              <span>Overlap / Push mode</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-800">A or ⌘K</span>
              <span>Quick-add pieces</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-800">Right-click drag</span>
              <span>Stand edge &amp; balance</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-800">Scroll · D</span>
              <span>Spin · Draw markers</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-800">Space · R</span>
              <span>Scatter · Reset</span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Subtle non-blocking camera notice toast */}
      {cameraNotice ? (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-30 flex justify-center px-4">
          <div className="rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-1.5 font-mono-hw text-[11px] text-neutral-600 shadow-[0_6px_20px_rgba(0,0,0,0.06)] backdrop-blur-md">
            {cameraNotice}
          </div>
        </div>
      ) : null}

      {/* Subtle Initial Whisper Hint */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-20 z-20 flex justify-center px-4 transition-all duration-700 ${
          hasInteracted || trayOpen || mode === 'draw'
            ? 'translate-y-2 opacity-0'
            : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="rounded-full border border-black/[0.06] bg-white/85 px-3.5 py-1.5 text-center font-mono-hw text-[11px] tracking-[0.02em] text-neutral-500 shadow-[0_4px_16px_rgba(0,0,0,0.04)] backdrop-blur-md">
          Drag to mix · Sweep glass to push · Right-click edge to stand &amp; wobble · Tab switches mode
        </div>
      </div>

      {/* Slim Marker Color Strip (only when Draw mode is active) */}
      {mode === 'draw' && !trayOpen ? (
        <div
          className={`fixed inset-x-0 bottom-[72px] z-30 flex justify-center px-3 transition-opacity duration-200 ${
            isDragging ? 'pointer-events-none opacity-25' : 'opacity-100'
          }`}
        >
          <div className="flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/92 px-2.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.08)] backdrop-blur-xl">
            {MARKER_COLORS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  playClick('tick')
                  setMarkerColor(m.hex)
                  setDrawEraser(false)
                }}
                className={`h-5 w-5 rounded-full border transition-transform ${
                  !drawEraser && markerColor === m.hex
                    ? 'scale-115 border-neutral-900 ring-2 ring-black/15'
                    : 'border-black/15 hover:scale-110'
                }`}
                style={{ backgroundColor: m.hex }}
                title={`${m.label} marker`}
                aria-label={`${m.label} marker`}
              />
            ))}

            <div className="mx-0.5 h-3.5 w-px bg-black/10" />

            <button
              type="button"
              onClick={() => {
                playClick('toggle')
                setDrawEraser((v) => !v)
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono-hw text-[10px] font-medium transition-colors ${
                drawEraser
                  ? 'bg-neutral-900 text-white'
                  : 'text-neutral-600 hover:bg-black/5 hover:text-neutral-950'
              }`}
              title="Wipe ink"
            >
              <Eraser className="h-3 w-3" />
              <span>Wipe</span>
            </button>

            <button
              type="button"
              onClick={() => worldRef.current && clearAllInk(worldRef.current)}
              className="rounded-full px-2 py-1 font-mono-hw text-[10px] font-medium text-neutral-500 transition-colors hover:bg-red-50 hover:text-red-600"
              title="Clear all ink"
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}

      {/* Quick-Add Command Palette Modal (A or ⌘K, autofocus search, keyboard navigation, closes on drop) */}
      {trayOpen ? (
        <div className="fixed inset-x-0 bottom-[72px] z-30 flex justify-center px-3">
          <div className="flex max-h-[64vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl border border-black/[0.08] bg-white/96 shadow-[0_18px_48px_rgba(0,0,0,0.13)] backdrop-blur-xl">
            {/* Autofocused Search Bar */}
            <div className="flex items-center gap-2 border-b border-black/[0.06] px-3.5 py-2.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setActiveIndex(0)
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search pieces, materials, or type a word to drop letters..."
                className="flex-1 bg-transparent font-mono-hw text-[12px] text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
              />
              <span className="hidden rounded border border-black/10 px-1.5 py-0.5 font-mono-hw text-[9px] text-neutral-400 sm:inline">
                ↵ drop
              </span>
              <button
                type="button"
                onClick={() => setTrayOpen(false)}
                className="rounded-full p-1 text-neutral-400 transition-colors hover:bg-black/5 hover:text-neutral-700"
                aria-label="Close tray"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Flat Searchable Grid */}
            <div className="overflow-y-auto p-2.5">
              {matchingPresets.length > 0 ? (
                <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
                  {matchingPresets.map((preset, idx) => {
                    const isSelected = idx === clampedActiveIndex
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleSpawn(preset)}
                        className={`group flex flex-col items-center gap-1 rounded-xl border px-1.5 py-2 text-center transition-all active:scale-95 ${
                          isSelected
                            ? 'border-neutral-900/25 bg-black/[0.055] shadow-[0_2px_8px_rgba(0,0,0,0.05)]'
                            : 'border-transparent hover:bg-black/[0.03]'
                        }`}
                      >
                        <PresetSwatch preset={preset} />
                        <span
                          className={`line-clamp-1 font-mono-hw text-[9.5px] ${
                            isSelected
                              ? 'font-semibold text-neutral-950'
                              : 'text-neutral-600'
                          }`}
                        >
                          {preset.name}
                        </span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleDropWord(searchQuery)}
                  className="flex w-full items-center justify-between rounded-xl border border-neutral-900/15 bg-black/[0.04] px-3.5 py-3 text-left transition-colors hover:bg-black/[0.07]"
                >
                  <span className="font-mono-hw text-[11px] text-neutral-800">
                    Drop translucent acrylic letters:{' '}
                    <strong className="uppercase tracking-wider text-neutral-950">
                      {searchQuery.replace(/\s+/g, '').slice(0, 8)}
                    </strong>
                  </span>
                  <span className="rounded bg-neutral-900 px-2 py-0.5 font-mono-hw text-[10px] text-white">
                    Enter ↵
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Clean, Simplified Bottom Dock */}
      <div
        className={`fixed inset-x-0 bottom-4 z-30 flex justify-center px-3 transition-opacity duration-300 ${
          isDragging ? 'pointer-events-none opacity-25' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-1 rounded-full border border-black/[0.08] bg-white/88 p-1.5 text-neutral-800 shadow-[0_8px_28px_rgba(0,0,0,0.07)] backdrop-blur-xl">
          {/* Core 3-way tool switch */}
          <div
            className="flex items-center rounded-full bg-black/[0.045] p-0.5"
            role="group"
            aria-label="Interaction mode"
          >
            <button
              type="button"
              onClick={() => {
                playClick('toggle')
                setMode('overlap')
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 font-mono-hw text-[11px] font-medium transition-all ${
                mode === 'overlap'
                  ? 'bg-white text-neutral-950 shadow-[0_1px_4px_rgba(0,0,0,0.09)]'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
              title="Overlap (Tab to toggle Push)"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Overlap</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClick('toggle')
                setMode('push')
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 font-mono-hw text-[11px] font-medium transition-all ${
                mode === 'push'
                  ? 'bg-white text-neutral-950 shadow-[0_1px_4px_rgba(0,0,0,0.09)]'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
              title="Push (Tab to toggle, or hold Shift)"
            >
              <Hand className="h-3.5 w-3.5" />
              <span>Push</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClick('toggle')
                setMode((prev) => (prev === 'draw' ? 'overlap' : 'draw'))
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 font-mono-hw text-[11px] font-medium transition-all ${
                mode === 'draw'
                  ? 'bg-white text-neutral-950 shadow-[0_1px_4px_rgba(0,0,0,0.09)]'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
              title="Draw with translucent markers (D)"
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>Draw</span>
            </button>
          </div>

          <div className="mx-0.5 h-4 w-px bg-black/10" />

          {/* Add */}
          <button
            type="button"
            onClick={() => {
              playClick('press')
              setTrayOpen((o) => !o)
            }}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 font-mono-hw text-[11px] font-medium transition-colors ${
              trayOpen
                ? 'bg-neutral-900 text-white'
                : 'text-neutral-700 hover:bg-black/[0.05] hover:text-neutral-950'
            }`}
            title="Add pieces & materials (A, /, or ⌘K)"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>

          {/* Mirror */}
          <button
            type="button"
            onClick={toggleCamera}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 font-mono-hw text-[11px] font-medium transition-colors ${
              cameraActive
                ? 'bg-[#4f4034] text-[#f5ede4] shadow-sm'
                : 'text-neutral-700 hover:bg-black/[0.05] hover:text-neutral-950'
            }`}
            title={cameraActive ? 'Turn off mirror camera' : 'Enable plastic mirror camera'}
          >
            <ScanFace className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mirror</span>
            {cameraActive ? (
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            ) : null}
          </button>

          {selectedPieceId && pieceCount > 1 ? (
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="inline-flex items-center rounded-full p-1.5 text-neutral-500 transition-colors hover:bg-red-50 hover:text-red-600"
              title="Remove selected (Backspace)"
              aria-label="Remove selected piece"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}

          <div className="mx-0.5 h-4 w-px bg-black/10" />

          {/* Scatter & Reset */}
          <button
            type="button"
            onClick={handleScatter}
            className="inline-flex items-center rounded-full p-1.5 text-neutral-600 transition-colors hover:bg-black/[0.05] hover:text-neutral-950"
            title="Scatter (Space)"
            aria-label="Scatter shapes"
          >
            <Shuffle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center rounded-full p-1.5 text-neutral-600 transition-colors hover:bg-black/[0.05] hover:text-neutral-950"
            title="Reset (R)"
            aria-label="Reset arrangement"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
