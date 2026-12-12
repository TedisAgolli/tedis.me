import type { InkStroke, TablePiece, TableWorld, Vec2 } from './lightTableEngine'

const CAMERA_HEIGHT = 1120

export interface RenderOptions {
  mirrorVideo?: HTMLVideoElement | null
  cameraActive?: boolean
  handCursorEnabled?: boolean
  activeMarkerColor?: string
  dpr?: number
}

interface Vec3 {
  x: number
  y: number
  z: number
}

// Reusable offscreen scratch canvas for live Frosted Glass & Reeded Glass optical refraction!
let opticalScratch: HTMLCanvasElement | null = null
let opticalScratchCtx: CanvasRenderingContext2D | null = null

function getOpticalScratch(w: number, h: number): {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
} | null {
  if (typeof document === 'undefined') return null
  if (!opticalScratch) {
    opticalScratch = document.createElement('canvas')
    opticalScratchCtx = opticalScratch.getContext('2d')
  }
  if (!opticalScratchCtx) return null
  const cw = Math.max(2, Math.ceil(w))
  const ch = Math.max(2, Math.ceil(h))
  if (opticalScratch.width < cw || opticalScratch.height < ch) {
    opticalScratch.width = Math.max(opticalScratch.width, cw)
    opticalScratch.height = Math.max(opticalScratch.height, ch)
  }
  return { canvas: opticalScratch, ctx: opticalScratchCtx }
}

function getRimExtent(p: TablePiece): number {
  if (
    p.kind === 'disc' ||
    p.kind === 'ring' ||
    p.kind === 'marble' ||
    p.kind === 'moire-rings'
  ) {
    return p.w * 0.5
  }
  const vx = -Math.sin(p.pitchAxis)
  const vy = Math.cos(p.pitchAxis)
  const ca = Math.cos(-p.angle)
  const sa = Math.sin(-p.angle)
  const vlx = vx * ca - vy * sa
  const vly = vx * sa + vy * ca
  return Math.abs(vlx) * p.w * 0.5 + Math.abs(vly) * p.h * 0.5
}

function projectPoint3D(
  local: Vec3,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
): Vec2 {
  const cos = Math.cos(p.angle)
  const sin = Math.sin(p.angle)
  const lx = local.x * liftScale
  const ly = local.y * liftScale
  let tx = lx * cos - ly * sin
  let ty = lx * sin + ly * cos
  let wz = local.z

  if (p.pitch > 0.0005) {
    const ux = Math.cos(p.pitchAxis)
    const uy = Math.sin(p.pitchAxis)
    const vx = -uy
    const vy = ux

    const s = tx * ux + ty * uy
    const d = tx * vx + ty * vy
    const rimR = getRimExtent(p) * liftScale
    const halfT = Math.max(4, p.extrudeHeight) * 0.5
    const lzCentered = local.z - halfT

    const cp = Math.cos(p.pitch)
    const sp = Math.sin(p.pitch)

    const dRot = d * cp - lzCentered * sp
    const zRot = rimR * sp + d * sp + lzCentered * cp + halfT * cp

    tx = s * ux + dRot * vx
    ty = s * uy + dRot * vy
    wz = Math.max(0, zRot)
  }

  const wx = p.x + tx
  const wy = p.y + ty
  const totalZ = wz + p.z

  const factor = totalZ / Math.max(320, CAMERA_HEIGHT - totalZ * 0.72)
  const localScale = 1 + (wz / Math.max(420, CAMERA_HEIGHT - wz)) * 0.48
  const relX = tx * localScale
  const relY = ty * localScale

  const px =
    p.x +
    relX +
    (wx - cx) * factor * 0.42 +
    p.tiltX * (local.z * 0.24)
  const py =
    p.y +
    relY +
    (wy - cy) * factor * 0.42 +
    p.tiltY * (local.z * 0.24)
  return { x: px, y: py }
}

function getProjectedQuad(
  p: TablePiece,
  z: number,
  cx: number,
  cy: number,
  liftScale: number,
): [Vec2, Vec2, Vec2, Vec2] {
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  return [
    projectPoint3D({ x: -hw, y: -hh, z }, p, cx, cy, liftScale),
    projectPoint3D({ x: hw, y: -hh, z }, p, cx, cy, liftScale),
    projectPoint3D({ x: hw, y: hh, z }, p, cx, cy, liftScale),
    projectPoint3D({ x: -hw, y: hh, z }, p, cx, cy, liftScale),
  ]
}

function drawQuad(
  ctx: CanvasRenderingContext2D,
  pts: Vec2[],
  fill: string,
  alpha: number,
  stroke?: string,
  strokeAlpha = 0.5,
  lineWidth = 1.1,
) {
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y)
  }
  ctx.closePath()
  ctx.globalAlpha = alpha
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.globalAlpha = strokeAlpha
    ctx.strokeStyle = stroke
    ctx.lineWidth = lineWidth
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

function traceOrganicBlob(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
) {
  const rx = w * 0.48
  const ry = h * 0.48
  const n = 16
  const pts: Vec2[] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const wave =
      0.78 +
      0.19 * Math.sin(a * 2 + seed * 0.3) +
      0.12 * Math.cos(a * 3 - seed * 0.7) +
      0.06 * Math.sin(a * 5 + 1.1)
    pts.push({
      x: Math.cos(a) * rx * wave,
      y: Math.sin(a) * ry * wave,
    })
  }
  ctx.beginPath()
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n]
    const curr = pts[i]
    const next = pts[(i + 1) % n]
    const mid1X = (prev.x + curr.x) * 0.5
    const mid1Y = (prev.y + curr.y) * 0.5
    const mid2X = (curr.x + next.x) * 0.5
    const mid2Y = (curr.y + next.y) * 0.5
    if (i === 0) ctx.moveTo(mid1X, mid1Y)
    ctx.quadraticCurveTo(curr.x, curr.y, mid2X, mid2Y)
  }
  ctx.closePath()
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1))
  const m = l - c / 2
  let r = 0
  let g = 0
  let b = 0
  if (hn < 60) [r, g, b] = [c, x, 0]
  else if (hn < 120) [r, g, b] = [x, c, 0]
  else if (hn < 180) [r, g, b] = [0, c, x]
  else if (hn < 240) [r, g, b] = [0, x, c]
  else if (hn < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  const toHex = (v: number) =>
    Math.round(Math.max(0, Math.min(255, (v + m) * 255)))
      .toString(16)
      .padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

function drawStrokePath(
  ctx: CanvasRenderingContext2D,
  stroke: InkStroke,
) {
  const pts = stroke.points
  if (pts.length === 0) return

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.strokeStyle = stroke.color
  ctx.fillStyle = stroke.color
  ctx.lineWidth = stroke.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = 0.86

  if (pts.length === 1) {
    ctx.beginPath()
    ctx.arc(pts[0].x, pts[0].y, stroke.width * 0.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    return
  }

  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) * 0.5
    const midY = (pts[i].y + pts[i + 1].y) * 0.5
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY)
  }
  const last = pts[pts.length - 1]
  ctx.lineTo(last.x, last.y)
  ctx.stroke()
  ctx.restore()
}

// ============================================================================
// Shadow & Piece Drawing
// ============================================================================

function drawLiftShadow(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
) {
  if (p.kind === 'acetate') return
  if (p.z < 1 && p.pitch < 0.012) return

  const sp = Math.sin(p.pitch)
  const cp = Math.cos(p.pitch)
  const rimR = getRimExtent(p)
  const vx = -Math.sin(p.pitchAxis)
  const vy = Math.cos(p.pitchAxis)

  const offsetX =
    (p.x - cx) * (0.00025 * p.z) +
    vx * rimR * sp * 0.24 +
    p.tiltX * Math.min(8, p.z * 0.2)
  const offsetY =
    (p.y - cy) * (0.00025 * p.z) +
    vy * rimR * sp * 0.24 +
    p.z * 0.18 +
    p.tiltY * Math.min(8, p.z * 0.2)

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.translate(p.x + offsetX, p.y + offsetY)

  if (p.pitch > 0.012) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.22, Math.abs(cp) * 0.85 + 0.15))
    ctx.rotate(-p.pitchAxis)
  }

  ctx.rotate(p.angle)

  const energy = Math.min(1, p.z / 20 + sp * 1.15)
  ctx.globalAlpha = 0.04 + energy * 0.07
  ctx.fillStyle =
    p.kind === 'frosted-glass' || p.kind === 'reeded-glass'
      ? '#9aa5b2'
      : p.color

  const blur = 4 + (p.z / 24) * 6 + sp * 16
  ctx.filter = `blur(${blur.toFixed(1)}px)`

  if (p.kind === 'disc' || p.kind === 'marble' || p.kind === 'moire-rings') {
    ctx.beginPath()
    ctx.arc(0, 0, p.w * 0.5, 0, Math.PI * 2)
    ctx.fill()
  } else if (p.kind === 'ring') {
    ctx.beginPath()
    ctx.arc(0, 0, p.w * 0.5, 0, Math.PI * 2)
    ctx.arc(0, 0, Math.max(4, p.w * 0.5 - p.wallThickness), 0, Math.PI * 2, true)
    ctx.fill()
  } else if (p.kind === 'triangle') {
    ctx.beginPath()
    ctx.moveTo(0, -p.h * 0.5)
    ctx.lineTo(p.w * 0.5, p.h * 0.5)
    ctx.lineTo(-p.w * 0.5, p.h * 0.5)
    ctx.closePath()
    ctx.fill()
  } else if (p.kind === 'diamond') {
    ctx.beginPath()
    ctx.moveTo(0, -p.h * 0.5)
    ctx.lineTo(p.w * 0.5, 0)
    ctx.lineTo(0, p.h * 0.5)
    ctx.lineTo(-p.w * 0.5, 0)
    ctx.closePath()
    ctx.fill()
  } else if (p.kind === 'mesh') {
    traceOrganicBlob(ctx, p.w, p.h, p.seed)
    ctx.fill()
  } else {
    drawRoundedRectPath(ctx, -p.w * 0.5, -p.h * 0.5, p.w, p.h, 4)
    ctx.fill()
  }

  ctx.restore()
}

