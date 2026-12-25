import { useEffect, useRef, type CSSProperties } from 'react'

const stops = [0, .03, .08, .18, .4, .66, .87, 1.15, 1.43, 1.8]
const tips = [.3, .45, .65, .8, .95, 1.05, 1.05, 1.1, 1.3, 2.4]
const widths = [.34, .38, .38, .38, .38, .46, .66, .9, 1.6, 3]
const softness = [.22, .26, .22, .22, .19, .16, .13, .1, .1, .1]
const clamp = (value: number) => Math.min(1, Math.max(0, value))
const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t) }

function interpolate(values: number[], progress: number) {
  const end = stops.findIndex(stop => stop >= progress)
  if (end === 0) return values[0]
  if (end < 0) return values[values.length - 1]
  const amount = (progress - stops[end - 1]) / (stops[end] - stops[end - 1])
  return values[end - 1] + (values[end] - values[end - 1]) * amount
}

export function Atmosphere({ home }: { home: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pixels = context.createImageData(96, 60)
    const edgeX = new Float32Array(48)
    const edgeY = new Float32Array(48)
    let frame = 0
    let previous = 0
    const start = performance.now()
    let tip = -.3
    let half = .3
    let soft = .1

    function draw(time: number) {
      if (!context) return
      const reduced = motion.matches
      const progress = home ? window.scrollY / window.innerHeight : 0
      const intro = reduced ? 1 : smooth((time - start - 250) / 1050)
      tip += ((-.3 + (interpolate(tips, progress) + .3) * intro) - tip) * (reduced ? 1 : .12)
      half += ((.3 + (interpolate(widths, progress) - .3) * intro) - half) * (reduced ? 1 : .12)
      soft += ((.1 + (interpolate(softness, progress) - .1) * intro) - soft) * (reduced ? 1 : .12)
      const aspect = window.innerWidth / window.innerHeight
      const bottom = tip + (reduced ? 0 : Math.sin(time * .00033 + 1.3) * .02)
      const divisor = Math.max(.05, bottom)
      const width = (half + (reduced ? 0 : Math.sin(time * .0005) * .015)) * aspect
      for (let j = 0; j < 48; j++) {
        edgeY[j] = -.3 + (bottom + .3) * j / 47
        edgeX[j] = width * Math.pow(Math.max(0, 1 - edgeY[j] / divisor), .72)
      }
      for (let y = 0; y < 60; y++) {
        const py = (y + .5) / 60
        const interiorWidth = py < bottom ? width * Math.pow(1 - py / divisor, .72) : 0
        for (let x = 0; x < 96; x++) {
          const px = Math.abs(((x + .5) / 96 - .5) * aspect)
          let nearest = Infinity
          for (let j = 0; j < 47; j++) {
            const dx = edgeX[j + 1] - edgeX[j]
            const dy = edgeY[j + 1] - edgeY[j]
            const length = dx * dx + dy * dy
            const along = length ? clamp(((px - edgeX[j]) * dx + (py - edgeY[j]) * dy) / length) : 0
            nearest = Math.min(nearest, (px - edgeX[j] - along * dx) ** 2 + (py - edgeY[j] - along * dy) ** 2)
          }
          const distance = Math.sqrt(nearest) * (py < bottom && px < interiorWidth ? -1 : 1) - .25
          const fill = 1 - smooth((distance + soft) / (2 * soft))
          const from = fill < .38 ? [255, 255, 255] : [210, 218, 255]
          const to = fill < .38 ? [210, 218, 255] : [143, 213, 241]
          const blend = smooth(fill < .38 ? fill / .38 : (fill - .38) / .62)
          const offset = (y * 96 + x) * 4
          for (let channel = 0; channel < 3; channel++) pixels.data[offset + channel] = from[channel] + (to[channel] - from[channel]) * blend
          pixels.data[offset + 3] = 255
        }
      }
      context.putImageData(pixels, 0, 0)
    }

    function tick(time: number) {
      // The low-resolution glow needs only 30 updates per second.
      if (time - previous >= 32) { draw(time); previous = time }
      if (!motion.matches && !document.hidden) frame = requestAnimationFrame(tick)
    }
    function restart() {
      cancelAnimationFrame(frame)
      if (motion.matches) draw(performance.now())
      else if (!document.hidden) frame = requestAnimationFrame(tick)
    }
    restart()
    window.addEventListener('resize', restart)
    window.addEventListener('scroll', restart, { passive: true })
    motion.addEventListener('change', restart)
    document.addEventListener('visibilitychange', restart)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', restart)
      window.removeEventListener('scroll', restart)
      motion.removeEventListener('change', restart)
      document.removeEventListener('visibilitychange', restart)
    }
  }, [home])
  return <div className="atmosphere" aria-hidden="true"><canvas ref={canvasRef} width={96} height={60} /></div>
}

export function RevealText({ text }: { text: string }) {
  return <span aria-label={text} className="reveal-text">
    <span aria-hidden="true">{text.split(' ').map((word, index) =>
      <span className="reveal-word" key={index}>{[...word].map((letter, letterIndex) =>
        <span key={letterIndex} style={{ '--delay': `${index * 100 + letterIndex * 25}ms` } as CSSProperties}>{letter}</span>)}{' '}</span>)}</span>
  </span>
}
