import { useEffect, useRef } from 'react'

interface RainbowPonyBackdropProps {
  dark: boolean
}

interface PonyCoat {
  W: string
  S: string
  O: string
  ODark: string
  G: string
  g: string
}

const COATS: PonyCoat[] = [
  { W: '#fffdf9', S: '#eadfd1', O: '#8f7ea6', ODark: '#6b6096', G: '#93c5fd', g: '#dbeafe' },
  { W: '#fff0f5', S: '#fbcfe8', O: '#be6c96', ODark: '#9d537c', G: '#fde68a', g: '#fef9c3' },
  { W: '#ecfeff', S: '#a5f3fc', O: '#4c969b', ODark: '#478b91', G: '#ddd6fe', g: '#ede9fe' },
  { W: '#fefce8', S: '#fef08a', O: '#a8924d', ODark: '#9c8642', G: '#fbcfe8', g: '#fce7f3' },
]

const BASE_COLORS: Record<string, string> = {
  H: '#f59e0b',
  h: '#fef08a',
  K: '#1e1b2e',
  P: '#ff85a2',
  '*': '#facc15',
  '1': '#ff5c8a',
  '2': '#ff9f43',
  '3': '#ffd93d',
  '4': '#2ed573',
  '5': '#22b8cf',
  '6': '#9775fa',
}

const PONY_FRAME_A = [
  '..............hH..',
  '...........O.H....',
  '..........1WWWW...',
  '.........12WWWKW..',
  '........23WWWPWW..',
  '..56.WWWW34WWSS...',
  '.456WWWggWWWW.....',
  '123.WWGGWWWWW.....',
  '....WW*WWWWWS.....',
  '.....OOOOOOO......',
  '....W.W...W.W.....',
  '...W..W....W.W....',
  '...1..6.....5.4...',
]

const PONY_FRAME_B = [
  '..............hH..',
  '...........O.H....',
  '..........2WWWW...',
  '.........23WWWKW..',
  '........34WWWPWW..',
  '..61.WWWW45WWSS...',
  '.561WWWggWWWW.....',
  '234.WWGGWWWWW.....',
  '....WW*WWWWWS.....',
  '.....OOOOOOO......',
  '.....W.W.W.W......',
  '.....W..WW..W.....',
  '....1...65.4......',
]

const RAINBOW_LIGHT = ['#ff6b8b', '#ffa94d', '#ffd43b', '#38d9a9', '#4dabf7', '#b197fc']
const RAINBOW_DARK = ['#ff4d7d', '#ff9e2c', '#ffd93d', '#22e58b', '#22d3ee', '#a855f7']

const ANGLE_DEG = 22

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b)
}

function pickSpreadLane(seedIndex: number, laneCount: number): number {
  const strides = [5, 7, 3, 11]
  let stride = 5
  for (const s of strides) {
    if (s < laneCount && gcd(s, laneCount) === 1) {
      stride = s
      break
    }
  }
  return (((seedIndex * stride + 2) % laneCount) + laneCount) % laneCount
}

function computePerpOffsets(w: number, h: number, deg: number, laneCount: number): number[] {
  const rad = Math.abs((deg * Math.PI) / 180)
  const maxPerp = (w * Math.sin(rad) + h * Math.cos(rad)) * 0.5
  const offsets: number[] = []
  for (let i = 0; i < laneCount; i++) {
    const frac = laneCount === 1 ? 0 : (i / (laneCount - 1)) * 2 - 1
    offsets.push(frac * maxPerp)
  }
  return offsets
}