function drawDisc(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const r = p.w * 0.5
  const thickness = Math.max(9, p.extrudeHeight)

  if (p.pitch < 0.008) {
    const rScaled = r * liftScale
    const topCenter = projectPoint3D(
      { x: 0, y: 0, z: thickness },
      p,
      cx,
      cy,
      liftScale,
    )
    const baseCenter = projectPoint3D({ x: 0, y: 0, z: 0 }, p, cx, cy, liftScale)

    ctx.save()
    ctx.globalCompositeOperation = 'multiply'

    const dx = topCenter.x - baseCenter.x
    const dy = topCenter.y - baseCenter.y
    if (Math.hypot(dx, dy) > 0.4) {
      ctx.beginPath()
      ctx.arc(baseCenter.x, baseCenter.y, rScaled, 0, Math.PI * 2)
      ctx.globalAlpha = p.opacity * 0.35
      ctx.fillStyle = p.edgeColor
      ctx.fill()
    }

    ctx.beginPath()
    ctx.arc(topCenter.x, topCenter.y, rScaled, 0, Math.PI * 2)
    ctx.globalAlpha = p.opacity
    ctx.fillStyle = p.color
    ctx.fill()

    ctx.beginPath()
    ctx.arc(topCenter.x, topCenter.y, rScaled - 0.7, 0, Math.PI * 2)
    ctx.globalAlpha = 0.48
    ctx.strokeStyle = p.edgeColor
    ctx.lineWidth = 1.4
    ctx.stroke()

    ctx.restore()
    return
  }

  const steps = 44
  const bottomPts: Vec2[] = []
  const topPts: Vec2[] = []
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const lx = Math.cos(a) * r
    const ly = Math.sin(a) * r
    bottomPts.push(projectPoint3D({ x: lx, y: ly, z: 0 }, p, cx, cy, liftScale))
    topPts.push(
      projectPoint3D({ x: lx, y: ly, z: thickness }, p, cx, cy, liftScale),
    )
  }

  const sp = Math.sin(p.pitch)
  const cp = Math.abs(Math.cos(p.pitch))

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  const rimAlpha = Math.min(0.92, 0.32 + sp * 0.62)
  for (let i = 0; i < steps; i++) {
    const next = (i + 1) % steps
    const b0 = bottomPts[i]
    const b1 = bottomPts[next]
    const t1 = topPts[next]
    const t0 = topPts[i]
    const area =
      (b1.x - b0.x) * (t0.y - b0.y) - (b1.y - b0.y) * (t0.x - b0.x)
    if (Math.abs(area) < 0.02) continue
    drawQuad(
      ctx,
      [b0, b1, t1, t0],
      sp > 0.65 ? p.edgeColor : p.color,
      rimAlpha * (area > 0 ? 0.85 : 0.45),
    )
  }

  if (cp > 0.03) {
    drawQuad(ctx, bottomPts, p.color, p.opacity * (0.35 + sp * 0.3))
    drawQuad(
      ctx,
      topPts,
      p.color,
      p.opacity * (0.78 + sp * 0.16),
      p.edgeColor,
      0.55 + sp * 0.25,
      1.35,
    )
  } else {
    ctx.beginPath()
    ctx.moveTo(bottomPts[0].x, bottomPts[0].y)
    for (let i = 1; i < steps; i++) ctx.lineTo(bottomPts[i].x, bottomPts[i].y)
    ctx.closePath()
    ctx.strokeStyle = p.edgeColor
    ctx.globalAlpha = 0.72
    ctx.lineWidth = 1.6
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(topPts[0].x, topPts[0].y)
    for (let i = 1; i < steps; i++) ctx.lineTo(topPts[i].x, topPts[i].y)
    ctx.closePath()
    ctx.stroke()
  }

  ctx.beginPath()
  ctx.moveTo(bottomPts[0].x, bottomPts[0].y)
  for (let i = 1; i < steps; i++) ctx.lineTo(bottomPts[i].x, bottomPts[i].y)
  ctx.closePath()
  ctx.globalAlpha = 0.35 + sp * 0.35
  ctx.strokeStyle = p.edgeColor
  ctx.lineWidth = 1.2
  ctx.stroke()

  ctx.restore()
}

function drawMarble(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const r = p.w * 0.5 * liftScale
  const center = projectPoint3D(
    { x: 0, y: 0, z: r * 0.7 },
    p,
    cx,
    cy,
    liftScale,
  )

  ctx.save()
  // Translucent jewel body in multiply
  ctx.globalCompositeOperation = 'multiply'
  const grad = ctx.createRadialGradient(
    center.x,
    center.y,
    r * 0.08,
    center.x,
    center.y,
    r,
  )
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.28, p.color)
  grad.addColorStop(0.84, p.color)
  grad.addColorStop(1, p.edgeColor)

  ctx.beginPath()
  ctx.arc(center.x, center.y, r, 0, Math.PI * 2)
  ctx.globalAlpha = 0.92
  ctx.fillStyle = grad
  ctx.fill()

  ctx.strokeStyle = p.edgeColor
  ctx.globalAlpha = 0.65
  ctx.lineWidth = 1.2
  ctx.stroke()

  // Tiny focused luminous caustic pinpoint inside glass marble (real optical lens effect!)
  ctx.globalCompositeOperation = 'source-over'
  ctx.beginPath()
  ctx.arc(center.x - r * 0.16, center.y - r * 0.16, r * 0.24, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)'
  ctx.fill()

  ctx.restore()
}

function drawRing(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const outerR = p.w * 0.5
  const innerR = Math.max(6, p.w * 0.5 - p.wallThickness)
  const thickness = Math.max(10, p.extrudeHeight)

  if (p.pitch < 0.008) {
    const outer = outerR * liftScale
    const inner = innerR * liftScale
    const top = projectPoint3D({ x: 0, y: 0, z: thickness }, p, cx, cy, liftScale)
    const base = projectPoint3D({ x: 0, y: 0, z: 0 }, p, cx, cy, liftScale)

    ctx.save()
    ctx.globalCompositeOperation = 'multiply'

    ctx.beginPath()
    ctx.arc(base.x, base.y, outer, 0, Math.PI * 2)
    ctx.arc(base.x, base.y, inner, 0, Math.PI * 2, true)
    ctx.globalAlpha = p.opacity * 0.38
    ctx.fillStyle = p.edgeColor
    ctx.fill('evenodd')

    ctx.beginPath()
    ctx.arc(top.x, top.y, outer, 0, Math.PI * 2)
    ctx.arc(top.x, top.y, inner, 0, Math.PI * 2, true)
    ctx.globalAlpha = p.opacity
    ctx.fillStyle = p.color
    ctx.fill('evenodd')

    ctx.globalAlpha = 0.52
    ctx.strokeStyle = p.edgeColor
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(top.x, top.y, outer - 0.6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(top.x, top.y, inner + 0.6, 0, Math.PI * 2)
    ctx.stroke()

    ctx.restore()
    return
  }

  const steps = 40
  const bOut: Vec2[] = []
  const tOut: Vec2[] = []
  const bIn: Vec2[] = []
  const tIn: Vec2[] = []
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    bOut.push(projectPoint3D({ x: ca * outerR, y: sa * outerR, z: 0 }, p, cx, cy, liftScale))
    tOut.push(projectPoint3D({ x: ca * outerR, y: sa * outerR, z: thickness }, p, cx, cy, liftScale))
    bIn.push(projectPoint3D({ x: ca * innerR, y: sa * innerR, z: 0 }, p, cx, cy, liftScale))
    tIn.push(projectPoint3D({ x: ca * innerR, y: sa * innerR, z: thickness }, p, cx, cy, liftScale))
  }

  const sp = Math.sin(p.pitch)
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  for (let i = 0; i < steps; i++) {
    const next = (i + 1) % steps
    drawQuad(ctx, [bOut[i], bOut[next], tOut[next], tOut[i]], p.edgeColor, 0.25 + sp * 0.48)
    drawQuad(ctx, [bIn[i], bIn[next], tIn[next], tIn[i]], p.edgeColor, 0.2 + sp * 0.35)
  }

  ctx.beginPath()
  ctx.moveTo(tOut[0].x, tOut[0].y)
  for (let i = 1; i < steps; i++) ctx.lineTo(tOut[i].x, tOut[i].y)
  ctx.closePath()
  ctx.moveTo(tIn[0].x, tIn[0].y)
  for (let i = steps - 1; i >= 0; i--) ctx.lineTo(tIn[i].x, tIn[i].y)
  ctx.closePath()
  ctx.globalAlpha = p.opacity
  ctx.fillStyle = p.color
  ctx.fill('evenodd')
  ctx.globalAlpha = 0.58
  ctx.strokeStyle = p.edgeColor
  ctx.lineWidth = 1.3
  ctx.stroke()

  ctx.restore()
}

function drawRect(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  const z = p.extrudeHeight

  const [b0, b1, b2, b3] = getProjectedQuad(p, 0, cx, cy, liftScale)
  const [t0, t1, t2, t3] = getProjectedQuad(p, z, cx, cy, liftScale)

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  const sp = Math.sin(p.pitch)
  if (z >= 4 || sp > 0.05) {
    const edgeAlpha = 0.34 + sp * 0.52
    drawQuad(ctx, [b0, b1, t1, t0], p.edgeColor, edgeAlpha)
    drawQuad(ctx, [b1, b2, t2, t1], p.edgeColor, edgeAlpha)
    drawQuad(ctx, [b2, b3, t3, t2], p.edgeColor, edgeAlpha)
    drawQuad(ctx, [b3, b0, t0, t3], p.edgeColor, edgeAlpha)
  }

  drawQuad(ctx, [t0, t1, t2, t3], p.color, p.opacity, p.edgeColor, 0.45, 1.25)

  if (p.plane === 'sheet') {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(t0.x, t0.y)
    ctx.lineTo(t1.x, t1.y)
    ctx.lineTo(t2.x, t2.y)
    ctx.lineTo(t3.x, t3.y)
    ctx.closePath()
    ctx.clip()

    ctx.translate(p.x, p.y)
    ctx.rotate(p.angle)
    ctx.strokeStyle = p.edgeColor
    ctx.globalAlpha = 0.08
    ctx.lineWidth = 1
    for (let x = -hw * liftScale; x <= hw * liftScale; x += 10) {
      ctx.beginPath()
      ctx.moveTo(x, -hh * liftScale)
      ctx.lineTo(x, hh * liftScale)
      ctx.stroke()
    }
    ctx.restore()
  }

  ctx.restore()
}

