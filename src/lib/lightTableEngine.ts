import {
  playAcrylicClink,
  playAcrylicDrop,
  playAcrylicLift,
  playAcrylicPop,
  playAcrylicSettle,
  playAcrylicWobbleTap,
  playBalanceChime,
  playColorOverlapChord,
  playFeltRub,
} from './lightTableSound'

export type InteractionMode = 'overlap' | 'push' | 'draw'

export type ShapeKind =
  | 'disc'
  | 'ring'
  | 'rect'
  | 'mirror'
  | 'triangle'
  | 'diamond'
  | 'mesh'
  | 'folded-u'
  | 'folded-l'
  | 'folded-arch'
  | 'chromatic-cube'
  | 'glasses'
  // Optical materials
  | 'polarizer'
  | 'reeded-glass'
  | 'frosted-glass'
  | 'moire-lines'
  | 'moire-rings'
  | 'dichroic'
  | 'stepped-wedge'
  // Drawing / studio tools
  | 'acetate'
  | 'eraser'
  // Creative shapes & found objects
  | 'leaf'
  | 'marble'
  | 'key'
  | 'paperclip'
  | 'comb'
  | 'perforated'
  | 'crescent'
  | 'spiral'
  | 'letter'

export type AcousticMaterial = 'acrylic' | 'metal' | 'marble'

export interface Vec2 {
  x: number
  y: number
}

export interface InkStroke {
  id: string
  color: string
  width: number
  /** null = drawn directly on bright white glass; string = local coords bound to an acetate sheet piece */
  pieceId: string | null
  points: Vec2[]
}

export interface TablePiece {
  id: string
  label: string
  kind: ShapeKind
  plane: 'sheet' | 'block'
  material: AcousticMaterial
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  omega: number
  /** Width / diameter in logical CSS px */
  w: number
  /** Height / diameter in logical CSS px */
  h: number
  /** 3D height above glass for overhead perspective parallax */
  extrudeHeight: number
  /** Wall thickness in px for folded acrylic / ring */
  wallThickness: number
  /** Primary optical filter hex color (tuned for multiply blending on pure white) */
  color: string
  /** Deeper edge tint for acrylic cut edges & vertical walls */
  edgeColor: string
  /** Optical density factor (0.2..1.0) */
  opacity: number
  /** Flip orientation for folded shapes (1 or -1) */
  flip: 1 | -1
  /** Optional glyph character for 'letter' pieces */
  glyph?: string
  /** Dynamic physical properties */
  mass: number
  inertia: number
  /** Physical vertical height above the glass table in px (0 = resting flat) */
  z: number
  /** Vertical velocity in px/s */
  vz: number
  /** 3D edge-tilt pitch angle in radians (0 = flat on glass, PI/2 = standing vertically on edge) */
  pitch: number
  /** Angular velocity of 3D edge-tilt (rad/s) */
  pitchVel: number
  /** World-space angle of the resting hinge edge on the glass */
  pitchAxis: number
  /** True when delicately balanced right at vertical sweet spot (~90°) */
  balanced: boolean
  /** Euler's Disk rim-precession rate when a circular disc wobbles flat */
  wobblePrecess: number
  /** Phase accumulator for rhythmic rim-wobble acoustic ticks */
  wobbleSoundPhase: number
  /** Consecutive landing bounce counter */
  bounceCount: number
  /** Normalized visual elevation */
  lift: number
  liftVel: number
  /** Subtle dynamic tilt driven by velocity/acceleration */
  tiltX: number
  tiltY: number
  /** Z-order */
  zIndex: number
  /** Set when piece was recently pushed by hand-sweep so cascade collisions activate */
  pushActiveTimer: number
  /** Random seed for organic shapes */
  seed: number
}

export interface PointerGrab {
  pointerId: number
  pieceId: string
  localAnchor: Vec2
  targetX: number
  targetY: number
  prevX: number
  prevY: number
  smoothVx: number
  smoothVy: number
  downTime: number
  movedDist: number
  /** True when grabbing one side to stand the piece vertically on its edge */
  edgeStand: boolean
  downX: number
  downY: number
  pullDirX: number
  pullDirY: number
  initialPitch: number
  initialAxis: number
  targetPitch: number
  targetAxis: number
}

export interface TablePusher {
  pointerId: number
  x: number
  y: number
  prevX: number
  prevY: number
  vx: number
  vy: number
  movedDist: number
  radius: number
  strength: number
}

export interface HandCursorState {
  x: number
  y: number
  smoothX: number
  smoothY: number
  vx: number
  vy: number
  inside: boolean
  pressing: boolean
  pose: 'hover' | 'pinch' | 'sweep' | 'draw' | 'stand'
  /** Smooth 0..1 contact closeness to glass for shadow crispness */
  pressAmount: number
  /** Damped spring 0..1 closing animation (0 = open hand, 0.5 = half-curled, 1 = closed grab) */
  grabProgress: number
  grabVel: number
}

export interface TableWorld {
  width: number
  height: number
  pieces: TablePiece[]
  strokes: InkStroke[]
  activeStrokeId: string | null
  grabs: Map<number, PointerGrab>
  pushers: Map<number, TablePusher>
  hoveredId: string | null
  selectedId: string | null
  nextZ: number
  nextId: number
  nextStrokeId: number
  mode: InteractionMode
  shiftHeld: boolean
  hoistHeld: boolean
  hoistPieceId: string | null
  colorChordsEnabled: boolean
  activeOverlaps: Set<string>
  cursor: HandCursorState
  time: number
  activity: number
}

export type PresetCategory = 'shapes' | 'materials' | 'curios'

export interface SpawnPreset {
  key: string
  name: string
  category: PresetCategory
  kind: ShapeKind
  plane: 'sheet' | 'block'
  material?: AcousticMaterial
  w: number
  h: number
  extrudeHeight: number
  wallThickness: number
  color: string
  edgeColor: string
  opacity: number
  /** Optional multi-piece bundle behavior */
  bundle?: 'polarizer-pair' | 'moire-pair' | 'marble-cluster'
  glyph?: string
}

export const MARKER_COLORS = [
  { id: 'cyan', label: 'Cyan', hex: '#22c9f2' },
  { id: 'magenta', label: 'Magenta', hex: '#ec2ad4' },
  { id: 'yellow', label: 'Yellow', hex: '#f4e61f' },
  { id: 'orange', label: 'Tangerine', hex: '#ff6622' },
  { id: 'charcoal', label: 'Charcoal', hex: '#24272c' },
] as const