function drawPony(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  px: number,
  frameIdx: number,
  dir: 1 | -1,
  coatIdx: number,
  isDark: boolean,
  alpha: number,
) {
  const grid = frameIdx === 0 ? PONY_FRAME_A : PONY_FRAME_B
  const coat = COATS[coatIdx % COATS.length]
  const cols = 18

  ctx.save()
  ctx.globalAlpha = alpha

  if (!isDark) {
    ctx.fillStyle = 'rgba(82, 66, 98, 0.14)'
    for (let r = 0; r < grid.length; r++) {
      const row = grid[r]
      for (let c = 0; c < cols; c++) {
        if (row[c] === '.') continue
        const dc = dir === 1 ? c : cols - 1 - c
        ctx.fillRect(Math.floor(x + dc * px) + 1, Math.floor(y + r * px) + 1, px, px)
      }
    }
  }

  for (let r = 0; r < grid.length; r++) {
    const row = grid[r]
    for (let c = 0; c < cols; c++) {
      const ch = row[c]
      if (ch === '.') continue
      let color = BASE_COLORS[ch]
      if (!color) {
        if (ch === 'O') color = isDark ? coat.ODark : coat.O
        else if (ch === 'W') color = coat.W
        else if (ch === 'S') color = coat.S
        else if (ch === 'G') color = coat.G
        else if (ch === 'g') color = coat.g
        else color = '#ffffff'
      }
      const dc = dir === 1 ? c : cols - 1 - c
      ctx.fillStyle = color
      ctx.fillRect(Math.floor(x + dc * px), Math.floor(y + r * px), px, px)
    }
  }

  ctx.restore()
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  px: number,
  phase: number,
  color: string,
  alpha: number,
) {
  const st = Math.floor(phase) % 4
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  const cx = Math.floor(x / px) * px
  const cy = Math.floor(y / px) * px

  if (st === 0) {
    ctx.fillRect(cx, cy, px, px)
  } else if (st === 1 || st === 3) {
    ctx.fillRect(cx, cy - px, px, px)
    ctx.fillRect(cx, cy + px, px, px)
    ctx.fillRect(cx - px, cy, px, px)
    ctx.fillRect(cx + px, cy, px, px)
  } else {
    ctx.fillRect(cx, cy - 2 * px, px, px)
    ctx.fillRect(cx, cy + 2 * px, px, px)
    ctx.fillRect(cx - 2 * px, cy, px, px)
    ctx.fillRect(cx + 2 * px, cy, px, px)
    ctx.fillRect(cx, cy, px, px)
  }
  ctx.restore()
}

function drawTaperedSteppedRainbow(
  ctx: CanvasRenderingContext2D,
  opts: {
    headX: number
    tailLen: number
    dir: 1 | -1
    centerY: number
    px: number
    stripes: string[]
    stepCols: number
    waveAmp: number
    waveTick: number
    globalAlpha: number
  },
) {
  const { headX, tailLen, dir, centerY, px, stripes, stepCols, waveAmp, waveTick, globalAlpha } =
    opts
  const n = stripes.length
  const segW = stepCols * px
  const totalSegs = Math.ceil(tailLen / segW)
  const totalH = n * px

  ctx.save()
  for (let s = 0; s < totalSegs; s++) {
    const frac = s / totalSegs
    const sx = dir === 1 ? headX - (s + 1) * segW : headX + s * segW
    const wave = ((s + waveTick) & 1) === 0 ? -waveAmp * px : waveAmp * px
    const topY = Math.round((centerY - totalH / 2 + wave) / px) * px

    const segAlpha = frac < 0.62 ? 1 : Math.max(0.2, 1 - (frac - 0.62) / 0.4)
    ctx.globalAlpha = globalAlpha * segAlpha

    for (let i = 0; i < n; i++) {
      const distFromCore = Math.abs(i - (n - 1) / 2)
      if (frac > 0.7 && distFromCore > 2.0 && ((s + i) & 1) === 1) continue
      if (frac > 0.82 && distFromCore > 1.0 && (s + i) % 3 !== 0) continue
      if (frac > 0.91 && ((s + i) & 1) === 1) continue

      ctx.fillStyle = stripes[i]
      const wDraw = frac > 0.82 ? Math.max(px, segW - px) : segW + 0.6
      ctx.fillRect(Math.floor(sx), topY + i * px, Math.ceil(wDraw), px)
    }
  }
  ctx.restore()
}