function drawMirror(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
  world: TableWorld,
  opts?: RenderOptions,
) {
  const hh = p.h * 0.5
  const z = Math.max(9, p.extrudeHeight)

  const [b0, b1, b2, b3] = getProjectedQuad(p, 0, cx, cy, liftScale)
  const [t0, t1, t2, t3] = getProjectedQuad(p, z, cx, cy, liftScale)

  const sp = Math.sin(p.pitch)
  const cp = Math.abs(Math.cos(p.pitch))

  ctx.save()

  if (z >= 4 || sp > 0.05) {
    ctx.globalCompositeOperation = 'source-over'
    const edgeAlpha = Math.min(0.95, 0.55 + sp * 0.4)
    drawQuad(ctx, [b0, b1, t1, t0], '#3b2f26', edgeAlpha)
    drawQuad(ctx, [b1, b2, t2, t1], '#3b2f26', edgeAlpha)
    drawQuad(ctx, [b2, b3, t3, t2], '#3b2f26', edgeAlpha)
    drawQuad(ctx, [b3, b0, t0, t3], '#3b2f26', edgeAlpha)
  }

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(t0.x, t0.y)
  ctx.lineTo(t1.x, t1.y)
  ctx.lineTo(t2.x, t2.y)
  ctx.lineTo(t3.x, t3.y)
  ctx.closePath()
  ctx.clip()

  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 0.96
  ctx.fillStyle = '#4c3e32'
  ctx.fill()

  const video = opts?.mirrorVideo
  const hasLiveFrame =
    Boolean(opts?.cameraActive) &&
    Boolean(video) &&
    video!.readyState >= 2 &&
    video!.videoWidth > 0 &&
    video!.videoHeight > 0

  if (hasLiveFrame && video && cp > 0.06) {
    const faceCx = (t0.x + t1.x + t2.x + t3.x) * 0.25
    const faceCy = (t0.y + t1.y + t2.y + t3.y) * 0.25

    const coverSpan = Math.hypot(p.w, p.h) * liftScale * 1.18
    const vidAspect = video.videoWidth / video.videoHeight
    let drawW = coverSpan
    let drawH = coverSpan / vidAspect
    if (drawH < coverSpan) {
      drawH = coverSpan
      drawW = coverSpan * vidAspect
    }

    const panX = -(p.x - cx) * 0.22 + Math.sin(p.pitchAxis) * sp * 38
    const panY = -(p.y - cy) * 0.22 - Math.cos(p.pitchAxis) * sp * 38

    ctx.save()
    ctx.translate(faceCx, faceCy)

    if (p.pitch > 0.01) {
      ctx.rotate(p.pitchAxis)
      ctx.scale(1, Math.max(0.08, cp))
      ctx.rotate(-p.pitchAxis)
    }

    ctx.scale(-1, 1)
    ctx.filter =
      'contrast(0.76) saturate(0.46) sepia(0.32) brightness(0.84) blur(0.6px)'
    ctx.globalAlpha = 0.68
    ctx.drawImage(
      video,
      -drawW * 0.5 - panX,
      -drawH * 0.5 + panY,
      drawW,
      drawH,
    )
    ctx.filter = 'none'
    ctx.restore()

    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#574638'
    ctx.globalAlpha = 0.22
    const minX = Math.min(t0.x, t1.x, t2.x, t3.x) - 4
    const minY = Math.min(t0.y, t1.y, t2.y, t3.y) - 4
    const maxX = Math.max(t0.x, t1.x, t2.x, t3.x) + 4
    const maxY = Math.max(t0.y, t1.y, t2.y, t3.y) + 4
    ctx.fillRect(minX, minY, maxX - minX, maxY - minY)
  } else if (!opts?.cameraActive && cp > 0.35) {
    const isHovered = world.hoveredId === p.id
    const faceCx = (t0.x + t1.x + t2.x + t3.x) * 0.25
    const faceCy = (t0.y + t1.y + t2.y + t3.y) * 0.25

    ctx.save()
    ctx.translate(faceCx, faceCy)
    ctx.rotate(p.angle)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#e7ddd0'
    ctx.globalAlpha = isHovered ? 0.42 : 0.2
    ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('TAP FOR MIRROR', 0, hh * 0.72)
    ctx.restore()
  }

  ctx.restore()

  ctx.beginPath()
  ctx.moveTo(t0.x, t0.y)
  ctx.lineTo(t1.x, t1.y)
  ctx.lineTo(t2.x, t2.y)
  ctx.lineTo(t3.x, t3.y)
  ctx.closePath()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 0.78
  ctx.strokeStyle = '#382c23'
  ctx.lineWidth = 1.25
  ctx.lineJoin = 'round'
  ctx.stroke()

  ctx.restore()
}

// ============================================================================
// NEW OPTICAL MATERIALS
// ============================================================================

/**
 * Polarizing Film Square (pale grey neutral film; crossed overlaps darken via Malus's law!).
 */
function drawPolarizer(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const z = Math.max(4, p.extrudeHeight)
  const [b0, b1, b2, b3] = getProjectedQuad(p, 0, cx, cy, liftScale)
  const [t0, t1, t2, t3] = getProjectedQuad(p, z, cx, cy, liftScale)
  const sp = Math.sin(p.pitch)

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  if (sp > 0.05) {
    drawQuad(ctx, [b0, b1, t1, t0], '#9ea7b2', 0.45 + sp * 0.35)
    drawQuad(ctx, [b1, b2, t2, t1], '#9ea7b2', 0.45 + sp * 0.35)
    drawQuad(ctx, [b2, b3, t3, t2], '#9ea7b2', 0.45 + sp * 0.35)
    drawQuad(ctx, [b3, b0, t0, t3], '#9ea7b2', 0.45 + sp * 0.35)
  }

  drawQuad(ctx, [t0, t1, t2, t3], '#dfe4ea', 0.65, '#8c95a1', 0.55, 1.2)

  // Subtle polarization axis alignment tick on one edge so users can see rotation angle!
  const tickA = projectPoint3D({ x: -12, y: -p.h * 0.5 + 8, z }, p, cx, cy, liftScale)
  const tickB = projectPoint3D({ x: 12, y: -p.h * 0.5 + 8, z }, p, cx, cy, liftScale)
  ctx.beginPath()
  ctx.moveTo(tickA.x, tickA.y)
  ctx.lineTo(tickB.x, tickB.y)
  ctx.strokeStyle = '#6c7582'
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.restore()
}

/**
 * Malus's Law Crossed Polarizer Extinction Pass:
 * Where any two polarizing films overlap, darken smoothly by sin²(angleA - angleB)!
 */
function drawCrossedPolarizerIntersections(
  ctx: CanvasRenderingContext2D,
  pieces: TablePiece[],
  cx: number,
  cy: number,
) {
  const polarizers = pieces.filter((p) => p.kind === 'polarizer' && Math.abs(Math.cos(p.pitch)) > 0.15)
  if (polarizers.length < 2) return

  for (let i = 0; i < polarizers.length; i++) {
    const a = polarizers[i]
    const scaleA = CAMERA_HEIGHT / Math.max(460, CAMERA_HEIGHT - Math.max(0, a.z))
    const qA = getProjectedQuad(a, Math.max(4, a.extrudeHeight), cx, cy, scaleA)

    for (let j = i + 1; j < polarizers.length; j++) {
      const b = polarizers[j]
      const cross = Math.pow(Math.sin(a.angle - b.angle), 2)
      if (cross < 0.02) continue

      const scaleB = CAMERA_HEIGHT / Math.max(460, CAMERA_HEIGHT - Math.max(0, b.z))
      const qB = getProjectedQuad(b, Math.max(4, b.extrudeHeight), cx, cy, scaleB)

      // Smooth physical extinction from clear grey (0°) -> ink black (90°)
      const channel = Math.round(255 * (1 - 0.93 * cross))
      const extinctionColor = `rgb(${channel}, ${Math.round(channel * 0.99)}, ${Math.round(channel * 1.02)})`

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(qA[0].x, qA[0].y)
      ctx.lineTo(qA[1].x, qA[1].y)
      ctx.lineTo(qA[2].x, qA[2].y)
      ctx.lineTo(qA[3].x, qA[3].y)
      ctx.closePath()
      ctx.clip()

      ctx.beginPath()
      ctx.moveTo(qB[0].x, qB[0].y)
      ctx.lineTo(qB[1].x, qB[1].y)
      ctx.lineTo(qB[2].x, qB[2].y)
      ctx.lineTo(qB[3].x, qB[3].y)
      ctx.closePath()
      ctx.clip()

      ctx.globalCompositeOperation = 'multiply'
      ctx.globalAlpha = 1
      ctx.fillStyle = extinctionColor
      const minX = Math.min(qA[0].x, qA[1].x, qA[2].x, qA[3].x) - 4
      const minY = Math.min(qA[0].y, qA[1].y, qA[2].y, qA[3].y) - 4
      const maxX = Math.max(qA[0].x, qA[1].x, qA[2].x, qA[3].x) + 4
      const maxY = Math.max(qA[0].y, qA[1].y, qA[2].y, qA[3].y) + 4
      ctx.fillRect(minX, minY, maxX - minX, maxY - minY)

      ctx.restore()
    }
  }
}

/**
 * Live Optical Frosted Milk-Glass Diffuser:
 * Captures whatever is already rendered beneath it and softly blurs it in real time!
 */
function drawFrostedGlass(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
  dpr: number,
) {
  const z = Math.max(9, p.extrudeHeight)
  const [b0, b1, b2, b3] = getProjectedQuad(p, 0, cx, cy, liftScale)
  const [t0, t1, t2, t3] = getProjectedQuad(p, z, cx, cy, liftScale)
  const sp = Math.sin(p.pitch)

  const minX = Math.max(0, Math.floor(Math.min(t0.x, t1.x, t2.x, t3.x) - 18))
  const minY = Math.max(0, Math.floor(Math.min(t0.y, t1.y, t2.y, t3.y) - 18))
  const maxX = Math.min(
    ctx.canvas.width / dpr,
    Math.ceil(Math.max(t0.x, t1.x, t2.x, t3.x) + 18),
  )
  const maxY = Math.min(
    ctx.canvas.height / dpr,
    Math.ceil(Math.max(t0.y, t1.y, t2.y, t3.y) + 18),
  )
  const bw = maxX - minX
  const bh = maxY - minY

  ctx.save()

  // Subtle frosted bevel edges
  if (z >= 4 || sp > 0.05) {
    ctx.globalCompositeOperation = 'multiply'
    const edgeA = 0.22 + sp * 0.42
    drawQuad(ctx, [b0, b1, t1, t0], '#c7d0da', edgeA)
    drawQuad(ctx, [b1, b2, t2, t1], '#c7d0da', edgeA)
    drawQuad(ctx, [b2, b3, t3, t2], '#c7d0da', edgeA)
    drawQuad(ctx, [b3, b0, t0, t3], '#c7d0da', edgeA)
  }

  // Real frosted blur of everything underneath!
  if (bw > 4 && bh > 4) {
    const scratch = getOpticalScratch(bw, bh)
    if (scratch) {
      scratch.ctx.save()
      scratch.ctx.setTransform(1, 0, 0, 1, 0, 0)
      scratch.ctx.clearRect(0, 0, bw, bh)
      scratch.ctx.filter = 'blur(8.5px)'
      scratch.ctx.drawImage(
        ctx.canvas,
        minX * dpr,
        minY * dpr,
        bw * dpr,
        bh * dpr,
        0,
        0,
        bw,
        bh,
      )
      scratch.ctx.filter = 'none'
      scratch.ctx.restore()

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(t0.x, t0.y)
      ctx.lineTo(t1.x, t1.y)
      ctx.lineTo(t2.x, t2.y)
      ctx.lineTo(t3.x, t3.y)
      ctx.closePath()
      ctx.clip()

      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 0.94
      ctx.drawImage(scratch.canvas, 0, 0, bw, bh, minX, minY, bw, bh)

      // Soft milky opal diffusion wash
      ctx.fillStyle = 'rgba(252, 253, 255, 0.28)'
      ctx.fillRect(minX, minY, bw, bh)
      ctx.restore()
    }
  }

  // Crisp ground-glass perimeter edge
  ctx.beginPath()
  ctx.moveTo(t0.x, t0.y)
  ctx.lineTo(t1.x, t1.y)
  ctx.lineTo(t2.x, t2.y)
  ctx.lineTo(t3.x, t3.y)
  ctx.closePath()
  ctx.globalCompositeOperation = 'multiply'
  ctx.strokeStyle = '#aeb7c2'
  ctx.globalAlpha = 0.58
  ctx.lineWidth = 1.4
  ctx.stroke()

  ctx.restore()
}