export const SPAWN_PRESETS: SpawnPreset[] = [
  // ---- SHAPES ----
  {
    key: 'magenta-disc',
    name: 'Magenta Disc',
    category: 'shapes',
    kind: 'disc',
    plane: 'block',
    w: 170,
    h: 170,
    extrudeHeight: 10,
    wallThickness: 4,
    color: '#f236d9',
    edgeColor: '#c912b2',
    opacity: 0.92,
  },
  {
    key: 'yellow-disc',
    name: 'Sun Yellow Disc',
    category: 'shapes',
    kind: 'disc',
    plane: 'block',
    w: 150,
    h: 150,
    extrudeHeight: 10,
    wallThickness: 4,
    color: '#faf23c',
    edgeColor: '#d9c90a',
    opacity: 0.94,
  },
  {
    key: 'cyan-disc',
    name: 'Cyan Disc',
    category: 'shapes',
    kind: 'disc',
    plane: 'block',
    w: 156,
    h: 156,
    extrudeHeight: 10,
    wallThickness: 4,
    color: '#3cd8f7',
    edgeColor: '#0ba3c7',
    opacity: 0.9,
  },
  {
    key: 'emerald-triangle',
    name: 'Emerald Prism',
    category: 'shapes',
    kind: 'triangle',
    plane: 'block',
    w: 146,
    h: 132,
    extrudeHeight: 24,
    wallThickness: 6,
    color: '#4de07c',
    edgeColor: '#16a847',
    opacity: 0.88,
  },
  {
    key: 'crescent',
    name: 'Cobalt Crescent',
    category: 'shapes',
    kind: 'crescent',
    plane: 'block',
    w: 148,
    h: 148,
    extrudeHeight: 10,
    wallThickness: 6,
    color: '#4482f7',
    edgeColor: '#184dc4',
    opacity: 0.9,
  },
  {
    key: 'spiral',
    name: 'Coral Spiral',
    category: 'shapes',
    kind: 'spiral',
    plane: 'block',
    w: 142,
    h: 142,
    extrudeHeight: 9,
    wallThickness: 12,
    color: '#f75640',
    edgeColor: '#c72512',
    opacity: 0.88,
  },
  {
    key: 'perforated',
    name: 'Cutout Slab',
    category: 'shapes',
    kind: 'perforated',
    plane: 'block',
    w: 178,
    h: 118,
    extrudeHeight: 12,
    wallThickness: 6,
    color: '#ff962b',
    edgeColor: '#cc5e04',
    opacity: 0.88,
  },
  {
    key: 'comb',
    name: 'Acrylic Rake',
    category: 'shapes',
    kind: 'comb',
    plane: 'block',
    w: 184,
    h: 68,
    extrudeHeight: 12,
    wallThickness: 6,
    color: '#34d4f5',
    edgeColor: '#0b93b5',
    opacity: 0.9,
  },
  {
    key: 'folded-u-magenta',
    name: 'Folded Bridge',
    category: 'shapes',
    kind: 'folded-u',
    plane: 'block',
    w: 122,
    h: 64,
    extrudeHeight: 42,
    wallThickness: 8,
    color: '#f034d4',
    edgeColor: '#bd0da4',
    opacity: 0.86,
  },
  {
    key: 'folded-arch-orange',
    name: 'Tangerine Arch',
    category: 'shapes',
    kind: 'folded-arch',
    plane: 'block',
    w: 144,
    h: 82,
    extrudeHeight: 32,
    wallThickness: 7,
    color: '#ff6e30',
    edgeColor: '#d93d08',
    opacity: 0.86,
  },
  {
    key: 'folded-l-cobalt',
    name: 'Cobalt Angle',
    category: 'shapes',
    kind: 'folded-l',
    plane: 'block',
    w: 112,
    h: 112,
    extrudeHeight: 42,
    wallThickness: 12,
    color: '#3978f5',
    edgeColor: '#1646bd',
    opacity: 0.88,
  },
  {
    key: 'chromatic-cube',
    name: 'Chromatic Prism',
    category: 'shapes',
    kind: 'chromatic-cube',
    plane: 'block',
    w: 124,
    h: 124,
    extrudeHeight: 54,
    wallThickness: 8,
    color: '#3cd8f7',
    edgeColor: '#1b50c2',
    opacity: 0.85,
  },
  {
    key: 'violet-ring',
    name: 'Violet Ring',
    category: 'shapes',
    kind: 'ring',
    plane: 'block',
    w: 148,
    h: 148,
    extrudeHeight: 12,
    wallThickness: 28,
    color: '#9b5bf5',
    edgeColor: '#6728c9',
    opacity: 0.86,
  },

  // ---- MATERIALS ----
  {
    key: 'polarizer-pair',
    name: 'Polarizer Pair',
    category: 'materials',
    kind: 'polarizer',
    plane: 'block',
    w: 158,
    h: 158,
    extrudeHeight: 5,
    wallThickness: 3,
    color: '#cfd5dc',
    edgeColor: '#8d96a2',
    opacity: 0.72,
    bundle: 'polarizer-pair',
  },
  {
    key: 'reeded-glass',
    name: 'Reeded Glass',
    category: 'materials',
    kind: 'reeded-glass',
    plane: 'block',
    w: 186,
    h: 140,
    extrudeHeight: 11,
    wallThickness: 5,
    color: '#e5eef4',
    edgeColor: '#98aebf',
    opacity: 0.88,
  },
  {
    key: 'frosted-glass',
    name: 'Frosted Glass',
    category: 'materials',
    kind: 'frosted-glass',
    plane: 'block',
    w: 176,
    h: 146,
    extrudeHeight: 10,
    wallThickness: 4,
    color: '#f2f4f7',
    edgeColor: '#b3bcc7',
    opacity: 0.9,
  },
  {
    key: 'moire-pair',
    name: 'Moiré Pair',
    category: 'materials',
    kind: 'moire-lines',
    plane: 'sheet',
    w: 186,
    h: 186,
    extrudeHeight: 3,
    wallThickness: 2,
    color: '#20242c',
    edgeColor: '#4c5563',
    opacity: 0.86,
    bundle: 'moire-pair',
  },
  {
    key: 'moire-rings',
    name: 'Moiré Rings',
    category: 'materials',
    kind: 'moire-rings',
    plane: 'sheet',
    w: 192,
    h: 192,
    extrudeHeight: 3,
    wallThickness: 2,
    color: '#1f2530',
    edgeColor: '#4c5563',
    opacity: 0.86,
  },
  {
    key: 'dichroic',
    name: 'Dichroic Prism',
    category: 'materials',
    kind: 'dichroic',
    plane: 'block',
    w: 152,
    h: 152,
    extrudeHeight: 16,
    wallThickness: 5,
    color: '#48e6eb',
    edgeColor: '#b52be0',
    opacity: 0.88,
  },
  {
    key: 'stepped-wedge',
    name: 'Stepped Wedge',
    category: 'materials',
    kind: 'stepped-wedge',
    plane: 'block',
    w: 192,
    h: 96,
    extrudeHeight: 32,
    wallThickness: 6,
    color: '#46c6f5',
    edgeColor: '#0c7eb8',
    opacity: 0.85,
  },
  {
    key: 'plastic-mirror',
    name: 'Plastic Mirror',
    category: 'materials',
    kind: 'mirror',
    plane: 'block',
    w: 168,
    h: 168,
    extrudeHeight: 9,
    wallThickness: 4,
    color: '#5a493c',
    edgeColor: '#3a2e25',
    opacity: 0.96,
  },
  {
    key: 'acetate-sheet',
    name: 'Acetate Film',
    category: 'materials',
    kind: 'acetate',
    plane: 'sheet',
    w: 290,
    h: 210,
    extrudeHeight: 2,
    wallThickness: 2,
    color: '#edf5fa',
    edgeColor: '#9ab1c4',
    opacity: 0.25,
  },
  {
    key: 'cyan-sheet',
    name: 'Ice Cyan Sheet',
    category: 'materials',
    kind: 'rect',
    plane: 'sheet',
    w: 360,
    h: 185,
    extrudeHeight: 2,
    wallThickness: 2,
    color: '#b7eaf7',
    edgeColor: '#7dcbe0',
    opacity: 0.82,
  },
  {
    key: 'mesh-veil',
    name: 'Wire Mesh',
    category: 'materials',
    kind: 'mesh',
    plane: 'sheet',
    w: 225,
    h: 210,
    extrudeHeight: 10,
    wallThickness: 2,
    color: '#2d3138',
    edgeColor: '#1d2026',
    opacity: 0.86,
  },

  // ---- CURIOS & TEXT ----
  {
    key: 'marble-cluster',
    name: 'Glass Marbles',
    category: 'curios',
    kind: 'marble',
    plane: 'block',
    material: 'marble',
    w: 36,
    h: 36,
    extrudeHeight: 18,
    wallThickness: 3,
    color: '#3bd6f7',
    edgeColor: '#0888b0',
    opacity: 0.92,
    bundle: 'marble-cluster',
  },
  {
    key: 'pressed-leaf',
    name: 'Pressed Leaf',
    category: 'curios',
    kind: 'leaf',
    plane: 'sheet',
    w: 150,
    h: 168,
    extrudeHeight: 3,
    wallThickness: 2,
    color: '#7ab35c',
    edgeColor: '#487330',
    opacity: 0.82,
  },
  {
    key: 'felt-eraser',
    name: 'Felt Eraser',
    category: 'curios',
    kind: 'eraser',
    plane: 'block',
    w: 112,
    h: 58,
    extrudeHeight: 22,
    wallThickness: 6,
    color: '#e8e2d8',
    edgeColor: '#9e9589',
    opacity: 0.96,
  },
  {
    key: 'brass-key',
    name: 'Brass Key',
    category: 'curios',
    kind: 'key',
    plane: 'block',
    material: 'metal',
    w: 128,
    h: 52,
    extrudeHeight: 6,
    wallThickness: 4,
    color: '#2b2824',
    edgeColor: '#151311',
    opacity: 0.95,
  },
  {
    key: 'paperclip',
    name: 'Paperclip',
    category: 'curios',
    kind: 'paperclip',
    plane: 'block',
    material: 'metal',
    w: 96,
    h: 36,
    extrudeHeight: 4,
    wallThickness: 3,
    color: '#25282e',
    edgeColor: '#111317',
    opacity: 0.94,
  },
  {
    key: 'glasses',
    name: 'Gallery Glasses',
    category: 'curios',
    kind: 'glasses',
    plane: 'block',
    w: 132,
    h: 72,
    extrudeHeight: 26,
    wallThickness: 4,
    color: '#352e2d',
    edgeColor: '#1b1716',
    opacity: 0.88,
  },
  {
    key: 'acrylic-letter',
    name: 'Acrylic Letter',
    category: 'curios',
    kind: 'letter',
    plane: 'block',
    w: 108,
    h: 122,
    extrudeHeight: 12,
    wallThickness: 6,
    color: '#f236d9',
    edgeColor: '#b8109f',
    opacity: 0.9,
    glyph: 'A',
  },
]

const MARBLE_PALETTE = [
  { color: '#38d8f7', edge: '#098cb3' },
  { color: '#f536d8', edge: '#b50ea0' },
  { color: '#faf034', edge: '#ccb804' },
  { color: '#4ee07a', edge: '#159940' },
  { color: '#ff7030', edge: '#c93a06' },
]

const LETTER_PALETTE = [
  { color: '#f236d9', edge: '#b8109f' },
  { color: '#38d6f7', edge: '#0b93b8' },
  { color: '#faf034', edge: '#c9b806' },
  { color: '#ff6e30', edge: '#cc3b08' },
  { color: '#4de07c', edge: '#179e44' },
  { color: '#4278f5', edge: '#1645b5' },
]

function computeMassAndInertia(
  kind: ShapeKind,
  w: number,
  h: number,
  plane: 'sheet' | 'block',
): { mass: number; inertia: number } {
  if (kind === 'marble') {
    return { mass: 0.36, inertia: 180 }
  }
  const area =
    kind === 'disc' || kind === 'ring' || kind === 'crescent' || kind === 'spiral'
      ? Math.PI * (w * 0.5) * (h * 0.5)
      : kind === 'triangle' || kind === 'diamond'
        ? w * h * 0.55
        : w * h
  const density = plane === 'sheet' ? 0.00005 : 0.000085
  const mass = Math.max(0.42, Math.min(4.2, area * density))
  const r2 = (w * w + h * h) / 12
  const inertia = Math.max(380, mass * r2 * 0.9)
  return { mass, inertia }
}

function makePiece(
  world: { nextZ: number; nextId: number },
  opts: {
    label: string
    kind: ShapeKind
    plane: 'sheet' | 'block'
    material?: AcousticMaterial
    x: number
    y: number
    angle: number
    w: number
    h: number
    extrudeHeight: number
    wallThickness: number
    color: string
    edgeColor: string
    opacity: number
    flip?: 1 | -1
    glyph?: string
    seed?: number
  },
): TablePiece {
  const { mass, inertia } = computeMassAndInertia(
    opts.kind,
    opts.w,
    opts.h,
    opts.plane,
  )
  return {
    id: `piece-${world.nextId++}`,
    label: opts.label,
    kind: opts.kind,
    plane: opts.plane,
    material:
      opts.material ??
      (opts.kind === 'key' || opts.kind === 'paperclip'
        ? 'metal'
        : opts.kind === 'marble'
          ? 'marble'
          : 'acrylic'),
    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    angle: opts.angle,
    omega: 0,
    w: opts.w,
    h: opts.h,
    extrudeHeight: opts.extrudeHeight,
    wallThickness: opts.wallThickness,
    color: opts.color,
    edgeColor: opts.edgeColor,
    opacity: opts.opacity,
    flip: opts.flip ?? 1,
    glyph: opts.glyph,
    mass,
    inertia,
    z: 0,
    vz: 0,
    pitch: 0,
    pitchVel: 0,
    pitchAxis: 0,
    balanced: false,
    wobblePrecess: 0,
    wobbleSoundPhase: 0,
    bounceCount: 0,
    lift: 0,
    liftVel: 0,
    tiltX: 0,
    tiltY: 0,
    zIndex: world.nextZ++,
    pushActiveTimer: 0,
    seed: opts.seed ?? Math.random() * 1000,
  }
}

/**
 * Curated initial exhibition composition inspired directly by the SFMOMA light table.
 */