function drawPonyOnPerpLane(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    perpY: number
    deg: number
    dir: 1 | -1
    u: number
    scale: number
    alpha: number
    coatIdx: number
    trailRatio: number
    px: number
    isDark: boolean
  },
  t: number,
  rb: string[],
) {
  const { perpY, deg, dir, u, scale, alpha, coatIdx, trailRatio, px, isDark } = opts
  const lp = Math.max(2, Math.round(px * scale))
  const diag = Math.hypot(w, h)
  const ponyW = 18 * lp
  const ponyH = 13 * lp
  const trailLen = Math.max(150, Math.min(540, diag * trailRatio))

  const rad = (deg * Math.PI) / 180
  const halfSpan = diag * 0.54
  const startX = dir === 1 ? -halfSpan - ponyW - 16 : halfSpan + 16
  const endX = dir === 1 ? halfSpan + trailLen + 20 : -halfSpan - ponyW - trailLen - 20
  const localX = startX + (endX - startX) * u

  const frameIdx = Math.floor(t * (4.3 + scale * 0.6) + coatIdx) % 2
  const waveTick = Math.floor(t * 3.8 + coatIdx * 3)
  const bob = (waveTick & 1) === 0 ? -Math.round(lp * 0.45) : Math.round(lp * 0.45)
  const alphaBase = alpha * (isDark ? 0.94 : 0.90)

  ctx.save()
  ctx.translate(w * 0.5, h * 0.5)
  ctx.rotate(rad)

  // Soft prismatic pulse along the active lane
  ctx.save()
  ctx.globalAlpha = alphaBase * 0.13
  const gh = Math.max(2, Math.round(lp * 0.55))
  for (let i = 0; i < rb.length; i++) {
    ctx.fillStyle = rb[i]
    ctx.fillRect(-diag, perpY + (i - 3) * gh, diag * 2, gh)
  }
  ctx.restore()

  const tailConnectX = dir === 1 ? localX + 3 * lp : localX + ponyW - 3 * lp
  drawTaperedSteppedRainbow(ctx, {
    headX: tailConnectX,
    tailLen: trailLen,
    dir,
    centerY: perpY,
    px: lp,
    stripes: rb,
    stepCols: 4,
    waveAmp: 0.5,
    waveTick,
    globalAlpha: alphaBase * 0.88,
  })

  drawPony(
    ctx,
    localX,
    perpY - ponyH / 2 + bob - lp * 0.4,
    lp,
    frameIdx,
    dir,
    coatIdx,
    isDark,
    Math.min(1, alphaBase * 1.12),
  )

  const starCount = 6
  for (let s = 0; s < starCount; s++) {
    const dist = (s + 0.6) * (trailLen / starCount)
    const sx = dir === 1 ? localX - dist : localX + ponyW + dist
    const sy = perpY + (s % 2 === 0 ? -4.0 : 4.0) * lp + Math.sin(s * 2.3 + coatIdx) * lp * 1.2
    const col = isDark
      ? s % 2 === 0
        ? '#ffffff'
        : rb[s % rb.length]
      : rb[(s + coatIdx) % rb.length]
    drawSparkle(ctx, sx, sy, Math.max(2, lp - 1), t * 4.4 + s * 1.1 + coatIdx, col, alphaBase * 0.9)
  }

  ctx.restore()
}

/**
 * Edition 03: 12-Lane Bidirectional Parallel Diagonal Pixel Rainbow Pony Parade.
 * Odd/even parallel lanes alternate up-right (↗) and down-left (↙) at -22°,
 * while up to 3 pixel unicorns appear staggered on incommensurate cycles so
 * margins stay rich and playful without overcrowding content.
 */