/**
 * Live Optical Reeded / Fluted Glass:
 * Refracts & streaks shapes, mesh, ink, or mirror reflection beneath it across parallel glass ridges!
 */
function drawReededGlass(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
  dpr: number,
) {
  const z = Math.max(10, p.extrudeHeight)
  const [b0, b1, b2, b3] = getProjectedQuad(p, 0, cx, cy, liftScale)
  const [t0, t1, t2, t3] = getProjectedQuad(p, z, cx, cy, liftScale)
  const sp = Math.sin(p.pitch)

  const minX = Math.max(0, Math.floor(Math.min(t0.x, t1.x, t2.x, t3.x) - 24))
  const minY = Math.max(0, Math.floor(Math.min(t0.y, t1.y, t2.y, t3.y) - 24))
  const maxX = Math.min(
    ctx.canvas.width / dpr,
    Math.ceil(Math.max(t0.x, t1.x, t2.x, t3.x) + 24),
  )
  const maxY = Math.min(
    ctx.canvas.height / dpr,
    Math.ceil(Math.max(t0.y, t1.y, t2.y, t3.y) + 24),
  )
  const bw = maxX - minX
  const bh = maxY - minY

  ctx.save()

  if (z >= 4 || sp > 0.05) {
    ctx.globalCompositeOperation = 'multiply'
    const edgeA = 0.28 + sp * 0.42
    drawQuad(ctx, [b0, b1, t1, t0], '#9eb4c4', edgeA)
    drawQuad(ctx, [b1, b2, t2, t1], '#9eb4c4', edgeA)
    drawQuad(ctx, [b2, b3, t3, t2], '#9eb4c4', edgeA)
    drawQuad(ctx, [b3, b0, t0, t3], '#9eb4c4', edgeA)
  }

  if (bw > 6 && bh > 6) {
    const scratch = getOpticalScratch(bw, bh)
    if (scratch) {
      // Snapshot the un-refracted region behind the glass
      scratch.ctx.save()
      scratch.ctx.setTransform(1, 0, 0, 1, 0, 0)
      scratch.ctx.clearRect(0, 0, bw, bh)
      scratch.ctx.filter = 'blur(1.2px)'
      scratch.ctx.drawImage(
        ctx.canvas,
        minX * dpr,
        minY * dpr,
        bw * dpr,
        bh * dpr,
        0,
        0,
        bw,
        bh,
      )
      scratch.ctx.filter = 'none'
      scratch.ctx.restore()

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(t0.x, t0.y)
      ctx.lineTo(t1.x, t1.y)
      ctx.lineTo(t2.x, t2.y)
      ctx.lineTo(t3.x, t3.y)
      ctx.closePath()
      ctx.clip()

      // Render parallel refracting cylindrical glass flutes aligned with piece.angle!
      const flutes = 14
      const faceCx = (t0.x + t1.x + t2.x + t3.x) * 0.25
      const faceCy = (t0.y + t1.y + t2.y + t3.y) * 0.25
      const localW = p.w * liftScale
      const localH = p.h * liftScale
      const fluteW = localW / flutes
      const cosA = Math.cos(p.angle)
      const sinA = Math.sin(p.angle)

      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 0.96

      for (let i = 0; i < flutes; i++) {
        const lx = -localW * 0.5 + i * fluteW
        const midX = lx + fluteW * 0.5
        // Cylindrical glass flute shifts & compresses what's behind it perpendicular to the flute!
        const shiftPx = ((i % 2 === 0 ? 1 : -1) * 4.5) + Math.sin(i * 0.9) * 3.5

        ctx.save()
        ctx.translate(faceCx, faceCy)
        ctx.rotate(p.angle)
        ctx.beginPath()
        ctx.rect(lx, -localH * 0.6, fluteW + 0.5, localH * 1.2)
        ctx.clip()

        // Unrotate back into canvas space with cylindrical lens offset
        ctx.rotate(-p.angle)
        ctx.translate(-faceCx + cosA * shiftPx, -faceCy + sinA * shiftPx)
        ctx.drawImage(scratch.canvas, 0, 0, bw, bh, minX, minY, bw, bh)
        ctx.restore()

        // Delicate optical glass flute ridge shading
        ctx.save()
        ctx.translate(faceCx, faceCy)
        ctx.rotate(p.angle)
        const fluteGrad = ctx.createLinearGradient(lx, 0, lx + fluteW, 0)
        fluteGrad.addColorStop(0, 'rgba(130, 154, 174, 0.2)')
        fluteGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.22)')
        fluteGrad.addColorStop(0.65, 'rgba(215, 232, 242, 0.08)')
        fluteGrad.addColorStop(1, 'rgba(120, 145, 165, 0.22)')
        ctx.fillStyle = fluteGrad
        ctx.fillRect(lx, -localH * 0.55, fluteW, localH * 1.1)

        // Subtle crisp valley ridge line
        ctx.strokeStyle = 'rgba(110, 134, 152, 0.24)'
        ctx.lineWidth = 0.85
        ctx.beginPath()
        ctx.moveTo(midX - fluteW * 0.5, -localH * 0.55)
        ctx.lineTo(midX - fluteW * 0.5, localH * 0.55)
        ctx.stroke()
        ctx.restore()
      }

      ctx.restore()
    }
  }

  // Crisp optical glass outer edge
  ctx.beginPath()
  ctx.moveTo(t0.x, t0.y)
  ctx.lineTo(t1.x, t1.y)
  ctx.lineTo(t2.x, t2.y)
  ctx.lineTo(t3.x, t3.y)
  ctx.closePath()
  ctx.globalCompositeOperation = 'multiply'
  ctx.strokeStyle = '#8aa2b5'
  ctx.globalAlpha = 0.65
  ctx.lineWidth = 1.4
  ctx.stroke()

  ctx.restore()
}

/**
 * Moiré Line Grating & Concentric Ring Grating Transparencies.
 */
function drawMoireLines(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const [t0, t1, t2, t3] = getProjectedQuad(p, p.extrudeHeight, cx, cy, liftScale)
  const faceCx = (t0.x + t1.x + t2.x + t3.x) * 0.25
  const faceCy = (t0.y + t1.y + t2.y + t3.y) * 0.25

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(t0.x, t0.y)
  ctx.lineTo(t1.x, t1.y)
  ctx.lineTo(t2.x, t2.y)
  ctx.lineTo(t3.x, t3.y)
  ctx.closePath()
  ctx.clip()

  ctx.translate(faceCx, faceCy)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.08, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.rotate(p.angle)
  ctx.scale(liftScale, liftScale)

  const hw = p.w * 0.5
  const hh = p.h * 0.5
  ctx.strokeStyle = p.color
  ctx.lineWidth = 1.75
  ctx.globalAlpha = 0.8
  ctx.beginPath()
  for (let x = -hw; x <= hw; x += 5.4) {
    ctx.moveTo(x, -hh)
    ctx.lineTo(x, hh)
  }
  ctx.stroke()
  ctx.restore()

  // Crisp clear-film perimeter
  ctx.beginPath()
  ctx.moveTo(t0.x, t0.y)
  ctx.lineTo(t1.x, t1.y)
  ctx.lineTo(t2.x, t2.y)
  ctx.lineTo(t3.x, t3.y)
  ctx.closePath()
  ctx.strokeStyle = '#7e8794'
  ctx.globalAlpha = 0.45
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.restore()
}

function drawMoireRings(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const center = projectPoint3D(
    { x: 0, y: 0, z: p.extrudeHeight },
    p,
    cx,
    cy,
    liftScale,
  )
  const rMax = p.w * 0.5

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.translate(center.x, center.y)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.08, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.scale(liftScale, liftScale)

  ctx.strokeStyle = p.color
  ctx.lineWidth = 1.65
  ctx.globalAlpha = 0.78
  for (let r = 5; r <= rMax; r += 5.5) {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.strokeStyle = '#7e8794'
  ctx.globalAlpha = 0.45
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(0, 0, rMax, 0, Math.PI * 2)
  ctx.stroke()

  ctx.restore()
}

/**
 * Dichroic / Iridescent Acrylic Prism:
 * Hue shifts smoothly across the table and blooms dramatically into magenta-violet when stood on edge!
 */
function drawDichroic(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
  world: TableWorld,
) {
  const nx = p.x / Math.max(1, world.width)
  const ny = p.y / Math.max(1, world.height)
  const sp = Math.sin(p.pitch)

  // Flat: luminous cyan/gold/emerald shift; stood upright: electric magenta/violet!
  const hueA = (176 + nx * 85 - ny * 45 + sp * 118) % 360
  const hueB = (hueA + 68 + sp * 35) % 360
  const edgeHex = hslToHex((hueA + 125) % 360, 0.9, 0.45)

  const hw = p.w * 0.5
  const hh = p.h * 0.5
  const z = Math.max(12, p.extrudeHeight)
  const localPts: Vec2[] = [
    { x: 0, y: -hh },
    { x: hw * 0.88, y: -hh * 0.25 },
    { x: hw * 0.62, y: hh },
    { x: -hw * 0.62, y: hh },
    { x: -hw * 0.88, y: -hh * 0.25 },
  ]
  const basePts = localPts.map((v) =>
    projectPoint3D({ x: v.x, y: v.y, z: 0 }, p, cx, cy, liftScale),
  )
  const topPts = localPts.map((v) =>
    projectPoint3D({ x: v.x, y: v.y, z }, p, cx, cy, liftScale),
  )

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  // Dichroic side edges shift to complementary hue!
  for (let i = 0; i < localPts.length; i++) {
    const next = (i + 1) % localPts.length
    const sideColor = hslToHex(hueB + i * 18, 0.92, 0.54)
    drawQuad(
      ctx,
      [basePts[i], basePts[next], topPts[next], topPts[i]],
      sideColor,
      0.52 + sp * 0.35,
      edgeHex,
      0.6,
      1.2,
    )
  }

  // Iridescent gradient top face
  const grad = ctx.createLinearGradient(
    topPts[4].x,
    topPts[0].y,
    topPts[2].x,
    topPts[2].y,
  )
  grad.addColorStop(0, hslToHex(hueA, 0.95, 0.58))
  grad.addColorStop(0.52, hslToHex((hueA + 42) % 360, 0.96, 0.62))
  grad.addColorStop(1, hslToHex(hueB, 0.94, 0.56))

  ctx.beginPath()
  ctx.moveTo(topPts[0].x, topPts[0].y)
  for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].x, topPts[i].y)
  ctx.closePath()
  ctx.globalAlpha = 0.86
  ctx.fillStyle = grad
  ctx.fill()

  ctx.strokeStyle = edgeHex
  ctx.globalAlpha = 0.65
  ctx.lineWidth = 1.4
  ctx.stroke()

  ctx.restore()
}

