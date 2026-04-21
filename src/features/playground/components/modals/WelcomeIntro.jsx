import { useRef, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'

/* ── 2D Canvas network background ──────────────────────────────── */
const COLORS = ['#3b82f6', '#8b5cf6', '#06b6d4', '#f59e0b', '#10b981', '#ef4444', '#ec4899']
const NODE_COUNT = 35
const EDGE_DISTANCE = 180

function NetworkBackground() {
  const canvasRef = useRef(null)
  const nodesRef = useRef(null)
  const rafRef = useRef(null)

  const initNodes = useCallback((w, h) => {
    const nodes = []
    for (let i = 0; i < NODE_COUNT; i++) {
      nodes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        r: 2 + Math.random() * 4,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      })
    }
    return nodes
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let w = 0
    let h = 0

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      w = canvas.parentElement.clientWidth
      h = canvas.parentElement.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (!nodesRef.current) nodesRef.current = initNodes(w, h)
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas.parentElement)

    const draw = () => {
      const nodes = nodesRef.current
      if (!nodes) return
      ctx.clearRect(0, 0, w, h)

      // Move nodes
      for (const n of nodes) {
        n.x += n.vx
        n.y += n.vy
        if (n.x < 0 || n.x > w) n.vx *= -1
        if (n.y < 0 || n.y > h) n.vy *= -1
        n.x = Math.max(0, Math.min(w, n.x))
        n.y = Math.max(0, Math.min(h, n.y))
      }

      // Draw edges
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x
          const dy = nodes[i].y - nodes[j].y
          const dist = Math.sqrt(dx * dx + dy * dy)
          if (dist < EDGE_DISTANCE) {
            const alpha = (1 - dist / EDGE_DISTANCE) * 0.25
            ctx.beginPath()
            ctx.moveTo(nodes[i].x, nodes[i].y)
            ctx.lineTo(nodes[j].x, nodes[j].y)
            ctx.strokeStyle = `rgba(100, 116, 139, ${alpha})`
            ctx.lineWidth = 1
            ctx.stroke()
          }
        }
      }

      // Draw nodes
      ctx.shadowColor = 'transparent'
      for (const n of nodes) {
        // Glow
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r + 4, 0, Math.PI * 2)
        const glow = ctx.createRadialGradient(n.x, n.y, n.r, n.x, n.y, n.r + 4)
        glow.addColorStop(0, n.color + '40')
        glow.addColorStop(1, 'transparent')
        ctx.fillStyle = glow
        ctx.fill()

        // Node circle
        ctx.beginPath()
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2)
        ctx.fillStyle = n.color
        ctx.fill()
      }

      rafRef.current = requestAnimationFrame(draw)
    }

    rafRef.current = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(rafRef.current)
      ro.disconnect()
    }
  }, [initNodes])

  return <canvas ref={canvasRef} className="absolute inset-0" />
}

/* ── Main WelcomeIntro component ─────────────────────────────── */
export default function WelcomeIntro({ onStartTour, onSkip }) {
  return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.6 }}
        className="fixed inset-0 z-[200] flex items-center justify-center"
      >
        {/* Network canvas background */}
        <div className="absolute inset-0 bg-slate-950 pointer-events-none">
          <NetworkBackground />
        </div>

        {/* Dark gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/60 to-slate-950/80 pointer-events-none" />

        {/* Content */}
        <div className="relative z-10 text-center px-6 max-w-lg">
          {/* Logo mark */}
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ duration: 0.8, type: 'spring', stiffness: 120 }}
            className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700
              flex items-center justify-center shadow-2xl shadow-brand-500/30"
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="6" y1="3" x2="6" y2="15" /><circle cx="18" cy="6" r="3" /><circle cx="6" cy="18" r="3" />
              <path d="M18 9a9 9 0 0 1-9 9" />
            </svg>
          </motion.div>

          {/* Title */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="text-4xl font-bold text-white mb-3 tracking-tight"
          >
            Welcome to{' '}
            <span className="bg-gradient-to-r from-brand-400 to-brand-300 bg-clip-text text-transparent">
              Lineage Pro
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.6 }}
            className="text-slate-500 dark:text-slate-400 text-base mb-10 leading-relaxed"
          >
            Build, visualize, and trace data lineage with AI-powered tools.
            <br />
            Let us show you around.
          </motion.p>

          {/* Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 0.5 }}
            className="flex flex-col items-center gap-3"
          >
            {/* Start Tour button with pulse ring */}
            <button
              onClick={onStartTour}
              className="relative px-8 py-3 rounded-2xl text-sm font-semibold text-white
                bg-gradient-to-r from-brand-500 to-brand-600
                hover:from-brand-600 hover:to-brand-700
                shadow-xl shadow-brand-500/30
                transition-all duration-200 cursor-pointer group"
            >
              <span className="absolute inset-0 rounded-2xl animate-ping bg-brand-500/20 pointer-events-none" />
              <span className="relative flex items-center gap-2">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                Take the Tour
              </span>
            </button>

            <button
              onClick={onSkip}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors cursor-pointer py-2"
            >
              Skip, I'll explore on my own
            </button>
          </motion.div>
        </div>
      </motion.div>
  )
}