export function createInitialWorld(width: number, height: number): TableWorld {
  const world: TableWorld = {
    width,
    height,
    pieces: [],
    strokes: [],
    activeStrokeId: null,
    grabs: new Map(),
    pushers: new Map(),
    hoveredId: null,
    selectedId: null,
    nextZ: 1,
    nextId: 1,
    nextStrokeId: 1,
    mode: 'overlap',
    shiftHeld: false,
    hoistHeld: false,
    hoistPieceId: null,
    colorChordsEnabled: false,
    activeOverlaps: new Set(),
    cursor: {
      x: width * 0.5,
      y: height * 0.5,
      smoothX: width * 0.5,
      smoothY: height * 0.5,
      vx: 0,
      vy: 0,
      inside: false,
      pressing: false,
      pose: 'hover',
      pressAmount: 0,
      grabProgress: 0,
      grabVel: 0,
    },
    time: 0,
    activity: 0,
  }

  const scale = Math.max(0.62, Math.min(1.18, Math.min(width / 1180, height / 760)))
  const cx = width * 0.5
  const cy = height * 0.5

  // 1. Large Ice-Cyan Translucent Sheet (upper center-left)
  world.pieces.push(
    makePiece(world, {
      label: 'Ice Cyan Sheet',
      kind: 'rect',
      plane: 'sheet',
      x: cx - width * 0.08,
      y: cy - height * 0.28,
      angle: -0.015,
      w: Math.round(560 * scale),
      h: Math.round(215 * scale),
      extrudeHeight: 2,
      wallThickness: 2,
      color: '#bfeef9',
      edgeColor: '#8ad4e8',
      opacity: 0.86,
    }),
  )

  // 2. Organic Wire-Mesh Veil overlapping the cyan sheet
  world.pieces.push(
    makePiece(world, {
      label: 'Wire Mesh Veil',
      kind: 'mesh',
      plane: 'sheet',
      x: cx + width * 0.06,
      y: cy - height * 0.25,
      angle: 0.14,
      w: Math.round(240 * scale),
      h: Math.round(225 * scale),
      extrudeHeight: 8,
      wallThickness: 2,
      color: '#2c3138',
      edgeColor: '#1b1f24',
      opacity: 0.84,
      seed: 42,
    }),
  )

  // 3. Large Luminous Magenta Disc (center-left hero)
  world.pieces.push(
    makePiece(world, {
      label: 'Magenta Disc',
      kind: 'disc',
      plane: 'block',
      x: cx - width * 0.21,
      y: cy + height * 0.02,
      angle: 0,
      w: Math.round(225 * scale),
      h: Math.round(225 * scale),
      extrudeHeight: 11,
      wallThickness: 4,
      color: '#f236d9',
      edgeColor: '#cc14b5',
      opacity: 0.94,
    }),
  )

  // 4. Large Sunlit Lemon-Yellow Disc (center hero)
  world.pieces.push(
    makePiece(world, {
      label: 'Lemon Yellow Disc',
      kind: 'disc',
      plane: 'block',
      x: cx + width * 0.04,
      y: cy - height * 0.03,
      angle: 0,
      w: Math.round(188 * scale),
      h: Math.round(188 * scale),
      extrudeHeight: 10,
      wallThickness: 4,
      color: '#faf23c',
      edgeColor: '#ddd00d',
      opacity: 0.95,
    }),
  )

  // 5. Dark Plastic Mirror Square (lower right-center)
  world.pieces.push(
    makePiece(world, {
      label: 'Plastic Mirror',
      kind: 'mirror',
      plane: 'block',
      x: cx + width * 0.19,
      y: cy + height * 0.16,
      angle: 0.08,
      w: Math.round(188 * scale),
      h: Math.round(188 * scale),
      extrudeHeight: 10,
      wallThickness: 4,
      color: '#5a493c',
      edgeColor: '#3a2e25',
      opacity: 0.96,
    }),
  )

  // 6. Small Sun-Yellow Acrylic Coin
  world.pieces.push(
    makePiece(world, {
      label: 'Sun Coin',
      kind: 'disc',
      plane: 'block',
      x: cx + width * 0.14,
      y: cy + height * 0.19,
      angle: 0.4,
      w: Math.round(84 * scale),
      h: Math.round(84 * scale),
      extrudeHeight: 9,
      wallThickness: 4,
      color: '#fcf230',
      edgeColor: '#d9cb09',
      opacity: 0.94,
    }),
  )

  // 7. Small Translucent Magenta Square Tile
  world.pieces.push(
    makePiece(world, {
      label: 'Magenta Tile',
      kind: 'rect',
      plane: 'block',
      x: cx + width * 0.14,
      y: cy - height * 0.07,
      angle: 0.16,
      w: Math.round(58 * scale),
      h: Math.round(58 * scale),
      extrudeHeight: 10,
      wallThickness: 4,
      color: '#f336d9',
      edgeColor: '#c412ad',
      opacity: 0.92,
    }),
  )

  // 8. Folded Coral-Red U-Strip (far left)
  world.pieces.push(
    makePiece(world, {
      label: 'Coral Red Bridge',
      kind: 'folded-u',
      plane: 'block',
      x: cx - width * 0.39,
      y: cy - height * 0.08,
      angle: -1.32,
      w: Math.round(145 * scale),
      h: Math.round(54 * scale),
      extrudeHeight: Math.round(44 * scale),
      wallThickness: Math.round(8 * scale),
      color: '#eb4435',
      edgeColor: '#b81d12',
      opacity: 0.88,
    }),
  )

  // 9. Folded Hot-Magenta U-Bridge (upper right)
  world.pieces.push(
    makePiece(world, {
      label: 'Magenta Bridge',
      kind: 'folded-u',
      plane: 'block',
      x: cx + width * 0.28,
      y: cy - height * 0.19,
      angle: 0.48,
      w: Math.round(118 * scale),
      h: Math.round(56 * scale),
      extrudeHeight: Math.round(42 * scale),
      wallThickness: Math.round(8 * scale),
      color: '#f236d6',
      edgeColor: '#be0ea6',
      opacity: 0.88,
    }),
  )

  // 10. Multi-Color Chromatic Prism Cube (mid-right centerpiece)
  world.pieces.push(
    makePiece(world, {
      label: 'Chromatic Prism',
      kind: 'chromatic-cube',
      plane: 'block',
      x: cx + width * 0.34,
      y: cy - height * 0.01,
      angle: 0.42,
      w: Math.round(132 * scale),
      h: Math.round(132 * scale),
      extrudeHeight: Math.round(56 * scale),
      wallThickness: Math.round(8 * scale),
      color: '#3bd6f5',
      edgeColor: '#1b50c2',
      opacity: 0.88,
    }),
  )

  // 11. Folded Cobalt-Blue L-Bracket (lower right)
  world.pieces.push(
    makePiece(world, {
      label: 'Cobalt Bracket',
      kind: 'folded-l',
      plane: 'block',
      x: cx + width * 0.34,
      y: cy + height * 0.25,
      angle: -0.62,
      w: Math.round(115 * scale),
      h: Math.round(115 * scale),
      extrudeHeight: Math.round(44 * scale),
      wallThickness: Math.round(11 * scale),
      color: '#3474f5',
      edgeColor: '#1544b8',
      opacity: 0.9,
    }),
  )

  // 12a. Large Folded Tangerine Acrylic Arch
  world.pieces.push(
    makePiece(world, {
      label: 'Tangerine Arch',
      kind: 'folded-arch',
      plane: 'block',
      x: cx - width * 0.22,
      y: cy + height * 0.28,
      angle: -0.06,
      w: Math.round(142 * scale),
      h: Math.round(82 * scale),
      extrudeHeight: Math.round(32 * scale),
      wallThickness: Math.round(7 * scale),
      color: '#ff6e30',
      edgeColor: '#d93d08',
      opacity: 0.86,
      flip: 1,
    }),
  )

  // 12b. Small Separate Tangerine Acrylic Arch
  world.pieces.push(
    makePiece(world, {
      label: 'Small Tangerine Arch',
      kind: 'folded-arch',
      plane: 'block',
      x: cx - width * 0.22,
      y: cy + height * 0.3,
      angle: -0.06,
      w: Math.round(68 * scale),
      h: Math.round(38 * scale),
      extrudeHeight: Math.round(22 * scale),
      wallThickness: Math.round(5.5 * scale),
      color: '#ff6e30',
      edgeColor: '#d93d08',
      opacity: 0.86,
      flip: -1,
    }),
  )

  // 13. Translucent Vivid Cyan Triangle
  world.pieces.push(
    makePiece(world, {
      label: 'Cyan Prism',
      kind: 'triangle',
      plane: 'block',
      x: cx - width * 0.04,
      y: cy + height * 0.24,
      angle: -0.26,
      w: Math.round(126 * scale),
      h: Math.round(112 * scale),
      extrudeHeight: Math.round(24 * scale),
      wallThickness: Math.round(6 * scale),
      color: '#3ed8f7',
      edgeColor: '#0e9ec2',
      opacity: 0.9,
    }),
  )

  return world
}