/**
 * 4-Tier Stepped Acrylic Wedge: overlapping ascending steps naturally compound into an optical gradient!
 */
function drawSteppedWedge(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  const steps = 4
  const stepZ = p.extrudeHeight / steps

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  // Each tier extends from xStart to +hw, so tier 4 passes through 4 layers of acrylic!
  for (let i = 0; i < steps; i++) {
    const x0 = -hw + (i / steps) * p.w
    const x1 = hw
    const z0 = i * stepZ
    const z1 = (i + 1) * stepZ

    const b0 = projectPoint3D({ x: x0, y: -hh, z: z0 }, p, cx, cy, liftScale)
    const b1 = projectPoint3D({ x: x1, y: -hh, z: z0 }, p, cx, cy, liftScale)
    const b2 = projectPoint3D({ x: x1, y: hh, z: z0 }, p, cx, cy, liftScale)
    const b3 = projectPoint3D({ x: x0, y: hh, z: z0 }, p, cx, cy, liftScale)

    const t0 = projectPoint3D({ x: x0, y: -hh, z: z1 }, p, cx, cy, liftScale)
    const t1 = projectPoint3D({ x: x1, y: -hh, z: z1 }, p, cx, cy, liftScale)
    const t2 = projectPoint3D({ x: x1, y: hh, z: z1 }, p, cx, cy, liftScale)
    const t3 = projectPoint3D({ x: x0, y: hh, z: z1 }, p, cx, cy, liftScale)

    // Vertical step riser
    drawQuad(ctx, [b0, b3, t3, t0], p.edgeColor, 0.38)
    // Translucent tier slab (multiplies on top of lower tiers -> real Beer-Lambert staircase!)
    drawQuad(ctx, [t0, t1, t2, t3], p.color, 0.42, p.edgeColor, 0.48, 1.1)
    // Back/front outer edges
    if (Math.sin(p.pitch) > 0.05) {
      drawQuad(ctx, [b0, b1, t1, t0], p.edgeColor, 0.35)
      drawQuad(ctx, [b2, b3, t3, t2], p.edgeColor, 0.35)
    }
  }

  ctx.restore()
}

// ============================================================================
// DRAWING ACETATE SHEET & PHYSICAL FELT ERASER
// ============================================================================

function drawAcetateSheet(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
  world: TableWorld,
) {
  const [t0, t1, t2, t3] = getProjectedQuad(p, p.extrudeHeight, cx, cy, liftScale)
  const faceCx = (t0.x + t1.x + t2.x + t3.x) * 0.25
  const faceCy = (t0.y + t1.y + t2.y + t3.y) * 0.25

  ctx.save()
  // Almost completely crystal-clear transparency film with subtle optical edge + corner marks
  ctx.globalCompositeOperation = 'multiply'
  drawQuad(ctx, [t0, t1, t2, t3], '#f4f8fb', 0.32, '#99adc0', 0.42, 1.15)

  // Corner registration ticks so it reads as real overhead-projector acetate film
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  const corners = [
    [-hw + 10, -hh + 10, 1, 1],
    [hw - 10, -hh + 10, -1, 1],
    [hw - 10, hh - 10, -1, -1],
    [-hw + 10, hh - 10, 1, -1],
  ] as const

  ctx.strokeStyle = '#7e95aa'
  ctx.globalAlpha = 0.48
  ctx.lineWidth = 1.1
  for (const [x, y, dx, dy] of corners) {
    const c = projectPoint3D({ x, y, z: p.extrudeHeight }, p, cx, cy, liftScale)
    const a = projectPoint3D({ x: x + dx * 8, y, z: p.extrudeHeight }, p, cx, cy, liftScale)
    const b = projectPoint3D({ x, y: y + dy * 8, z: p.extrudeHeight }, p, cx, cy, liftScale)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(c.x, c.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  }

  // Render all translucent marker ink strokes drawn onto this acetate sheet!
  const sheetStrokes = world.strokes.filter((s) => s.pieceId === p.id)
  if (sheetStrokes.length > 0) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(t0.x, t0.y)
    ctx.lineTo(t1.x, t1.y)
    ctx.lineTo(t2.x, t2.y)
    ctx.lineTo(t3.x, t3.y)
    ctx.closePath()
    ctx.clip()

    ctx.translate(faceCx, faceCy)
    if (p.pitch > 0.008) {
      ctx.rotate(p.pitchAxis)
      ctx.scale(1, Math.max(0.08, Math.abs(Math.cos(p.pitch))))
      ctx.rotate(-p.pitchAxis)
    }
    ctx.rotate(p.angle)
    ctx.scale(liftScale, liftScale)

    for (const stroke of sheetStrokes) {
      drawStrokePath(ctx, stroke)
    }
    ctx.restore()
  }

  ctx.restore()
}

function drawFeltEraser(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const z = Math.max(18, p.extrudeHeight)
  const [b0, b1, b2, b3] = getProjectedQuad(p, 0, cx, cy, liftScale)
  const [m0, m1, m2, m3] = getProjectedQuad(p, z * 0.35, cx, cy, liftScale)
  const [t0, t1, t2, t3] = getProjectedQuad(p, z, cx, cy, liftScale)

  ctx.save()
  ctx.globalCompositeOperation = 'source-over'

  // Dark charcoal felt scrubbing pad underside
  drawQuad(ctx, [b0, b1, m1, m0], '#47433e', 0.94)
  drawQuad(ctx, [b1, b2, m2, m1], '#3f3b36', 0.94)
  drawQuad(ctx, [b2, b3, m3, m2], '#383430', 0.94)
  drawQuad(ctx, [b3, b0, m0, m3], '#423e39', 0.94)

  // Soft warm-ivory cork/foam block upper body
  drawQuad(ctx, [m0, m1, t1, t0], '#d9d2c5', 0.96, '#a69e92', 0.5, 1)
  drawQuad(ctx, [m1, m2, t2, t1], '#cfc7b9', 0.96, '#a69e92', 0.5, 1)
  drawQuad(ctx, [m2, m3, t3, t2], '#c9c1b2', 0.96, '#a69e92', 0.5, 1)
  drawQuad(ctx, [m3, m0, t0, t3], '#d5cebf', 0.96, '#a69e92', 0.5, 1)

  // Clean matte top face
  drawQuad(ctx, [t0, t1, t2, t3], '#ebe5da', 0.98, '#ada598', 0.65, 1.2)

  // Subtle debossed label
  const cp = Math.abs(Math.cos(p.pitch))
  if (cp > 0.35) {
    const faceCx = (t0.x + t1.x + t2.x + t3.x) * 0.25
    const faceCy = (t0.y + t1.y + t2.y + t3.y) * 0.25
    ctx.save()
    ctx.translate(faceCx, faceCy)
    ctx.rotate(p.angle)
    ctx.fillStyle = '#8b8378'
    ctx.globalAlpha = 0.6
    ctx.font = '600 9px "IBM Plex Mono", ui-monospace, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('ERASER', 0, 0)
    ctx.restore()
  }

  ctx.restore()
}

// ============================================================================
// CREATIVE SHAPES & FOUND OBJECTS
// ============================================================================

/**
 * Pressed Botanical Leaf (translucent ginkgo/botanical silhouette with glowing veins).
 */
function drawPressedLeaf(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const center = projectPoint3D({ x: 0, y: 0, z: p.extrudeHeight }, p, cx, cy, liftScale)
  const rx = p.w * 0.48
  const ry = p.h * 0.48

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.translate(center.x, center.y)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.08, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.rotate(p.angle)
  ctx.scale(liftScale, liftScale)

  // Translucent pointed botanical leaf silhouette
  ctx.beginPath()
  ctx.moveTo(0, ry * 0.92) // stem base
  ctx.lineTo(0, ry * 0.56)
  ctx.bezierCurveTo(-rx * 0.95, ry * 0.35, -rx * 0.92, -ry * 0.45, 0, -ry * 0.95)
  ctx.bezierCurveTo(rx * 0.92, -ry * 0.45, rx * 0.95, ry * 0.35, 0, ry * 0.56)
  ctx.closePath()

  const grad = ctx.createLinearGradient(0, -ry, 0, ry)
  grad.addColorStop(0, '#a3cc72')
  grad.addColorStop(0.55, p.color)
  grad.addColorStop(1, '#5d8f44')
  ctx.globalAlpha = p.opacity
  ctx.fillStyle = grad
  ctx.fill()

  ctx.strokeStyle = p.edgeColor
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 1.2
  ctx.stroke()

  // Delicate backlit stem & branching leaf veins
  ctx.strokeStyle = p.edgeColor
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 1.8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, ry * 0.96)
  ctx.lineTo(0, -ry * 0.85)
  ctx.stroke()

  ctx.lineWidth = 1.0
  ctx.globalAlpha = 0.42
  for (let i = -3; i <= 2; i++) {
    const y0 = i * ry * 0.22
    const span = (1 - Math.abs(y0) / ry) * rx * 0.72
    ctx.beginPath()
    ctx.moveTo(0, y0)
    ctx.quadraticCurveTo(-span * 0.5, y0 - ry * 0.08, -span, y0 - ry * 0.18)
    ctx.moveTo(0, y0)
    ctx.quadraticCurveTo(span * 0.5, y0 - ry * 0.08, span, y0 - ry * 0.18)
    ctx.stroke()
  }

  ctx.restore()
}

function drawBrassKey(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const center = projectPoint3D({ x: 0, y: 0, z: p.extrudeHeight }, p, cx, cy, liftScale)
  const hw = p.w * 0.5
  const hh = p.h * 0.5

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.translate(center.x, center.y)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.1, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.rotate(p.angle)
  ctx.scale(liftScale, liftScale)

  ctx.fillStyle = p.color
  ctx.globalAlpha = p.opacity

  // Crisp opaque backlit key silhouette (bow with hole + shaft + notched teeth!)
  ctx.beginPath()
  // Key bow (oval head on left)
  const bowX = -hw * 0.58
  const bowR = hh * 0.88
  ctx.arc(bowX, 0, bowR, 0, Math.PI * 2)
  // Keyhole cutout
  ctx.moveTo(bowX - bowR * 0.2 + bowR * 0.34, 0)
  ctx.arc(bowX - bowR * 0.2, 0, bowR * 0.34, 0, Math.PI * 2, true)
  ctx.fill('evenodd')

  // Key shaft & classic notched teeth
  const shaftY = -hh * 0.18
  const shaftH = hh * 0.36
  ctx.beginPath()
  ctx.moveTo(bowX + bowR * 0.78, shaftY)
  ctx.lineTo(hw * 0.92, shaftY)
  ctx.lineTo(hw * 0.98, 0)
  ctx.lineTo(hw * 0.9, shaftY + shaftH)
  // Teeth
  ctx.lineTo(hw * 0.78, shaftY + shaftH + hh * 0.44)
  ctx.lineTo(hw * 0.64, shaftY + shaftH + hh * 0.44)
  ctx.lineTo(hw * 0.58, shaftY + shaftH + hh * 0.16)
  ctx.lineTo(hw * 0.46, shaftY + shaftH + hh * 0.48)
  ctx.lineTo(hw * 0.34, shaftY + shaftH + hh * 0.48)
  ctx.lineTo(hw * 0.28, shaftY + shaftH)
  ctx.lineTo(bowX + bowR * 0.78, shaftY + shaftH)
  ctx.closePath()
  ctx.fill()

  ctx.restore()
}