export function RainbowPonyBackdrop({ dark }: RainbowPonyBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const darkRef = useRef(dark)
  const redrawRef = useRef<(() => void) | null>(null)
  darkRef.current = dark

  useEffect(() => {
    redrawRef.current?.()
  }, [dark])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let rafId = 0
    let simTime = 1.4
    let lastTs = performance.now()

    const renderFrame = (t: number) => {
      const w = window.innerWidth
      const h = window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const targetW = Math.max(1, Math.round(w * dpr))
      const targetH = Math.max(1, Math.round(h * dpr))

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.clearRect(0, 0, w, h)

      const isDark = darkRef.current
      const isCompact = w < 640
      const laneCount = isCompact ? 8 : 12
      const maxPonies = isCompact ? 2 : 3
      const px = w >= 1280 ? 6 : isCompact ? 4 : 5
      const rb = isDark ? RAINBOW_DARK : RAINBOW_LIGHT
      const diag = Math.hypot(w, h)
      const rad = (-ANGLE_DEG * Math.PI) / 180
      const perpOffsets = computePerpOffsets(w, h, ANGLE_DEG, laneCount)

      // 1) Full-canvas 12 parallel diagonal rainbow rails + slow drifting pixel dust
      ctx.save()
      ctx.translate(w * 0.5, h * 0.5)
      ctx.rotate(rad)
      const stripeH = Math.max(2, Math.round(px * 0.46))

      for (let li = 0; li < laneCount; li++) {
        const py = perpOffsets[li]
        const laneAlpha = (isDark ? 0.125 : 0.145) * (li % 2 === 0 ? 1.0 : 0.74)
        ctx.globalAlpha = laneAlpha
        for (let i = 0; i < rb.length; i++) {
          ctx.fillStyle = rb[i]
          ctx.fillRect(-diag, py + (i - 3) * stripeH, diag * 2, stripeH)
        }

        const dotSpan = 190
        const dirSign = li % 2 === 1 ? -1 : 1
        const drift = (((t * (16 + (li % 4) * 4) * dirSign + li * 53) % dotSpan) + dotSpan) % dotSpan
        ctx.globalAlpha = isDark ? 0.30 : 0.26
        for (let dx = -diag * 0.62 + drift; dx < diag * 0.62; dx += dotSpan) {
          ctx.fillStyle = rb[(li + Math.abs(Math.round(dx / dotSpan))) % rb.length]
          ctx.fillRect(Math.floor(dx), Math.floor(py - px), px, px)
        }
      }
      ctx.restore()

      // 2) Up to 3 staggered bidirectional unicorns across the 12 parallel lanes
      //    Speed scales gracefully with viewport diagonal so desktop & ultrawide feel equally calm.
      const baseScaleDur = Math.max(6.4, Math.min(12.2, diag / 175))
      const runners = [
        { crossDur: baseScaleDur * 1.0, gap: 1.2, phase: baseScaleDur * 0.48, scale: 1.04, alpha: 0.98 },
        { crossDur: baseScaleDur * 1.22, gap: 2.2, phase: baseScaleDur * 0.72, scale: 0.90, alpha: 0.90 },
        { crossDur: baseScaleDur * 1.42, gap: 3.0, phase: baseScaleDur * 0.24, scale: 0.78, alpha: 0.80 },
      ]

      const usedLanes = new Set<number>()
      const ordered = runners
        .slice(0, maxPonies)
        .map((r, slot) => ({ ...r, slot }))
        .sort((a, b) => a.scale - b.scale)

      for (const r of ordered) {
        const period = r.crossDur + r.gap
        const tr = t + r.phase
        const cycle = Math.floor(tr / period)
        const localT = tr - cycle * period
        if (localT >= r.crossDur) continue

        let laneIdx = pickSpreadLane(cycle * 3 + r.slot * 7, laneCount)
        let guard = 0
        while (usedLanes.has(laneIdx) && guard < laneCount) {
          laneIdx = (laneIdx + 2) % laneCount
          guard++
        }
        usedLanes.add(laneIdx)

        const dir: 1 | -1 = laneIdx % 2 === 1 ? -1 : 1
        drawPonyOnPerpLane(
          ctx,
          w,
          h,
          {
            perpY: perpOffsets[laneIdx],
            deg: -ANGLE_DEG,
            dir,
            u: localT / r.crossDur,
            scale: r.scale,
            alpha: r.alpha,
            coatIdx: (cycle + r.slot) % COATS.length,
            trailRatio: 0.38 + r.scale * 0.06,
            px,
            isDark,
          },
          t,
          rb,
        )
      }
    }

    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000))
      lastTs = ts
      if (!document.hidden) {
        simTime += dt
        renderFrame(simTime)
      }
      if (!reducedMotion.matches) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const onResize = () => {
      if (reducedMotion.matches) renderFrame(simTime)
    }

    const onVisibility = () => {
      lastTs = performance.now()
    }

    const onMotionChange = () => {
      window.cancelAnimationFrame(rafId)
      lastTs = performance.now()
      renderFrame(simTime)
      if (!reducedMotion.matches) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    redrawRef.current = () => renderFrame(simTime)

    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    reducedMotion.addEventListener('change', onMotionChange)

    renderFrame(simTime)
    if (!reducedMotion.matches) {
      rafId = window.requestAnimationFrame(tick)
    }

    return () => {
      redrawRef.current = null
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      reducedMotion.removeEventListener('change', onMotionChange)
    }
  }, [])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        className="block size-full"
        style={{ imageRendering: 'pixelated' }}
      />
      <div
        className="absolute inset-0 opacity-65 dark:opacity-55"
        style={{
          backgroundImage: dark
            ? 'radial-gradient(rgba(255, 255, 255, 0.07) 1px, transparent 1px)'
            : 'radial-gradient(rgba(28, 25, 23, 0.065) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />
    </div>
  )
}