export function spawnPieceFromPreset(
  world: TableWorld,
  preset: SpawnPreset,
  x?: number,
  y?: number,
): TablePiece {
  const scale = Math.max(
    0.68,
    Math.min(1.12, Math.min(world.width / 1180, world.height / 760)),
  )
  const baseX = x ?? world.width * (0.36 + Math.random() * 0.28)
  const baseY = y ?? world.height * (0.34 + Math.random() * 0.28)

  if (preset.bundle === 'polarizer-pair') {
    const p1 = makePiece(world, {
      label: 'Polarizer Film A',
      kind: 'polarizer',
      plane: 'block',
      x: baseX - 38 * scale,
      y: baseY - 14 * scale,
      angle: 0,
      w: Math.round(preset.w * scale),
      h: Math.round(preset.h * scale),
      extrudeHeight: Math.round(preset.extrudeHeight * scale),
      wallThickness: 3,
      color: preset.color,
      edgeColor: preset.edgeColor,
      opacity: preset.opacity,
    })
    const p2 = makePiece(world, {
      label: 'Polarizer Film B',
      kind: 'polarizer',
      plane: 'block',
      x: baseX + 42 * scale,
      y: baseY + 18 * scale,
      angle: Math.PI * 0.42, // poised nearly crossed so you immediately see the dark polarization overlap!
      w: Math.round(preset.w * scale),
      h: Math.round(preset.h * scale),
      extrudeHeight: Math.round(preset.extrudeHeight * scale),
      wallThickness: 3,
      color: preset.color,
      edgeColor: preset.edgeColor,
      opacity: preset.opacity,
    })
    p1.pitch = 0.55
    p2.pitch = 0.72
    p2.pitchAxis = 0.8
    world.pieces.push(p1, p2)
    world.selectedId = p2.id
    playAcrylicPop()
    return p2
  }

  if (preset.bundle === 'moire-pair') {
    const m1 = makePiece(world, {
      label: 'Moiré Grating A',
      kind: 'moire-lines',
      plane: 'sheet',
      x: baseX - 28 * scale,
      y: baseY - 12 * scale,
      angle: 0,
      w: Math.round(preset.w * scale),
      h: Math.round(preset.h * scale),
      extrudeHeight: 3,
      wallThickness: 2,
      color: preset.color,
      edgeColor: preset.edgeColor,
      opacity: preset.opacity,
    })
    const m2 = makePiece(world, {
      label: 'Moiré Grating B',
      kind: 'moire-lines',
      plane: 'sheet',
      x: baseX + 28 * scale,
      y: baseY + 14 * scale,
      angle: 0.11, // slight twist immediately produces hypnotic kinetic moiré fringes!
      w: Math.round(preset.w * scale),
      h: Math.round(preset.h * scale),
      extrudeHeight: 3,
      wallThickness: 2,
      color: preset.color,
      edgeColor: preset.edgeColor,
      opacity: preset.opacity,
    })
    world.pieces.push(m1, m2)
    world.selectedId = m2.id
    playAcrylicPop()
    return m2
  }

  if (preset.bundle === 'marble-cluster') {
    let last!: TablePiece
    for (let i = 0; i < 5; i++) {
      const pal = MARBLE_PALETTE[i % MARBLE_PALETTE.length]
      const a = (i / 5) * Math.PI * 2 + Math.random() * 0.4
      const dist = 26 + Math.random() * 22
      const d = Math.round((32 + Math.random() * 8) * scale)
      const m = makePiece(world, {
        label: 'Glass Marble',
        kind: 'marble',
        plane: 'block',
        material: 'marble',
        x: baseX + Math.cos(a) * dist,
        y: baseY + Math.sin(a) * dist,
        angle: Math.random() * Math.PI * 2,
        w: d,
        h: d,
        extrudeHeight: Math.round(d * 0.5),
        wallThickness: 3,
        color: pal.color,
        edgeColor: pal.edge,
        opacity: 0.92,
      })
      m.vx = Math.cos(a) * (140 + Math.random() * 140)
      m.vy = Math.sin(a) * (140 + Math.random() * 140)
      m.pushActiveTimer = 0.8
      world.pieces.push(m)
      last = m
    }
    world.selectedId = last.id
    playAcrylicClink(240, 0.35, 'marble')
    return last
  }

  const piece = makePiece(world, {
    label: preset.name,
    kind: preset.kind,
    plane: preset.plane,
    material: preset.material,
    x: baseX,
    y: baseY,
    angle: (Math.random() - 0.5) * 0.5,
    w: Math.round(preset.w * scale),
    h: Math.round(preset.h * scale),
    extrudeHeight: Math.round(preset.extrudeHeight * scale),
    wallThickness: Math.round(preset.wallThickness * scale),
    color: preset.color,
    edgeColor: preset.edgeColor,
    opacity: preset.opacity,
    glyph: preset.glyph,
  })

  if (piece.plane === 'block') {
    piece.pitch = 0.82
    piece.pitchVel = -1.1
    piece.pitchAxis = Math.random() * Math.PI * 2
  }
  piece.vx = (Math.random() - 0.5) * 90
  piece.vy = (Math.random() - 0.5) * 90
  piece.omega = (Math.random() - 0.5) * 1.4
  world.pieces.push(piece)
  world.selectedId = piece.id
  playAcrylicPop()
  return piece
}

export function spawnLetterPiece(
  world: TableWorld,
  rawChar: string,
  x?: number,
  y?: number,
): TablePiece {
  const glyph = (rawChar.trim().slice(0, 1) || 'A').toUpperCase()
  const pal = LETTER_PALETTE[world.nextId % LETTER_PALETTE.length]
  const scale = Math.max(
    0.72,
    Math.min(1.12, Math.min(world.width / 1180, world.height / 760)),
  )
  const px = x ?? world.width * (0.34 + Math.random() * 0.32)
  const py = y ?? world.height * (0.34 + Math.random() * 0.32)
  const piece = makePiece(world, {
    label: `Letter ${glyph}`,
    kind: 'letter',
    plane: 'block',
    x: px,
    y: py,
    angle: (Math.random() - 0.5) * 0.25,
    w: Math.round(104 * scale),
    h: Math.round(120 * scale),
    extrudeHeight: Math.round(12 * scale),
    wallThickness: 6,
    color: pal.color,
    edgeColor: pal.edge,
    opacity: 0.9,
    glyph,
  })
  piece.pitch = 0.72
  piece.pitchVel = -1.0
  piece.pitchAxis = Math.random() * Math.PI * 2
  world.pieces.push(piece)
  world.selectedId = piece.id
  playAcrylicPop()
  return piece
}

export function removePiece(world: TableWorld, pieceId: string) {
  const idx = world.pieces.findIndex((p) => p.id === pieceId)
  if (idx !== -1) {
    world.pieces.splice(idx, 1)
    // Remove any ink strokes attached to a deleted acetate sheet
    world.strokes = world.strokes.filter((s) => s.pieceId !== pieceId)
    if (world.selectedId === pieceId) world.selectedId = null
    if (world.hoveredId === pieceId) world.hoveredId = null
    if (world.hoistPieceId === pieceId) {
      world.hoistPieceId = null
      world.hoistHeld = false
    }
    playAcrylicLift(0.7)
  }
}

export function scatterWorld(world: TableWorld) {
  const cx = world.width * 0.5
  const cy = world.height * 0.5
  const padX = Math.min(140, world.width * 0.14)
  const padY = Math.min(120, world.height * 0.14)

  for (const p of world.pieces) {
    const targetX = padX + Math.random() * Math.max(80, world.width - padX * 2)
    const targetY = padY + Math.random() * Math.max(80, world.height - padY * 2)
    const dx = targetX - p.x
    const dy = targetY - p.y
    p.vx = dx * 2.1 + (Math.random() - 0.5) * 160
    p.vy = dy * 2.1 + (Math.random() - 0.5) * 160
    p.omega = (Math.random() - 0.5) * 3.8
    p.balanced = false
    if (p.plane === 'block' && p.kind !== 'marble') {
      p.pitch = Math.max(p.pitch, 0.35 + Math.random() * 0.45)
      p.pitchVel = 1.2 + Math.random() * 1.5
      p.pitchAxis = Math.random() * Math.PI * 2
      p.wobblePrecess = 0
    }
    p.bounceCount = 0
    p.pushActiveTimer = 0.8
    const distC = Math.hypot(p.x - cx, p.y - cy)
    if (distC < 40) {
      p.vx += (Math.random() - 0.5) * 260
    }
  }
  playAcrylicPop()
}

export function resizeWorld(world: TableWorld, newWidth: number, newHeight: number) {
  if (world.width <= 0 || world.height <= 0) {
    world.width = newWidth
    world.height = newHeight
    return
  }
  const sx = newWidth / world.width
  const sy = newHeight / world.height
  for (const p of world.pieces) {
    p.x *= sx
    p.y *= sy
  }
  for (const s of world.strokes) {
    if (s.pieceId === null) {
      for (const pt of s.points) {
        pt.x *= sx
        pt.y *= sy
      }
    }
  }
  world.width = newWidth
  world.height = newHeight
}

// ============================================================================
// Drawing & Physical Felt Eraser Ink System
// ============================================================================

export function startInkStroke(
  world: TableWorld,
  wx: number,
  wy: number,
  color: string,
  width = 7,
) {
  // Check if user is drawing on top of a movable clear Acetate sheet!
  const sorted = [...world.pieces]
    .filter((p) => p.kind === 'acetate')
    .sort((a, b) => b.zIndex - a.zIndex)
  const targetSheet = sorted.find((p) => hitTestPiece(p, wx, wy)) ?? null

  const pt = targetSheet ? worldToLocal(targetSheet, wx, wy) : { x: wx, y: wy }
  const stroke: InkStroke = {
    id: `stroke-${world.nextStrokeId++}`,
    color,
    width,
    pieceId: targetSheet ? targetSheet.id : null,
    points: [pt],
  }
  world.strokes.push(stroke)
  world.activeStrokeId = stroke.id
}

export function appendInkPoint(world: TableWorld, wx: number, wy: number) {
  if (!world.activeStrokeId) return
  const stroke = world.strokes.find((s) => s.id === world.activeStrokeId)
  if (!stroke) return

  let pt: Vec2 = { x: wx, y: wy }
  if (stroke.pieceId) {
    const sheet = world.pieces.find((p) => p.id === stroke.pieceId)
    if (!sheet) return
    pt = worldToLocal(sheet, wx, wy)
  }

  const last = stroke.points[stroke.points.length - 1]
  if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 2.2) return
  stroke.points.push(pt)
}

export function endInkStroke(world: TableWorld) {
  world.activeStrokeId = null
}

export function clearAllInk(world: TableWorld) {
  world.strokes = []
  world.activeStrokeId = null
  playFeltRub(220)
}

/**
 * Erase any ink points within `radius` of world point (wx, wy) — works on both
 * table-level strokes AND strokes drawn onto movable clear acetate sheets!
 */
export function eraseInkAt(
  world: TableWorld,
  wx: number,
  wy: number,
  radius: number,
  speed = 180,
): boolean {
  if (world.strokes.length === 0) return false
  const r2 = radius * radius
  const nextStrokes: InkStroke[] = []
  let erasedAny = false

  for (const stroke of world.strokes) {
    const sheet = stroke.pieceId
      ? world.pieces.find((p) => p.id === stroke.pieceId)
      : null
    if (stroke.pieceId && !sheet) continue

    let currentSeg: Vec2[] = []
    let strokeTouched = false

    for (const pt of stroke.points) {
      const worldPt = sheet ? localToWorld(sheet, pt) : pt
      const dx = worldPt.x - wx
      const dy = worldPt.y - wy
      if (dx * dx + dy * dy <= r2) {
        strokeTouched = true
        erasedAny = true
        if (currentSeg.length >= 2) {
          nextStrokes.push({
            id: `stroke-${world.nextStrokeId++}`,
            color: stroke.color,
            width: stroke.width,
            pieceId: stroke.pieceId,
            points: currentSeg,
          })
        }
        currentSeg = []
      } else {
        currentSeg.push(pt)
      }
    }

    if (!strokeTouched) {
      nextStrokes.push(stroke)
    } else if (currentSeg.length >= 2) {
      nextStrokes.push({
        id: `stroke-${world.nextStrokeId++}`,
        color: stroke.color,
        width: stroke.width,
        pieceId: stroke.pieceId,
        points: currentSeg,
      })
    }
  }

  if (erasedAny) {
    world.strokes = nextStrokes
    playFeltRub(speed)
  }
  return erasedAny
}

// ============================================================================
// Geometry & Hit Testing
// ============================================================================

export function getLocalPolygon(p: TablePiece): Vec2[] | null {
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  switch (p.kind) {
    case 'disc':
    case 'ring':
    case 'marble':
    case 'moire-rings':
      return null // exact circle
    case 'triangle':
      return [
        { x: 0, y: -hh },
        { x: hw, y: hh },
        { x: -hw, y: hh },
      ]
    case 'diamond':
      return [
        { x: 0, y: -hh },
        { x: hw, y: 0 },
        { x: 0, y: hh },
        { x: -hw, y: 0 },
      ]
    case 'mesh': {
      const pts: Vec2[] = []
      const count = 8
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2
        const rMod = 0.84 + 0.16 * Math.sin(a * 2.0 + p.seed)
        pts.push({
          x: Math.cos(a) * hw * rMod,
          y: Math.sin(a) * hh * rMod,
        })
      }
      return pts
    }
    default:
      return [
        { x: -hw, y: -hh },
        { x: hw, y: -hh },
        { x: hw, y: hh },
        { x: -hw, y: hh },
      ]
  }
}