function drawPaperclip(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const center = projectPoint3D({ x: 0, y: 0, z: p.extrudeHeight }, p, cx, cy, liftScale)
  const hw = p.w * 0.46
  const hh = p.h * 0.42

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.translate(center.x, center.y)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.1, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.rotate(p.angle)
  ctx.scale(liftScale, liftScale)

  ctx.strokeStyle = p.color
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = 0.92

  // Classic nested bent-wire paperclip path
  ctx.beginPath()
  ctx.moveTo(-hw * 0.42, -hh * 0.46)
  ctx.lineTo(hw * 0.56, -hh * 0.46)
  ctx.arc(hw * 0.56, 0, hh * 0.46, -Math.PI * 0.5, Math.PI * 0.5)
  ctx.lineTo(-hw * 0.62, hh * 0.46)
  ctx.arc(-hw * 0.62, -hh * 0.14, hh * 0.6, Math.PI * 0.5, Math.PI * 1.5)
  ctx.lineTo(hw * 0.72, -hh * 0.74)
  ctx.arc(hw * 0.72, 0, hh * 0.74, -Math.PI * 0.5, Math.PI * 0.5)
  ctx.lineTo(-hw * 0.32, hh * 0.74)
  ctx.stroke()

  ctx.restore()
}

function drawComb(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  const spineH = p.h * 0.34
  const teeth = 7
  const toothSpan = p.w / teeth
  const toothW = toothSpan * 0.46

  const drawLayer = (z: number, alpha: number, stroke: boolean) => {
    const pt = (x: number, y: number) => projectPoint3D({ x, y, z }, p, cx, cy, liftScale)
    ctx.beginPath()
    const topL = pt(-hw, -hh)
    const topR = pt(hw, -hh)
    ctx.moveTo(topL.x, topL.y)
    ctx.lineTo(topR.x, topR.y)
    // Walk right-to-left along teeth
    for (let i = teeth - 1; i >= 0; i--) {
      const rx = -hw + (i + 1) * toothSpan - (toothSpan - toothW) * 0.5
      const lx = rx - toothW
      const t1 = pt(rx, -hh + spineH)
      const t2 = pt(rx, hh)
      const t3 = pt(lx, hh)
      const t4 = pt(lx, -hh + spineH)
      ctx.lineTo(t1.x, t1.y)
      ctx.lineTo(t2.x, t2.y)
      ctx.lineTo(t3.x, t3.y)
      ctx.lineTo(t4.x, t4.y)
    }
    ctx.closePath()
    ctx.globalAlpha = alpha
    ctx.fillStyle = p.color
    ctx.fill()
    if (stroke) {
      ctx.globalAlpha = 0.52
      ctx.strokeStyle = p.edgeColor
      ctx.lineWidth = 1.3
      ctx.lineJoin = 'round'
      ctx.stroke()
    }
  }

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  drawLayer(0, p.opacity * 0.36, false)
  drawLayer(p.extrudeHeight, p.opacity * 0.84, true)
  ctx.restore()
}

function drawPerforatedSlab(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const center = projectPoint3D({ x: 0, y: 0, z: p.extrudeHeight }, p, cx, cy, liftScale)
  const hw = p.w * 0.5
  const hh = p.h * 0.5

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.translate(center.x, center.y)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.09, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.rotate(p.angle)
  ctx.scale(liftScale, liftScale)

  // Rectangular slab with 3 Swiss-cheese circular cutouts!
  const holes = [
    { x: -hw * 0.52, y: -hh * 0.08, r: hh * 0.44 },
    { x: hw * 0.04, y: hh * 0.14, r: hh * 0.34 },
    { x: hw * 0.54, y: -hh * 0.14, r: hh * 0.48 },
  ]

  ctx.beginPath()
  ctx.rect(-hw, -hh, p.w, p.h)
  for (const h of holes) {
    ctx.moveTo(h.x + h.r, h.y)
    ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2, true)
  }
  ctx.globalAlpha = p.opacity
  ctx.fillStyle = p.color
  ctx.fill('evenodd')

  // Crisp cut edges on outer box + every circular hole
  ctx.strokeStyle = p.edgeColor
  ctx.globalAlpha = 0.55
  ctx.lineWidth = 1.35
  ctx.strokeRect(-hw, -hh, p.w, p.h)
  for (const h of holes) {
    ctx.beginPath()
    ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.restore()
}

function drawCrescent(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const center = projectPoint3D({ x: 0, y: 0, z: p.extrudeHeight }, p, cx, cy, liftScale)
  const R = p.w * 0.46
  const rIn = R * 0.84
  const d = R * 0.44

  // Exact circle-circle intersection points of (x^2 + y^2 = R^2) and ((x + d)^2 + y^2 = rIn^2)
  const ix = (rIn * rIn - R * R - d * d) / (2 * d)
  const iy = Math.sqrt(Math.max(0, R * R - ix * ix))

  const aTop = Math.atan2(-iy, ix)
  const aBot = Math.atan2(iy, ix)
  const bTop = Math.atan2(-iy, ix + d)
  const bBot = Math.atan2(iy, ix + d)

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.translate(center.x, center.y)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.09, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.rotate(p.angle)
  ctx.scale(liftScale, liftScale)

  ctx.beginPath()
  ctx.arc(0, 0, R, aTop, aBot, false)
  ctx.arc(-d, 0, rIn, bBot, bTop, true)
  ctx.closePath()

  ctx.globalAlpha = p.opacity
  ctx.fillStyle = p.color
  ctx.fill()

  ctx.strokeStyle = p.edgeColor
  ctx.globalAlpha = 0.52
  ctx.lineWidth = 1.4
  ctx.lineJoin = 'round'
  ctx.stroke()

  ctx.restore()
}

function drawSpiral(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const center = projectPoint3D({ x: 0, y: 0, z: p.extrudeHeight }, p, cx, cy, liftScale)
  const rMax = p.w * 0.44

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.translate(center.x, center.y)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.09, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.rotate(p.angle)
  ctx.scale(liftScale, liftScale)

  ctx.beginPath()
  const turns = 2.65
  const samples = 90
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const a = t * Math.PI * 2 * turns
    const r = t * rMax
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }

  ctx.strokeStyle = p.color
  ctx.lineWidth = Math.max(10, p.wallThickness)
  ctx.lineCap = 'round'
  ctx.globalAlpha = p.opacity
  ctx.stroke()

  ctx.strokeStyle = p.edgeColor
  ctx.lineWidth = 1.4
  ctx.globalAlpha = 0.4
  ctx.stroke()

  ctx.restore()
}