export function localToWorld(p: TablePiece, local: Vec2): Vec2 {
  const c = Math.cos(p.angle)
  const s = Math.sin(p.angle)
  return {
    x: p.x + local.x * c - local.y * s,
    y: p.y + local.x * s + local.y * c,
  }
}

export function worldToLocal(p: TablePiece, wx: number, wy: number): Vec2 {
  const dx = wx - p.x
  const dy = wy - p.y
  const c = Math.cos(-p.angle)
  const s = Math.sin(-p.angle)
  return {
    x: dx * c - dy * s,
    y: dx * s + dy * c,
  }
}

function pointInPolygon(pt: Vec2, poly: Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x
    const yi = poly[i].y
    const xj = poly[j].x
    const yj = poly[j].y
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

export function hitTestPiece(
  p: TablePiece,
  wx: number,
  wy: number,
  extraPad = 0,
): boolean {
  const local = worldToLocal(p, wx, wy)
  const basePad =
    p.kind === 'marble' ||
    p.kind === 'paperclip' ||
    p.kind === 'key' ||
    p.kind === 'folded-arch'
      ? 12
      : 7
  const pad = basePad + extraPad

  if (p.kind === 'disc' || p.kind === 'marble' || p.kind === 'moire-rings') {
    const r = p.w * 0.5 + pad
    return local.x * local.x + local.y * local.y <= r * r
  }
  if (p.kind === 'ring') {
    const outer = p.w * 0.5 + pad
    const d2 = local.x * local.x + local.y * local.y
    if (extraPad > 0) {
      // Forgiving pass: allow grabbing anywhere within outer ring halo
      return d2 <= outer * outer
    }
    const inner = Math.max(0, p.w * 0.5 - p.wallThickness - pad)
    return d2 <= outer * outer && d2 >= inner * inner
  }
  const poly = getLocalPolygon(p)
  if (!poly) return false
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  const scaled = {
    x: local.x * (hw / (hw + pad)),
    y: local.y * (hh / (hh + pad)),
  }
  return pointInPolygon(scaled, poly)
}

export function findTopPieceAt(
  world: TableWorld,
  wx: number,
  wy: number,
): TablePiece | null {
  const sorted = [...world.pieces].sort((a, b) => b.zIndex - a.zIndex)

  // Pass 1: Direct interior hit (top-most wins so overlapping layers always pick cleanly)
  for (const p of sorted) {
    if (hitTestPiece(p, wx, wy, 0)) return p
  }

  // Pass 2: Forgiving halo (~20px around any edge) — pick the closest nearby piece
  // so slightly missing an edge grabs it cleanly instead of pushing it away!
  let best: TablePiece | null = null
  let bestDistSq = Infinity
  for (const p of sorted) {
    if (!hitTestPiece(p, wx, wy, 18)) continue
    const dx = wx - p.x
    const dy = wy - p.y
    const edgeDist = Math.max(0, Math.hypot(dx, dy) - Math.min(p.w, p.h) * 0.5)
    const score = edgeDist * edgeDist
    if (score < bestDistSq) {
      bestDistSq = score
      best = p
    }
  }
  return best
}

export function bringToFront(world: TableWorld, piece: TablePiece) {
  piece.zIndex = world.nextZ++
}

export function startPointerInteraction(
  world: TableWorld,
  pointerId: number,
  x: number,
  y: number,
  opts?: { edgeStand?: boolean },
): 'grab' | 'push' {
  const hit = findTopPieceAt(world, x, y)
  if (hit) {
    bringToFront(world, hit)
    world.selectedId = hit.id
    const rawLocal = worldToLocal(hit, x, y)
    // Clamp grab anchor cleanly onto the shape's boundary if grabbed from the forgiving halo
    const hw = hit.w * 0.5
    const hh = hit.h * 0.5
    const localAnchor = {
      x: Math.max(-hw, Math.min(hw, rawLocal.x)),
      y: Math.max(-hh, Math.min(hh, rawLocal.y)),
    }
    const edgeStand = Boolean(opts?.edgeStand) && hit.kind !== 'marble'
    hit.bounceCount = 0
    hit.wobblePrecess = 0
    hit.balanced = false

    const gx = x - hit.x
    const gy = y - hit.y
    const gLen = Math.hypot(gx, gy)
    const vx = gLen > 10 ? gx / gLen : 0
    const vy = gLen > 10 ? gy / gLen : 1
    const axis = Math.atan2(-vx, vy)

    if (edgeStand) {
      hit.pitchAxis = axis
    }

    world.grabs.set(pointerId, {
      pointerId,
      pieceId: hit.id,
      localAnchor,
      targetX: x,
      targetY: y,
      prevX: x,
      prevY: y,
      smoothVx: 0,
      smoothVy: 0,
      downTime: performance.now(),
      movedDist: 0,
      edgeStand,
      downX: x,
      downY: y,
      pullDirX: -vx,
      pullDirY: -vy,
      initialPitch: hit.pitch,
      initialAxis: axis,
      targetPitch: edgeStand ? Math.max(hit.pitch, 0.32) : hit.pitch,
      targetAxis: axis,
    })
    if (hit.material === 'metal') {
      playAcrylicClink(160, hit.mass, 'metal')
    } else if (hit.material === 'marble') {
      playAcrylicClink(160, hit.mass, 'marble')
    } else {
      playAcrylicLift(hit.mass)
    }
    return 'grab'
  }

  world.selectedId = null
  world.pushers.set(pointerId, {
    pointerId,
    x,
    y,
    prevX: x,
    prevY: y,
    vx: 0,
    vy: 0,
    movedDist: 0,
    radius: 26,
    strength: 1,
  })
  return 'push'
}

export function beginVerticalHoist(world: TableWorld): boolean {
  let target: TablePiece | undefined
  for (const grab of world.grabs.values()) {
    target = world.pieces.find((p) => p.id === grab.pieceId)
    if (target) break
  }
  if (!target && world.hoveredId) {
    target = world.pieces.find((p) => p.id === world.hoveredId)
  }
  if (!target && world.selectedId) {
    target = world.pieces.find((p) => p.id === world.selectedId)
  }
  if (!target && world.pieces.length > 0) {
    target = [...world.pieces].sort((a, b) => b.zIndex - a.zIndex)[0]
  }
  if (!target || target.kind === 'marble') return false

  bringToFront(world, target)
  world.selectedId = target.id
  world.hoistHeld = true
  world.hoistPieceId = target.id
  target.bounceCount = 0
  target.wobblePrecess = 0
  target.balanced = false
  if (target.pitch < 0.05) {
    target.pitchAxis = target.angle
  }
  playAcrylicLift(target.mass)
  return true
}

export function releaseVerticalHoist(world: TableWorld, dropBoost = 0) {
  if (!world.hoistHeld && !world.hoistPieceId) return
  const piece = world.hoistPieceId
    ? world.pieces.find((p) => p.id === world.hoistPieceId)
    : undefined
  world.hoistHeld = false
  world.hoistPieceId = null
  if (piece && dropBoost > 0 && piece.pitch > 0.04) {
    piece.balanced = false
    piece.pitchVel = Math.min(piece.pitchVel, -dropBoost)
  }
}

export function tossPieceVertically(world: TableWorld) {
  let target: TablePiece | undefined
  if (world.hoveredId) {
    target = world.pieces.find((p) => p.id === world.hoveredId)
  }
  if (!target && world.selectedId) {
    target = world.pieces.find((p) => p.id === world.selectedId)
  }
  if (!target && world.pieces.length > 0) {
    target = [...world.pieces].sort((a, b) => b.zIndex - a.zIndex)[0]
  }
  if (!target || target.kind === 'marble') return

  bringToFront(world, target)
  world.selectedId = target.id
  target.bounceCount = 0
  target.wobblePrecess = 0
  target.balanced = false
  target.pitchAxis = target.angle + (Math.random() - 0.5) * 0.6
  target.pitch = Math.max(target.pitch, 1.38)
  target.pitchVel = 0.35
  playAcrylicLift(target.mass)
}

export function movePointerInteraction(
  world: TableWorld,
  pointerId: number,
  x: number,
  y: number,
) {
  const grab = world.grabs.get(pointerId)
  if (grab) {
    const dx = x - grab.targetX
    const dy = y - grab.targetY
    grab.movedDist += Math.hypot(dx, dy)
    grab.prevX = grab.targetX
    grab.prevY = grab.targetY
    grab.targetX = x
    grab.targetY = y

    if (grab.edgeStand) {
      const piece = world.pieces.find((p) => p.id === grab.pieceId)
      if (piece) {
        const totalDx = x - grab.downX
        const totalDy = y - grab.downY
        const pullInward = totalDx * grab.pullDirX + totalDy * grab.pullDirY
        const pullUpward = -totalDy
        const effectivePull = pullInward * 0.82 + pullUpward * 0.58
        const span = Math.max(54, Math.min(piece.w, piece.h) * 0.72)

        const rawPitch = 0.28 + (effectivePull / span) * (Math.PI * 0.5 - 0.16)
        grab.targetPitch = Math.max(0.02, Math.min(Math.PI * 0.54, rawPitch))

        const perp = totalDx * -grab.pullDirY + totalDy * grab.pullDirX
        grab.targetAxis =
          grab.initialAxis + (perp / (span * 2.2)) * Math.min(1, rawPitch)
      }
    }
    return
  }

  const pusher = world.pushers.get(pointerId)
  if (pusher) {
    pusher.movedDist += Math.hypot(x - pusher.x, y - pusher.y)
    pusher.prevX = pusher.x
    pusher.prevY = pusher.y
    pusher.x = x
    pusher.y = y
    return
  }

  const hit = findTopPieceAt(world, x, y)
  world.hoveredId = hit ? hit.id : null
}

export function endPointerInteraction(world: TableWorld, pointerId: number) {
  const grab = world.grabs.get(pointerId)
  if (grab) {
    const piece = world.pieces.find((p) => p.id === grab.pieceId)
    if (piece) {
      if (grab.edgeStand) {
        piece.bounceCount = 0
        piece.wobblePrecess = 0
        // Edge-balancing sweet spot! If released delicately near dead-vertical (~87°–92°), it balances!
        if (
          piece.plane === 'block' &&
          Math.abs(piece.pitch - Math.PI * 0.5) < 0.05 &&
          Math.abs(piece.pitchVel) < 1.1
        ) {
          piece.balanced = true
          piece.pitch = Math.PI * 0.5
          piece.pitchVel = 0
          playBalanceChime()
        }
      } else {
        const speed = Math.hypot(piece.vx, piece.vy)
        const cap = 1550
        if (speed > cap) {
          const s = cap / speed
          piece.vx *= s
          piece.vy *= s
        }
        if (piece.material === 'metal') {
          playAcrylicClink(Math.max(120, speed * 0.4), piece.mass, 'metal')
        } else if (piece.material === 'marble') {
          playAcrylicClink(Math.max(120, speed * 0.4), piece.mass, 'marble')
        } else {
          playAcrylicSettle(piece.mass, speed)
        }
      }
    }
    world.grabs.delete(pointerId)
    return
  }

  world.pushers.delete(pointerId)
}

export function rotatePieceByWheel(
  world: TableWorld,
  x: number,
  y: number,
  delta: number,
) {
  let target: TablePiece | undefined
  for (const grab of world.grabs.values()) {
    const found = world.pieces.find((p) => p.id === grab.pieceId)
    if (found) {
      target = found
      break
    }
  }
  if (!target) {
    target = findTopPieceAt(world, x, y) ?? undefined
  }
  if (!target) return

  const impulse = Math.max(-2.6, Math.min(2.6, delta * 0.0085))
  if (target.pitch > 0.35) {
    target.pitchAxis += impulse * 0.14
  }
  target.omega += impulse
  target.z = Math.max(target.z, 5)
  world.selectedId = target.id
}

export function handleDoubleTap(world: TableWorld, x: number, y: number) {
  const hit = findTopPieceAt(world, x, y)
  if (!hit || hit.kind === 'marble') return
  hit.bounceCount = 0
  hit.wobblePrecess = 0
  hit.balanced = false
  if (
    hit.kind === 'folded-u' ||
    hit.kind === 'folded-l' ||
    hit.kind === 'folded-arch'
  ) {
    hit.flip = hit.flip === 1 ? -1 : 1
    hit.pitch = 0.72
    hit.pitchVel = 1.6
    hit.pitchAxis = hit.angle
    hit.omega += hit.flip * 1.8
    playAcrylicPop()
  } else {
    hit.pitch = 1.18
    hit.pitchVel = 0.9
    hit.pitchAxis = Math.atan2(y - hit.y, x - hit.x) + Math.PI * 0.5
    playAcrylicLift(hit.mass)
  }
}

// ============================================================================
// Rigid-body Collision Primitives
// ============================================================================

interface Contact {
  nx: number
  ny: number
  depth: number
  cx: number
  cy: number
}

function getWorldPoly(p: TablePiece): Vec2[] | null {
  const local = getLocalPolygon(p)
  if (!local) return null
  const c = Math.cos(p.angle)
  const s = Math.sin(p.angle)
  return local.map((v) => ({
    x: p.x + v.x * c - v.y * s,
    y: p.y + v.x * s + v.y * c,
  }))
}

function boundingRadius(p: TablePiece): number {
  if (
    p.kind === 'disc' ||
    p.kind === 'ring' ||
    p.kind === 'marble' ||
    p.kind === 'moire-rings'
  ) {
    return p.w * 0.5
  }
  return Math.hypot(p.w * 0.5, p.h * 0.5)
}

function collideCircleCircle(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
): Contact | null {
  const dx = bx - ax
  const dy = by - ay
  const distSq = dx * dx + dy * dy
  const minDist = ar + br
  if (distSq >= minDist * minDist) return null
  const dist = Math.sqrt(distSq)
  if (dist < 1e-5) {
    return { nx: 1, ny: 0, depth: minDist, cx: ax, cy: ay }
  }
  const nx = dx / dist
  const ny = dy / dist
  return {
    nx,
    ny,
    depth: minDist - dist,
    cx: ax + nx * ar,
    cy: ay + ny * ar,
  }
}

function collideCirclePoly(
  cx: number,
  cy: number,
  cr: number,
  poly: Vec2[],
): Contact | null {
  let closestX = poly[0].x
  let closestY = poly[0].y
  let minDistSq = Infinity

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const abx = b.x - a.x
    const aby = b.y - a.y
    const lenSq = abx * abx + aby * aby
    let t = lenSq > 1e-6 ? ((cx - a.x) * abx + (cy - a.y) * aby) / lenSq : 0
    t = Math.max(0, Math.min(1, t))
    const px = a.x + abx * t
    const py = a.y + aby * t
    const d2 = (cx - px) * (cx - px) + (cy - py) * (cy - py)
    if (d2 < minDistSq) {
      minDistSq = d2
      closestX = px
      closestY = py
    }
  }

  const inside = pointInPolygon({ x: cx, y: cy }, poly)
  if (!inside && minDistSq >= cr * cr) return null

  const dist = Math.sqrt(minDistSq)
  let nx = dist > 1e-5 ? (closestX - cx) / dist : 1
  let ny = dist > 1e-5 ? (closestY - cy) / dist : 0
  let depth = cr - dist

  if (inside) {
    nx = -nx
    ny = -ny
    depth = cr + dist
  }

  return { nx, ny, depth, cx: closestX, cy: closestY }
}

function projectPoly(poly: Vec2[], ax: number, ay: number): [number, number] {
  let min = Infinity
  let max = -Infinity
  for (const v of poly) {
    const d = v.x * ax + v.y * ay
    if (d < min) min = d
    if (d > max) max = d
  }
  return [min, max]
}

function collidePolyPoly(
  polyA: Vec2[],
  polyB: Vec2[],
  axCenter: number,
  ayCenter: number,
  bxCenter: number,
  byCenter: number,
): Contact | null {
  let minOverlap = Infinity
  let bestNx = 0
  let bestNy = 0

  const testAxes = (poly: Vec2[]) => {
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i]
      const p2 = poly[(i + 1) % poly.length]
      const ex = p2.x - p1.x
      const ey = p2.y - p1.y
      const len = Math.hypot(ex, ey)
      if (len < 1e-5) continue
      const nx = -ey / len
      const ny = ex / len

      const [minA, maxA] = projectPoly(polyA, nx, ny)
      const [minB, maxB] = projectPoly(polyB, nx, ny)
      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB)
      if (overlap <= 0) return false
      if (overlap < minOverlap) {
        minOverlap = overlap
        bestNx = nx
        bestNy = ny
      }
    }
    return true
  }

  if (!testAxes(polyA)) return null
  if (!testAxes(polyB)) return null

  const dx = bxCenter - axCenter
  const dy = byCenter - ayCenter
  if (dx * bestNx + dy * bestNy < 0) {
    bestNx = -bestNx
    bestNy = -bestNy
  }

  let deepestB = polyB[0]
  let minProjB = Infinity
  for (const v of polyB) {
    const d = v.x * bestNx + v.y * bestNy
    if (d < minProjB) {
      minProjB = d
      deepestB = v
    }
  }
  let deepestA = polyA[0]
  let maxProjA = -Infinity
  for (const v of polyA) {
    const d = v.x * bestNx + v.y * bestNy
    if (d > maxProjA) {
      maxProjA = d
      deepestA = v
    }
  }

  return {
    nx: bestNx,
    ny: bestNy,
    depth: minOverlap,
    cx: (deepestA.x + deepestB.x) * 0.5,
    cy: (deepestA.y + deepestB.y) * 0.5,
  }
}

function detectPiecesCollision(a: TablePiece, b: TablePiece): Contact | null {
  const ra = boundingRadius(a)
  const rb = boundingRadius(b)
  const dx = b.x - a.x
  const dy = b.y - a.y
  if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) return null

  const polyA = getWorldPoly(a)
  const polyB = getWorldPoly(b)

  if (!polyA && !polyB) {
    return collideCircleCircle(a.x, a.y, a.w * 0.5, b.x, b.y, b.w * 0.5)
  }
  if (!polyA && polyB) {
    return collideCirclePoly(a.x, a.y, a.w * 0.5, polyB)
  }
  if (polyA && !polyB) {
    const c = collideCirclePoly(b.x, b.y, b.w * 0.5, polyA)
    if (!c) return null
    return { nx: -c.nx, ny: -c.ny, depth: c.depth, cx: c.cx, cy: c.cy }
  }
  return collidePolyPoly(polyA!, polyB!, a.x, a.y, b.x, b.y)
}

function resolveCollision(
  a: TablePiece,
  b: TablePiece,
  contact: Contact,
  aGrabbed: boolean,
  bGrabbed: boolean,
) {
  // Bumping a delicately balanced upright piece tips it over!
  if (a.balanced) {
    a.balanced = false
    a.pitchVel = -1.6
  }
  if (b.balanced) {
    b.balanced = false
    b.pitchVel = -1.6
  }

  const invMassA = aGrabbed ? 0.25 / a.mass : 1 / a.mass
  const invMassB = bGrabbed ? 0.25 / b.mass : 1 / b.mass
  const invMassSum = invMassA + invMassB
  if (invMassSum <= 0) return

  const slop = 0.4
  const percent = 0.62
  const corrMag = (Math.max(0, contact.depth - slop) / invMassSum) * percent
  a.x -= contact.nx * corrMag * invMassA
  a.y -= contact.ny * corrMag * invMassA
  b.x += contact.nx * corrMag * invMassB
  b.y += contact.ny * corrMag * invMassB

  const rax = contact.cx - a.x
  const ray = contact.cy - a.y
  const rbx = contact.cx - b.x
  const rby = contact.cy - b.y

  const vax = a.vx - a.omega * ray
  const vay = a.vy + a.omega * rax
  const vbx = b.vx - b.omega * rby
  const vby = b.vy + b.omega * rbx

  const rvx = vbx - vax
  const rvy = vby - vay
  const velAlongNormal = rvx * contact.nx + rvy * contact.ny

  if (velAlongNormal > 0) return

  const isMarblePair = a.kind === 'marble' || b.kind === 'marble'
  const restitution = isMarblePair ? 0.72 : 0.26
  const invInertiaA = 1 / a.inertia
  const invInertiaB = 1 / b.inertia

  const raCrossN = rax * contact.ny - ray * contact.nx
  const rbCrossN = rbx * contact.ny - rby * contact.nx

  const denom =
    invMassSum +
    raCrossN * raCrossN * invInertiaA +
    rbCrossN * rbCrossN * invInertiaB

  const j = (-(1 + restitution) * velAlongNormal) / denom
  const impX = j * contact.nx
  const impY = j * contact.ny

  a.vx -= impX * invMassA
  a.vy -= impY * invMassA
  a.omega -= raCrossN * j * invInertiaA * 0.85

  b.vx += impX * invMassB
  b.vy += impY * invMassB
  b.omega += rbCrossN * j * invInertiaB * 0.85

  const tx = rvx - velAlongNormal * contact.nx
  const ty = rvy - velAlongNormal * contact.ny
  const tLen = Math.hypot(tx, ty)
  if (tLen > 1e-4) {
    const tnx = tx / tLen
    const tny = ty / tLen
    const raCrossT = rax * tny - ray * tnx
    const rbCrossT = rbx * tny - rby * tnx
    const denomT =
      invMassSum +
      raCrossT * raCrossT * invInertiaA +
      rbCrossT * rbCrossT * invInertiaB
    let jt = -(rvx * tnx + rvy * tny) / denomT
    const mu = isMarblePair ? 0.08 : 0.22
    const maxJt = j * mu
    jt = Math.max(-maxJt, Math.min(maxJt, jt))

    const fImpX = jt * tnx
    const fImpY = jt * tny
    a.vx -= fImpX * invMassA
    a.vy -= fImpY * invMassA
    a.omega -= raCrossT * jt * invInertiaA * 0.75
    b.vx += fImpX * invMassB
    b.vy += fImpY * invMassB
    b.omega += rbCrossT * jt * invInertiaB * 0.75
  }

  if (aGrabbed || bGrabbed) {
    a.pushActiveTimer = Math.max(a.pushActiveTimer, 0.75)
    b.pushActiveTimer = Math.max(b.pushActiveTimer, 0.75)
  } else {
    const cascadeTime = Math.max(a.pushActiveTimer, b.pushActiveTimer)
    if (cascadeTime > 0.05) {
      a.pushActiveTimer = Math.max(a.pushActiveTimer, cascadeTime * 0.85)
      b.pushActiveTimer = Math.max(b.pushActiveTimer, cascadeTime * 0.85)
    }
  }

  const impactSpeed = Math.abs(velAlongNormal)
  if (impactSpeed > 48) {
    const mat: AcousticMaterial =
      a.material === 'metal' || b.material === 'metal'
        ? 'metal'
        : a.material === 'marble' || b.material === 'marble'
          ? 'marble'
          : 'acrylic'
    playAcrylicClink(impactSpeed, (a.mass + b.mass) * 0.5, mat)
  }
}