function drawAcrylicLetter(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const glyph = p.glyph || 'A'
  const base = projectPoint3D({ x: 0, y: 0, z: 0 }, p, cx, cy, liftScale)
  const top = projectPoint3D({ x: 0, y: 0, z: p.extrudeHeight }, p, cx, cy, liftScale)
  const fontSize = Math.round(p.h * 0.94)

  const renderGlyphAt = (pt: Vec2, fill: string, alpha: number, stroke: boolean) => {
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.translate(pt.x, pt.y)
    if (p.pitch > 0.008) {
      ctx.rotate(p.pitchAxis)
      ctx.scale(1, Math.max(0.09, Math.abs(Math.cos(p.pitch))))
      ctx.rotate(-p.pitchAxis)
    }
    ctx.rotate(p.angle)
    ctx.scale(liftScale, liftScale)

    ctx.font = `800 ${fontSize}px "Inter", -apple-system, BlinkMacSystemFont, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.globalAlpha = alpha
    ctx.fillStyle = fill
    ctx.fillText(glyph, 0, fontSize * 0.04)
    if (stroke) {
      ctx.globalAlpha = 0.55
      ctx.strokeStyle = p.edgeColor
      ctx.lineWidth = 1.4
      ctx.strokeText(glyph, 0, fontSize * 0.04)
    }
    ctx.restore()
  }

  renderGlyphAt(base, p.edgeColor, p.opacity * 0.34, false)
  renderGlyphAt(top, p.color, p.opacity * 0.9, true)
}

function drawPolygonPrism(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  localPts: Vec2[],
  cx: number,
  cy: number,
  liftScale: number,
) {
  const basePts = localPts.map((v) =>
    projectPoint3D({ x: v.x, y: v.y, z: 0 }, p, cx, cy, liftScale),
  )
  const topPts = localPts.map((v) =>
    projectPoint3D({ x: v.x, y: v.y, z: p.extrudeHeight }, p, cx, cy, liftScale),
  )

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  drawQuad(ctx, basePts, p.color, p.opacity * 0.45)

  for (let i = 0; i < localPts.length; i++) {
    const next = (i + 1) % localPts.length
    drawQuad(
      ctx,
      [basePts[i], basePts[next], topPts[next], topPts[i]],
      p.color,
      p.opacity * 0.52,
      p.edgeColor,
      0.5,
      1.1,
    )
  }

  drawQuad(ctx, topPts, p.color, p.opacity * 0.65, p.edgeColor, 0.55, 1.35)
  ctx.restore()
}

function drawWireMesh(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const center = projectPoint3D(
    { x: 0, y: 0, z: p.extrudeHeight },
    p,
    cx,
    cy,
    liftScale,
  )

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.translate(center.x, center.y)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.08, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.rotate(p.angle)
  ctx.scale(liftScale, liftScale)

  traceOrganicBlob(ctx, p.w, p.h, p.seed)
  ctx.save()
  ctx.clip()

  const spacing = 10.5
  const span = Math.max(p.w, p.h) * 0.95
  ctx.strokeStyle = p.color
  ctx.lineWidth = 1.15
  ctx.globalAlpha = p.opacity * 0.85

  ctx.beginPath()
  for (let d = -span * 1.4; d <= span * 1.4; d += spacing) {
    ctx.moveTo(d - span, -span)
    ctx.quadraticCurveTo(d + Math.sin(d * 0.03) * 8, 0, d + span, span)
  }
  for (let d = -span * 1.4; d <= span * 1.4; d += spacing) {
    ctx.moveTo(d + span, -span)
    ctx.quadraticCurveTo(d - Math.cos(d * 0.03) * 8, 0, d - span, span)
  }
  ctx.stroke()
  ctx.restore()

  traceOrganicBlob(ctx, p.w, p.h, p.seed)
  ctx.strokeStyle = p.edgeColor
  ctx.lineWidth = 1.2
  ctx.globalAlpha = p.opacity * 0.6
  ctx.stroke()

  ctx.restore()
}

function drawFoldedU(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  const zH = p.extrudeHeight
  const deckZ = p.flip === 1 ? zH : 0
  const legInset = Math.min(hw * 0.2, p.wallThickness * 1.1)

  const pt = (x: number, y: number, z: number) =>
    projectPoint3D({ x, y, z }, p, cx, cy, liftScale)

  const leftWall = [pt(-hw, -hh, 0), pt(-hw, hh, 0), pt(-hw, hh, zH), pt(-hw, -hh, zH)]
  const rightWall = [pt(hw, -hh, 0), pt(hw, hh, 0), pt(hw, hh, zH), pt(hw, -hh, zH)]
  const deck = [pt(-hw, -hh, deckZ), pt(hw, -hh, deckZ), pt(hw, hh, deckZ), pt(-hw, hh, deckZ)]

  const footZ = p.flip === 1 ? 0 : zH
  const leftFoot = [pt(-hw, -hh, footZ), pt(-hw - legInset, -hh, footZ), pt(-hw - legInset, hh, footZ), pt(-hw, hh, footZ)]
  const rightFoot = [pt(hw, -hh, footZ), pt(hw + legInset, -hh, footZ), pt(hw + legInset, hh, footZ), pt(hw, hh, footZ)]

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  drawQuad(ctx, leftFoot, p.color, p.opacity * 0.65, p.edgeColor, 0.5, 1.2)
  drawQuad(ctx, rightFoot, p.color, p.opacity * 0.65, p.edgeColor, 0.5, 1.2)
  drawQuad(ctx, deck, p.color, p.opacity * 0.78, p.edgeColor, 0.55, 1.3)
  drawQuad(ctx, leftWall, p.color, p.opacity * 0.85, p.edgeColor, 0.7, 1.6)
  drawQuad(ctx, rightWall, p.color, p.opacity * 0.85, p.edgeColor, 0.7, 1.6)
  ctx.restore()
}

function drawFoldedArch(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  const zH = p.extrudeHeight
  const t = p.wallThickness * 0.85
  const fy = p.flip

  const pt = (x: number, y: number, z: number) =>
    projectPoint3D({ x, y: y * fy, z }, p, cx, cy, liftScale)

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  const topWall = [pt(-hw, -hh, 0), pt(hw, -hh, 0), pt(hw, -hh, zH), pt(-hw, -hh, zH)]
  const leftWall = [pt(-hw, -hh, 0), pt(-hw, hh, 0), pt(-hw, hh, zH), pt(-hw, -hh, zH)]
  const rightWall = [pt(hw, -hh, 0), pt(hw, hh, 0), pt(hw, hh, zH), pt(hw, -hh, zH)]
  const outerRim = [
    pt(-hw, hh, zH),
    pt(-hw, -hh, zH),
    pt(hw, -hh, zH),
    pt(hw, hh, zH),
    pt(hw - t, hh, zH),
    pt(hw - t, -hh + t, zH),
    pt(-hw + t, -hh + t, zH),
    pt(-hw + t, hh, zH),
  ]

  drawQuad(ctx, topWall, p.color, p.opacity * 0.72, p.edgeColor, 0.7, 1.6)
  drawQuad(ctx, leftWall, p.color, p.opacity * 0.72, p.edgeColor, 0.7, 1.6)
  drawQuad(ctx, rightWall, p.color, p.opacity * 0.72, p.edgeColor, 0.7, 1.6)
  drawQuad(ctx, outerRim, p.color, p.opacity * 0.78, p.edgeColor, 0.65, 1.2)
  ctx.restore()
}

function drawFoldedL(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const hw = p.w * 0.5
  const hh = p.h * 0.5
  const zH = p.extrudeHeight
  const flange = Math.min(p.w, p.h) * 0.42
  const flipX = p.flip

  const pt = (x: number, y: number, z: number) =>
    projectPoint3D({ x: x * flipX, y, z }, p, cx, cy, liftScale)

  const wallA = [pt(-hw, -hh, 0), pt(hw, -hh, 0), pt(hw, -hh, zH), pt(-hw, -hh, zH)]
  const wallB = [pt(-hw, -hh, 0), pt(-hw, hh, 0), pt(-hw, hh, zH), pt(-hw, -hh, zH)]
  const floorFlange = [
    pt(-hw, -hh, 0),
    pt(hw, -hh, 0),
    pt(hw, -hh + flange, 0),
    pt(-hw + flange, -hh + flange, 0),
    pt(-hw + flange, hh, 0),
    pt(-hw, hh, 0),
  ]

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  drawQuad(ctx, floorFlange, p.color, p.opacity * 0.72, p.edgeColor, 0.55, 1.3)
  drawQuad(ctx, wallA, p.color, p.opacity * 0.84, p.edgeColor, 0.72, 1.6)
  drawQuad(ctx, wallB, p.color, p.opacity * 0.84, p.edgeColor, 0.72, 1.6)
  ctx.restore()
}

function drawChromaticCube(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const r = p.w * 0.46
  const zH = p.extrudeHeight

  const baseHex: Vec2[] = []
  const topHex: Vec2[] = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6
    const lx = Math.cos(a) * r
    const ly = Math.sin(a) * r
    baseHex.push(projectPoint3D({ x: lx, y: ly, z: 0 }, p, cx, cy, liftScale))
    topHex.push(projectPoint3D({ x: lx, y: ly, z: zH }, p, cx, cy, liftScale))
  }

  const midCenter = projectPoint3D({ x: 0, y: 0, z: zH * 0.52 }, p, cx, cy, liftScale)
  const topCenter = projectPoint3D({ x: 0, y: 0, z: zH }, p, cx, cy, liftScale)

  const wallColors = [
    { fill: '#f24236', edge: '#b81a12' },
    { fill: '#faf038', edge: '#c9bc0a' },
    { fill: '#48de70', edge: '#15a33e' },
    { fill: '#3ad8f7', edge: '#0a9bc2' },
    { fill: '#3872f5', edge: '#1444b8' },
    { fill: '#f036d6', edge: '#b80ea0' },
  ]

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  drawQuad(ctx, [baseHex[0], baseHex[1], baseHex[2], midCenter], '#faf038', 0.62, '#c9bc0a', 0.4, 1)
  drawQuad(ctx, [baseHex[2], baseHex[3], baseHex[4], midCenter], '#3ad8f7', 0.62, '#0a9bc2', 0.4, 1)
  drawQuad(ctx, [baseHex[4], baseHex[5], baseHex[0], midCenter], '#f24236', 0.58, '#b81a12', 0.4, 1)

  for (let i = 0; i < 6; i++) {
    const next = (i + 1) % 6
    const c = wallColors[i]
    drawQuad(
      ctx,
      [baseHex[i], baseHex[next], topHex[next], topHex[i]],
      c.fill,
      0.72,
      c.edge,
      0.65,
      1.3,
    )
  }

  drawQuad(ctx, [baseHex[0], baseHex[3], topHex[3], topHex[0]], '#f036d6', 0.42, '#b80ea0', 0.45, 1)
  drawQuad(ctx, [baseHex[1], baseHex[4], topHex[4], topHex[1]], '#faf038', 0.48, '#c9bc0a', 0.45, 1)

  drawQuad(ctx, [topHex[0], topHex[1], topCenter], '#ff9b30', 0.45, '#cc5f08', 0.5, 1.1)
  drawQuad(ctx, [topHex[2], topHex[3], topCenter], '#3872f5', 0.45, '#1444b8', 0.5, 1.1)
  drawQuad(ctx, [topHex[4], topHex[5], topCenter], '#48de70', 0.45, '#15a33e', 0.5, 1.1)

  ctx.restore()
}

function drawGlasses(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  liftScale: number,
) {
  const pt = (x: number, y: number, z: number) =>
    projectPoint3D({ x, y, z }, p, cx, cy, liftScale)

  const hw = p.w * 0.48
  const lensW = hw * 0.78
  const lensH = p.h * 0.46
  const bridge = hw * 0.16
  const zFrame = p.extrudeHeight * 0.45

  ctx.save()
  ctx.globalCompositeOperation = 'multiply'

  const leftTemple = [
    pt(-hw, -lensH * 0.3, zFrame),
    pt(-hw * 0.92, lensH * 0.45, zFrame * 0.4),
    pt(-hw * 0.55, p.h * 0.52, 0),
  ]
  const rightTemple = [
    pt(hw, -lensH * 0.3, zFrame),
    pt(hw * 0.92, lensH * 0.45, zFrame * 0.4),
    pt(hw * 0.55, p.h * 0.52, 0),
  ]

  ctx.strokeStyle = p.color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 3.2 * liftScale
  ctx.globalAlpha = 0.85

  for (const arm of [leftTemple, rightTemple]) {
    ctx.beginPath()
    ctx.moveTo(arm[0].x, arm[0].y)
    ctx.quadraticCurveTo(arm[1].x, arm[1].y, arm[2].x, arm[2].y)
    ctx.stroke()
  }

  const center = pt(0, -p.h * 0.12, zFrame)
  ctx.save()
  ctx.translate(center.x, center.y)
  if (p.pitch > 0.008) {
    ctx.rotate(p.pitchAxis)
    ctx.scale(1, Math.max(0.1, Math.abs(Math.cos(p.pitch))))
    ctx.rotate(-p.pitchAxis)
  }
  ctx.rotate(p.angle)
  ctx.scale(liftScale, liftScale)

  ctx.fillStyle = '#e7edf2'
  ctx.globalAlpha = 0.35
  drawRoundedRectPath(ctx, -bridge - lensW, -lensH * 0.5, lensW, lensH, 9)
  ctx.fill()
  drawRoundedRectPath(ctx, bridge, -lensH * 0.5, lensW, lensH, 9)
  ctx.fill()

  ctx.strokeStyle = p.edgeColor
  ctx.lineWidth = 2.8
  ctx.globalAlpha = 0.88
  drawRoundedRectPath(ctx, -bridge - lensW, -lensH * 0.5, lensW, lensH, 9)
  ctx.stroke()
  drawRoundedRectPath(ctx, bridge, -lensH * 0.5, lensW, lensH, 9)
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(-bridge, -lensH * 0.22)
  ctx.quadraticCurveTo(0, -lensH * 0.45, bridge, -lensH * 0.22)
  ctx.stroke()

  ctx.restore()
  ctx.restore()
}

function drawPiece(
  ctx: CanvasRenderingContext2D,
  p: TablePiece,
  cx: number,
  cy: number,
  world: TableWorld,
  opts?: RenderOptions,
) {
  const liftScale = CAMERA_HEIGHT / Math.max(460, CAMERA_HEIGHT - Math.max(0, p.z))
  const dpr = opts?.dpr ?? 1

  drawLiftShadow(ctx, p, cx, cy)

  switch (p.kind) {
    case 'disc':
      drawDisc(ctx, p, cx, cy, liftScale)
      break
    case 'marble':
      drawMarble(ctx, p, cx, cy, liftScale)
      break
    case 'ring':
      drawRing(ctx, p, cx, cy, liftScale)
      break
    case 'rect':
      drawRect(ctx, p, cx, cy, liftScale)
      break
    case 'mirror':
      drawMirror(ctx, p, cx, cy, liftScale, world, opts)
      break
    case 'polarizer':
      drawPolarizer(ctx, p, cx, cy, liftScale)
      break
    case 'frosted-glass':
      drawFrostedGlass(ctx, p, cx, cy, liftScale, dpr)
      break
    case 'reeded-glass':
      drawReededGlass(ctx, p, cx, cy, liftScale, dpr)
      break
    case 'moire-lines':
      drawMoireLines(ctx, p, cx, cy, liftScale)
      break
    case 'moire-rings':
      drawMoireRings(ctx, p, cx, cy, liftScale)
      break
    case 'dichroic':
      drawDichroic(ctx, p, cx, cy, liftScale, world)
      break
    case 'stepped-wedge':
      drawSteppedWedge(ctx, p, cx, cy, liftScale)
      break
    case 'acetate':
      drawAcetateSheet(ctx, p, cx, cy, liftScale, world)
      break
    case 'eraser':
      drawFeltEraser(ctx, p, cx, cy, liftScale)
      break
    case 'leaf':
      drawPressedLeaf(ctx, p, cx, cy, liftScale)
      break
    case 'key':
      drawBrassKey(ctx, p, cx, cy, liftScale)
      break
    case 'paperclip':
      drawPaperclip(ctx, p, cx, cy, liftScale)
      break
    case 'comb':
      drawComb(ctx, p, cx, cy, liftScale)
      break
    case 'perforated':
      drawPerforatedSlab(ctx, p, cx, cy, liftScale)
      break
    case 'crescent':
      drawCrescent(ctx, p, cx, cy, liftScale)
      break
    case 'spiral':
      drawSpiral(ctx, p, cx, cy, liftScale)
      break
    case 'letter':
      drawAcrylicLetter(ctx, p, cx, cy, liftScale)
      break
    case 'triangle':
      drawPolygonPrism(
        ctx,
        p,
        [
          { x: 0, y: -p.h * 0.5 },
          { x: p.w * 0.5, y: p.h * 0.5 },
          { x: -p.w * 0.5, y: p.h * 0.5 },
        ],
        cx,
        cy,
        liftScale,
      )
      break
    case 'diamond':
      drawPolygonPrism(
        ctx,
        p,
        [
          { x: 0, y: -p.h * 0.5 },
          { x: p.w * 0.5, y: 0 },
          { x: 0, y: p.h * 0.5 },
          { x: -p.w * 0.5, y: 0 },
        ],
        cx,
        cy,
        liftScale,
      )
      break
    case 'mesh':
      drawWireMesh(ctx, p, cx, cy, liftScale)
      break
    case 'folded-u':
      drawFoldedU(ctx, p, cx, cy, liftScale)
      break
    case 'folded-arch':
      drawFoldedArch(ctx, p, cx, cy, liftScale)
      break
    case 'folded-l':
      drawFoldedL(ctx, p, cx, cy, liftScale)
      break
    case 'chromatic-cube':
      drawChromaticCube(ctx, p, cx, cy, liftScale)
      break
    case 'glasses':
      drawGlasses(ctx, p, cx, cy, liftScale)
      break
  }
}

// ============================================================================
// REAL PHOTOREALISTIC WARM HUMAN HAND CURSOR (3-FRAME CLOSE-DOWN GRAB ANIMATION)
// ============================================================================

let handOpenImg: HTMLImageElement | null = null
let handMidImg: HTMLImageElement | null = null
let handGrabImg: HTMLImageElement | null = null
let handSpritesRequested = false

function ensureHandSprites() {
  if (handSpritesRequested || typeof window === 'undefined') return
  handSpritesRequested = true

  const load = (src: string, onReady: (img: HTMLImageElement) => void) => {
    const img = new Image()
    img.src = src
    img.onload = () => onReady(img)
  }

  load('/img/light-table/hand-open.png', (img) => {
    handOpenImg = img
  })
  load('/img/light-table/hand-mid.png', (img) => {
    handMidImg = img
  })
  load('/img/light-table/hand-grab.png', (img) => {
    handGrabImg = img
  })
}

function drawBacklitHand(
  ctx: CanvasRenderingContext2D,
  world: TableWorld,
  opts?: RenderOptions,
) {
  ensureHandSprites()

  const cur = world.cursor
  if (!cur.inside) return

  const openReady = handOpenImg && handOpenImg.complete && handOpenImg.naturalWidth > 0
  const midReady = handMidImg && handMidImg.complete && handMidImg.naturalWidth > 0
  const grabReady = handGrabImg && handGrabImg.complete && handGrabImg.naturalWidth > 0
  if (!openReady && !grabReady) return

  const baseImg = (openReady ? handOpenImg : handGrabImg)!
  const tipX = cur.smoothX
  const tipY = cur.smoothY
  const g = Math.max(0, Math.min(1, cur.grabProgress))
  const overshoot = Math.max(0, cur.grabProgress - 1) // crisp tactile squeeze on grab impact!
  const pose = cur.pose

  // Gentle natural hand sway from horizontal movement + slight inward firm tilt when closing down
  const sway = Math.max(-0.18, Math.min(0.18, cur.vx * 0.00024))
  const baseTilt = pose === 'sweep' ? -0.22 : -0.13 + g * 0.06
  const angle = baseTilt + sway

  // Tactile press-down scale compression: hand descends closer to the bright glass as fingers curl closed!
  const pressScale = 1 - g * 0.095 - overshoot * 0.14
  const targetH = 114 * pressScale
  const targetW = targetH * (baseImg.naturalWidth / baseImg.naturalHeight)

  // Fingertip contact hotspot stays locked right under your pointer while fingers curl into the palm!
  const hotX = 0.41 + g * 0.04
  const hotY = 0.11 + g * 0.14

  // Crisp 3-stage close-down sequence: open -> half-closed mid -> fully closed grab
  let primaryImg: HTMLImageElement = baseImg
  let secondaryImg: HTMLImageElement | null = null
  let secondaryAlpha = 0

  if (g < 0.34) {
    primaryImg = handOpenImg ?? baseImg
    if (g > 0.2 && midReady) {
      secondaryImg = handMidImg
      secondaryAlpha = (g - 0.2) / 0.14
    }
  } else if (g < 0.72) {
    primaryImg = (midReady ? handMidImg : handGrabImg) ?? baseImg
    if (g > 0.56 && grabReady) {
      secondaryImg = handGrabImg
      secondaryAlpha = (g - 0.56) / 0.16
    }
  } else {
    primaryImg = (grabReady ? handGrabImg : handMidImg) ?? baseImg
  }

  ctx.save()
  ctx.translate(tipX, tipY)
  ctx.rotate(angle)

  // Realistic contact shadow on the bright glass: soft & offset while hovering, tight & crisp when gripping!
  ctx.globalCompositeOperation = 'source-over'
  ctx.shadowColor = `rgba(42, 24, 14, ${(0.14 + g * 0.12).toFixed(3)})`
  ctx.shadowBlur = 12 - g * 9
  ctx.shadowOffsetX = 4.5 - g * 3.2
  ctx.shadowOffsetY = 9 - g * 6.8

  const dx = -hotX * targetW
  const dy = -hotY * targetH

  if (secondaryImg && secondaryAlpha > 0.02) {
    // Draw primary solid, then cleanly crossfade next close-down stage right over identical palm frame
    ctx.globalAlpha = 0.98 * (1 - secondaryAlpha * 0.55)
    ctx.drawImage(primaryImg, dx, dy, targetW, targetH)
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.globalAlpha = 0.98 * secondaryAlpha
    ctx.drawImage(secondaryImg, dx, dy, targetW, targetH)
  } else {
    ctx.globalAlpha = 0.98
    ctx.drawImage(primaryImg, dx, dy, targetW, targetH)
  }

  // Clear shadow before drawing marker tip in Draw mode
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 0

  if (pose === 'draw' && opts?.activeMarkerColor) {
    ctx.fillStyle = opts.activeMarkerColor
    ctx.strokeStyle = 'rgba(20, 20, 24, 0.35)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  ctx.restore()
}

// ============================================================================
// MAIN TABLE RENDER ENTRYPOINT
// ============================================================================

export function renderLightTable(
  ctx: CanvasRenderingContext2D,
  world: TableWorld,
  opts?: RenderOptions,
) {
  const { width, height } = world
  const cx = width * 0.5
  const cy = height * 0.5

  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1

  // 1. Pure luminous backlit white opal-glass surface
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)

  const rad = Math.hypot(cx, cy)
  const bgGrad = ctx.createRadialGradient(cx, cy, rad * 0.32, cx, cy, rad * 1.05)
  bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
  bgGrad.addColorStop(0.78, 'rgba(248, 250, 253, 0.22)')
  bgGrad.addColorStop(1, 'rgba(235, 239, 244, 0.45)')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  // 2. Render table-level translucent marker ink strokes directly on the glass
  for (const stroke of world.strokes) {
    if (stroke.pieceId === null) {
      drawStrokePath(ctx, stroke)
    }
  }

  // 3. Render all pieces sorted by tilt height (standing above flat), then z-order
  const sorted = [...world.pieces].sort((a, b) => {
    const aElevated = a.pitch > 0.25 ? a.pitch : 0
    const bElevated = b.pitch > 0.25 ? b.pitch : 0
    if (aElevated !== bElevated) return aElevated - bElevated
    return a.zIndex - b.zIndex
  })
  for (const piece of sorted) {
    drawPiece(ctx, piece, cx, cy, world, opts)
  }

  // 4. Malus's Law crossed-polarizer optical darkening pass!
  drawCrossedPolarizerIntersections(ctx, sorted, cx, cy)

  // 5. Subtle tactile sweep ripple when sweeping empty white glass (if backlit hand is off)
  if (!opts?.handCursorEnabled) {
    for (const pusher of world.pushers.values()) {
      const speed = Math.hypot(pusher.vx, pusher.vy)
      const r = pusher.radius + Math.min(18, speed * 0.014)

      ctx.save()
      ctx.globalCompositeOperation = 'source-over'
      const halo = ctx.createRadialGradient(
        pusher.x,
        pusher.y,
        r * 0.1,
        pusher.x,
        pusher.y,
        r,
      )
      halo.addColorStop(0, 'rgba(30, 36, 46, 0.05)')
      halo.addColorStop(0.75, 'rgba(30, 36, 46, 0.02)')
      halo.addColorStop(1, 'rgba(30, 36, 46, 0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(pusher.x, pusher.y, r, 0, Math.PI * 2)
      ctx.fill()

      ctx.strokeStyle = 'rgba(30, 36, 46, 0.16)'
      ctx.lineWidth = 1.25
      ctx.beginPath()
      ctx.arc(pusher.x, pusher.y, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
  }

  // 6. Backlit articulated hand silhouette reaching onto the table!
  if (opts?.handCursorEnabled) {
    drawBacklitHand(ctx, world, opts)
  }

  ctx.restore()
}