/**
 * Step the tactile physics simulation, eraser ink wiping, hand-cursor smoothing & color-chord chimes.
 */
export function stepWorld(world: TableWorld, dtRaw: number) {
  const dt = Math.min(0.032, Math.max(0.001, dtRaw))
  world.time += dt
  const substeps = 4
  const h = dt / substeps
  const effectivePushMode = world.mode === 'push' || world.shiftHeld

  // Smooth articulated hand cursor motion + snappy spring close-down grab animation
  const cur = world.cursor
  const prevSmX = cur.smoothX
  const prevSmY = cur.smoothY
  cur.smoothX += (cur.x - cur.smoothX) * Math.min(1, dt * 28)
  cur.smoothY += (cur.y - cur.smoothY) * Math.min(1, dt * 28)
  cur.vx = (cur.smoothX - prevSmX) / dt
  cur.vy = (cur.smoothY - prevSmY) / dt
  const targetPress = cur.pressing ? 1 : 0
  cur.pressAmount += (targetPress - cur.pressAmount) * Math.min(1, dt * 20)

  // Tactile spring for hand closing down (snappy close on press, smooth organic open on release)
  const grabTarget = cur.pressing ? 1 : 0
  const grabStiff = cur.pressing ? 420 : 280
  const grabDamp = cur.pressing ? 26 : 24
  const grabAcc = (grabTarget - cur.grabProgress) * grabStiff - cur.grabVel * grabDamp
  cur.grabVel += grabAcc * dt
  cur.grabProgress = Math.max(0, Math.min(1.08, cur.grabProgress + cur.grabVel * dt))

  // Update hand pose cleanly
  let anyStand = false
  for (const g of world.grabs.values()) {
    if (g.edgeStand) anyStand = true
  }
  if (world.mode === 'draw') {
    cur.pose = 'draw'
  } else if (anyStand || world.hoistHeld) {
    cur.pose = 'stand'
  } else if (world.pushers.size > 0 || (world.mode === 'push' && cur.pressing)) {
    cur.pose = 'sweep'
  } else if (world.grabs.size > 0) {
    cur.pose = 'pinch'
  } else {
    cur.pose = 'hover'
  }

  // Update pusher velocities
  for (const pusher of world.pushers.values()) {
    const rawVx = (pusher.x - pusher.prevX) / dt
    const rawVy = (pusher.y - pusher.prevY) / dt
    pusher.vx = pusher.vx * 0.45 + rawVx * 0.55
    pusher.vy = pusher.vy * 0.45 + rawVy * 0.55
    pusher.prevX = pusher.x
    pusher.prevY = pusher.y
  }

  const grabbedIds = new Set<string>()
  const edgeStandGrabs = new Map<string, PointerGrab>()
  const grabbedHeightTargets = new Map<string, number>()
  for (const g of world.grabs.values()) {
    grabbedIds.add(g.pieceId)
    if (g.edgeStand) {
      edgeStandGrabs.set(g.pieceId, g)
    } else {
      const desired = effectivePushMode ? 2 : 14
      const prev = grabbedHeightTargets.get(g.pieceId) ?? 0
      grabbedHeightTargets.set(g.pieceId, Math.max(prev, desired))
    }
  }

  for (let step = 0; step < substeps; step++) {
    // 1. Tactile off-center grab springs
    for (const grab of world.grabs.values()) {
      if (grab.edgeStand) continue
      const p = world.pieces.find((item) => item.id === grab.pieceId)
      if (!p) continue

      const anchor = localToWorld(p, grab.localAnchor)
      const rx = anchor.x - p.x
      const ry = anchor.y - p.y
      const anchorVx = p.vx - p.omega * ry
      const anchorVy = p.vy + p.omega * rx

      const dx = grab.targetX - anchor.x
      const dy = grab.targetY - anchor.y

      const stiffness = effectivePushMode ? 310 : 380
      const damping = effectivePushMode ? 24 : 26

      const fx = (dx * stiffness - anchorVx * damping) * p.mass
      const fy = (dy * stiffness - anchorVy * damping) * p.mass

      p.vx += (fx / p.mass) * h
      p.vy += (fy / p.mass) * h

      const torque = rx * fy - ry * fx
      p.omega += (torque / p.inertia) * h * 0.55
      p.omega *= Math.exp(-5.5 * h)
    }

    // 2. Hand-sweep pusher collisions (only activate once the user actually sweeps across open glass!)
    for (const pusher of world.pushers.values()) {
      if (pusher.movedDist < 8) continue
      const ramp = Math.min(1, (pusher.movedDist - 8) / 18)
      const pushSpeed = Math.hypot(pusher.vx, pusher.vy)
      const dynRadius = (pusher.radius + Math.min(16, pushSpeed * 0.012)) * ramp

      for (const p of world.pieces) {
        if (grabbedIds.has(p.id)) continue
        const poly = getWorldPoly(p)
        const contact = poly
          ? collideCirclePoly(pusher.x, pusher.y, dynRadius, poly)
          : collideCircleCircle(
              pusher.x,
              pusher.y,
              dynRadius,
              p.x,
              p.y,
              p.w * 0.5,
            )
        if (!contact) continue

        if (p.balanced) {
          p.balanced = false
          p.pitchVel = -2.0
        }

        const pushFactor = p.plane === 'sheet' ? 0.82 : 0.92
        p.x += contact.nx * contact.depth * pushFactor
        p.y += contact.ny * contact.depth * pushFactor

        const relVx = p.vx - pusher.vx
        const relVy = p.vy - pusher.vy
        const vn = relVx * contact.nx + relVy * contact.ny
        if (vn < 0) {
          const impulseMag =
            -(1.25 * vn) * (p.plane === 'sheet' ? 0.85 : 0.95)
          p.vx += contact.nx * impulseMag
          p.vy += contact.ny * impulseMag

          const rx = contact.cx - p.x
          const ry = contact.cy - p.y
          const torque =
            rx * (contact.ny * impulseMag * p.mass) -
            ry * (contact.nx * impulseMag * p.mass)
          p.omega += (torque / p.inertia) * 0.9

          if (Math.abs(vn) > 85) {
            playAcrylicClink(Math.abs(vn) * 0.8, p.mass, p.material)
          }
        }
        p.pushActiveTimer = 0.75
      }
    }

    // 3. Piece-to-piece rigid-body collisions (includes sheets like the big cyan sheet & wire mesh!)
    const n = world.pieces.length
    for (let i = 0; i < n; i++) {
      const a = world.pieces[i]
      for (let j = i + 1; j < n; j++) {
        const b = world.pieces[j]
        if (Math.abs(a.z - b.z) > 42) continue

        const aGrabbed = grabbedIds.has(a.id)
        const bGrabbed = grabbedIds.has(b.id)
        // Marbles always bounce off other marbles & comb/rake even in Overlap mode!
        const marbleCollide =
          (a.kind === 'marble' && b.kind === 'marble') ||
          (a.kind === 'marble' && b.kind === 'comb') ||
          (b.kind === 'marble' && a.kind === 'comb')

        const eitherMoving =
          a.vx * a.vx + a.vy * a.vy > 144 || b.vx * b.vx + b.vy * b.vy > 144
        const bothSheetsStatic =
          a.plane === 'sheet' &&
          b.plane === 'sheet' &&
          !aGrabbed &&
          !bGrabbed &&
          !eitherMoving &&
          a.pushActiveTimer <= 0 &&
          b.pushActiveTimer <= 0

        const shouldCollide =
          (effectivePushMode && !bothSheetsStatic && (aGrabbed || bGrabbed || eitherMoving || a.pushActiveTimer > 0 || b.pushActiveTimer > 0 || (a.plane === 'block' && b.plane === 'block'))) ||
          marbleCollide ||
          (!aGrabbed &&
            !bGrabbed &&
            (a.pushActiveTimer > 0 || b.pushActiveTimer > 0))

        if (!shouldCollide) continue

        const contact = detectPiecesCollision(a, b)
        if (contact) {
          resolveCollision(a, b, contact, aGrabbed, bGrabbed)
        }
      }
    }

    // 4. Integration, damping, borders, 3D edge-stand & wobble physics
    const margin = 18
    for (const p of world.pieces) {
      const isGrabbed = grabbedIds.has(p.id)
      const prevVx = p.vx
      const prevVy = p.vy

      p.x += p.vx * h
      p.y += p.vy * h
      p.angle += p.omega * h

      if (!isGrabbed) {
        const linearDrag =
          p.kind === 'marble'
            ? 1.15
            : p.plane === 'sheet'
              ? 5.2
              : 3.1 / Math.pow(p.mass, 0.18)
        const angularDrag =
          p.kind === 'marble' ? 1.5 : p.plane === 'sheet' ? 5.8 : 3.4
        p.vx *= Math.exp(-linearDrag * h)
        p.vy *= Math.exp(-linearDrag * h)
        p.omega *= Math.exp(-angularDrag * h)

        if (Math.hypot(p.vx, p.vy) < 3.5) {
          p.vx *= 0.85
          p.vy *= 0.85
        }
        if (Math.abs(p.omega) < 0.015) {
          p.omega *= 0.85
        }
      }

      if (p.pushActiveTimer > 0) {
        p.pushActiveTimer = Math.max(0, p.pushActiveTimer - h)
      }

      // Soft elastic light-table bezel walls
      const halfSpanX = Math.min(p.w, p.h) * (p.kind === 'marble' ? 0.5 : 0.28)
      const halfSpanY = Math.min(p.w, p.h) * (p.kind === 'marble' ? 0.5 : 0.28)
      const minX = margin + halfSpanX
      const maxX = Math.max(minX, world.width - margin - halfSpanX)
      const minY = margin + halfSpanY
      const maxY = Math.max(minY, world.height - margin - halfSpanY)
      const wallRest = p.kind === 'marble' ? 0.72 : 0.42

      if (p.x < minX) {
        p.x = minX
        if (p.vx < -45) playAcrylicClink(Math.abs(p.vx) * 0.65, p.mass, p.material)
        p.vx = Math.abs(p.vx) * wallRest
      } else if (p.x > maxX) {
        p.x = maxX
        if (p.vx > 45) playAcrylicClink(Math.abs(p.vx) * 0.65, p.mass, p.material)
        p.vx = -Math.abs(p.vx) * wallRest
      }

      if (p.y < minY) {
        p.y = minY
        if (p.vy < -45) playAcrylicClink(Math.abs(p.vy) * 0.65, p.mass, p.material)
        p.vy = Math.abs(p.vy) * wallRest
      } else if (p.y > maxY) {
        p.y = maxY
        if (p.vy > 45) playAcrylicClink(Math.abs(p.vy) * 0.65, p.mass, p.material)
        p.vy = -Math.abs(p.vy) * wallRest
      }

      // 3D Edge-Stand, Balance Sweet Spot, Gravity Topple, Euler's Disk Wobble & Seesaw Clatter
      const standGrab = edgeStandGrabs.get(p.id)
      const isHoisted = world.hoistHeld && world.hoistPieceId === p.id
      const isCircular = p.kind === 'disc' || p.kind === 'ring'

      if (standGrab) {
        p.wobblePrecess = 0
        p.balanced = false
        const pForce = (standGrab.targetPitch - p.pitch) * 260 - p.pitchVel * 24
        p.pitchVel += pForce * h
        p.pitch = Math.max(0, Math.min(Math.PI * 0.56, p.pitch + p.pitchVel * h))
        p.pitchAxis += (standGrab.targetAxis - p.pitchAxis) * Math.min(1, 16 * h)
        p.vx *= Math.exp(-10 * h)
        p.vy *= Math.exp(-10 * h)
      } else if (isHoisted) {
        p.wobblePrecess = 0
        p.balanced = false
        const targetPitch = Math.PI * 0.498
        const pForce = (targetPitch - p.pitch) * 190 - p.pitchVel * 20
        p.pitchVel += pForce * h
        p.pitch = Math.max(0, Math.min(Math.PI * 0.52, p.pitch + p.pitchVel * h))
      } else if (p.balanced) {
        // Delicately balanced dead-vertical on its edge with tiny organic micro-breath!
        p.pitch = Math.PI * 0.5 + Math.sin(world.time * 4.2 + p.seed) * 0.008
        p.pitchVel = 0
        if (Math.hypot(p.vx, p.vy) > 45 || Math.abs(p.omega) > 1.2) {
          p.balanced = false
          p.pitchVel = -1.4
        }
      } else if (isCircular && Math.abs(p.wobblePrecess) > 0.1 && p.pitch > 0.008) {
        const speedUp = Math.min(3.8, 0.55 / Math.sqrt(Math.max(0.015, p.pitch)))
        const precessRate = Math.min(48, Math.abs(p.wobblePrecess) * speedUp)
        p.pitchAxis += Math.sign(p.wobblePrecess) * precessRate * h

        p.pitch *= Math.exp(-1.55 * h)
        p.pitchVel = 0

        p.wobbleSoundPhase += precessRate * h
        if (p.wobbleSoundPhase >= Math.PI) {
          p.wobbleSoundPhase -= Math.PI
          const intensity = Math.min(1, p.pitch * 2.8)
          const pitchBoost = 1 + (0.45 - Math.min(0.45, p.pitch)) * 1.65
          playAcrylicWobbleTap(intensity, p.mass, pitchBoost)
        }

        if (p.pitch <= 0.014) {
          playAcrylicWobbleTap(0.06, p.mass, 1.85)
          p.pitch = 0
          p.pitchVel = 0
          p.wobblePrecess = 0
          p.wobbleSoundPhase = 0
        }
      } else if (p.pitch > 0.004 || Math.abs(p.pitchVel) > 0.04) {
        const gravScale = 19.5 / Math.sqrt(Math.max(0.42, p.mass))
        if (p.pitch > Math.PI * 0.505) {
          const acc = gravScale * (Math.abs(Math.cos(p.pitch)) + 0.08)
          p.pitchVel += acc * h
          p.pitch += p.pitchVel * h
          if (p.pitch >= Math.PI) {
            const impact = Math.abs(p.pitchVel)
            p.pitch = 0
            p.pitchAxis += Math.PI
            if (
              p.kind === 'folded-u' ||
              p.kind === 'folded-l' ||
              p.kind === 'folded-arch'
            ) {
              p.flip = p.flip === 1 ? -1 : 1
            }
            if (isCircular && impact > 2.0) {
              playAcrylicDrop(impact * 115, p.mass, 0)
              p.pitch = Math.min(0.42, impact * 0.046)
              p.pitchVel = 0
              p.wobblePrecess =
                (Math.random() > 0.5 ? 1 : -1) * (10 + Math.min(7, impact * 0.8))
              p.wobbleSoundPhase = 0
            } else if (impact > 1.2) {
              playAcrylicDrop(impact * 110, p.mass, 0)
              p.pitchVel = impact * 0.54
              p.bounceCount = 1
            } else {
              p.pitchVel = 0
            }
          }
        } else {
          const acc = -gravScale * (Math.cos(p.pitch) + 0.068)
          p.pitchVel += acc * h
          p.pitch += p.pitchVel * h

          if (p.pitch <= 0) {
            p.pitch = 0
            const impact = Math.abs(p.pitchVel)

            const kick = Math.min(140, impact * 11)
            p.vx += -Math.sin(p.pitchAxis) * kick * 0.45
            p.vy += Math.cos(p.pitchAxis) * kick * 0.45
            p.omega += (Math.random() - 0.5) * impact * 0.18

            if (isCircular && impact > 1.8) {
              playAcrylicDrop(impact * 115, p.mass, 0)
              p.pitch = Math.min(0.44, impact * 0.052)
              p.pitchVel = 0
              p.pitchAxis += Math.PI + (Math.random() - 0.5) * 0.45
              p.wobblePrecess =
                (Math.random() > 0.5 ? 1 : -1) * (9.5 + Math.min(8, impact * 0.85))
              p.wobbleSoundPhase = 0
              p.bounceCount = 0
            } else if (impact > 1.15) {
              if (p.bounceCount === 0) {
                playAcrylicDrop(impact * 110, p.mass, 0)
              } else {
                playAcrylicWobbleTap(
                  Math.min(1, impact * 0.14),
                  p.mass,
                  1 + p.bounceCount * 0.22,
                )
              }
              p.pitchAxis += Math.PI + (Math.random() - 0.5) * 0.2
              const bounceRest = p.plane === 'sheet' ? 0.2 : 0.56
              p.pitchVel = impact * bounceRest
              p.bounceCount += 1
            } else {
              if (p.bounceCount > 0) {
                playAcrylicWobbleTap(0.08, p.mass, 1.5)
              }
              p.pitch = 0
              p.pitchVel = 0
              p.bounceCount = 0
            }
          }
        }
      } else {
        p.pitch = 0
        p.pitchVel = 0
        p.wobblePrecess = 0
        p.bounceCount = 0
      }

      const grabTargetZ = grabbedHeightTargets.get(p.id) ?? 0
      const zForce = (grabTargetZ - p.z) * 240 - p.vz * 22
      p.vz += zForce * h
      p.z = Math.max(0, Math.min(40, p.z + p.vz * h))
      p.lift = Math.min(1.2, Math.max(p.z / 16, p.pitch * 0.8))

      const ax = (p.vx - prevVx) / h
      const ay = (p.vy - prevVy) / h
      const targetTiltX = Math.max(-1, Math.min(1, ax * 0.00018 + p.vx * 0.00025))
      const targetTiltY = Math.max(-1, Math.min(1, ay * 0.00018 + p.vy * 0.00025))
      p.tiltX += (targetTiltX - p.tiltX) * Math.min(1, 14 * h)
      p.tiltY += (targetTiltY - p.tiltY) * Math.min(1, 14 * h)
    }
  }

  // 5. Physical Felt Eraser wiping: moving any 'eraser' piece scrubs away ink underneath!
  if (world.strokes.length > 0) {
    for (const p of world.pieces) {
      if (p.kind !== 'eraser') continue
      const speed = Math.hypot(p.vx, p.vy)
      if (speed > 14 || grabbedIds.has(p.id)) {
        eraseInkAt(world, p.x, p.y, Math.max(p.w, p.h) * 0.42, speed)
      }
    }
  }

  // 6. Optional Color-Chord Ambience (gentle harmonic marimba chimes on new translucent overlaps!)
  if (world.colorChordsEnabled) {
    const nextOverlaps = new Set<string>()
    const n = world.pieces.length
    for (let i = 0; i < n; i++) {
      const a = world.pieces[i]
      if (a.kind === 'eraser' || a.kind === 'acetate' || a.kind === 'marble') continue
      for (let j = i + 1; j < n; j++) {
        const b = world.pieces[j]
        if (b.kind === 'eraser' || b.kind === 'acetate' || b.kind === 'marble') continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const rSum = (Math.min(a.w, a.h) + Math.min(b.w, b.h)) * 0.44
        if (dx * dx + dy * dy < rSum * rSum) {
          const pairKey = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`
          nextOverlaps.add(pairKey)
          if (!world.activeOverlaps.has(pairKey)) {
            let hash = 0
            for (let k = 0; k < pairKey.length; k++) {
              hash = (hash * 31 + pairKey.charCodeAt(k)) | 0
            }
            playColorOverlapChord(hash)
          }
        }
      }
    }
    world.activeOverlaps = nextOverlaps
  } else if (world.activeOverlaps.size > 0) {
    world.activeOverlaps.clear()
  }

  let energy = 0
  for (const p of world.pieces) {
    energy += Math.hypot(p.vx, p.vy) * 0.002 + Math.abs(p.omega) * 0.15
  }
  const targetActivity = Math.min(
    1,
    energy + (world.grabs.size + world.pushers.size) * 0.45,
  )
  world.activity += (targetActivity - world.activity) * Math.min(1, dt * 8)
}
