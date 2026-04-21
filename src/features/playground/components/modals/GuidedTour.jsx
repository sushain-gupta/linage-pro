import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useReactFlow } from 'reactflow'
import { TOUR_STEPS } from '../../../../config/tourSteps'

/** Return the list of step indices that are actually visible (non-conditional or target exists in DOM). */
function getVisibleSteps() {
  return TOUR_STEPS.map((s, i) => ({ ...s, _index: i }))
    .filter((s) => !s.conditional || document.querySelector(s.target))
    .map((s) => s._index)
}

/** Find the next visible step index forward from `from` (exclusive). Returns -1 if none. */
function nextVisibleStep(visibleIndices, from) {
  for (const idx of visibleIndices) {
    if (idx > from) return idx
  }
  return -1
}

/** Find the previous visible step index backward from `from` (exclusive). Returns -1 if none. */
function prevVisibleStep(visibleIndices, from) {
  for (let i = visibleIndices.length - 1; i >= 0; i--) {
    if (visibleIndices[i] < from) return visibleIndices[i]
  }
  return -1
}

/** Calculate popover position relative to the target element */
function getPopoverPos(rect, placement, wide) {
  const popW = wide ? 400 : 340
  if (!rect || placement === 'center') {
    return { top: 0, left: 0, right: 0, bottom: 0, margin: 'auto', width: 'fit-content', height: 'fit-content' }
  }
  const pad = 16
  const popH = 200

  switch (placement) {
    case 'top': {
      const cx = rect.left + rect.width / 2
      let left = cx - popW / 2
      left = Math.max(pad, Math.min(left, window.innerWidth - popW - pad))
      // If not enough room above, flip to below the target
      if (rect.top - popH - pad < pad) {
        return { top: `${rect.bottom + pad}px`, left: `${left}px` }
      }
      return { top: `${rect.top - popH - pad}px`, left: `${left}px` }
    }
    case 'bottom': {
      const cx = rect.left + rect.width / 2
      let left = cx - popW / 2
      left = Math.max(pad, Math.min(left, window.innerWidth - popW - pad))
      return { top: `${rect.bottom + pad}px`, left: `${left}px` }
    }
    case 'left': {
      const left = Math.max(pad, rect.left - popW - pad)
      const cy = rect.top + rect.height / 2
      const top = Math.max(pad, cy - popH / 2)
      return { top: `${top}px`, left: `${left}px` }
    }
    case 'right': {
      const left = rect.right + pad
      const cy = rect.top + rect.height / 2
      const top = Math.max(pad, cy - popH / 2)
      return { top: `${top}px`, left: `${left}px` }
    }
    default:
      return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
  }
}

/* ── Inline SVG icons (matching lucide style used in real popover) ── */
const IconGripVertical = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/>
    <circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>
  </svg>
)
const IconSparkles = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
    <path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>
  </svg>
)
const IconPin = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" x2="12" y1="17" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>
  </svg>
)
const IconX = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
  </svg>
)
const IconCopy = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
  </svg>
)

const MOCK_EXPLANATIONS = {
  sql: {
    label: 'users_table',
    text: `**users_table** is the primary source of user account data in this lineage.

It stores authentication credentials, profile information, and account status. Downstream nodes reference it for:

- **User joins** — matching user IDs to activity logs
- **Auth checks** — validating session tokens against stored hashes
- **Profile enrichment** — combining with external metadata`,
  },
  airflow: {
    label: 'extract_users',
    text: `**extract_users** is a PythonOperator task that pulls raw user records from the source API.

It runs daily and feeds into the transformation layer. Key dependencies:

- **Upstream** — triggered after the DAG's start task
- **Downstream** — feeds transform_users and load_users tasks
- **Retries** — configured for transient API failures`,
  },
  task: {
    label: 'Q3 Revenue Report',
    text: `**Q3 Revenue Report** is a finance deliverable owned by Sarah, due at the end of the quarter.

It depends on upstream tasks and feeds into leadership reviews. Key relationships:

- **Blocked by** — Sales Data Cleanup and Expense Reconciliation
- **Feeds into** — Board Review Deck and Annual Forecast
- **Assigned to** — Sarah (Finance) with sign-off from the VP of Finance`,
  },
}

/* ── Mock explain popover — exact replica of NodeExplainPopover ── */
function MockExplainPopover({ position, boardType }) {
  const mock = MOCK_EXPLANATIONS[boardType] || MOCK_EXPLANATIONS.task
  const [displayText, setDisplayText] = useState('')
  const [streaming, setStreaming] = useState(true)
  const indexRef = useRef(0)
  const outerRef = useRef(null)
  const draggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0 })

  // Simulate streaming text character by character
  useEffect(() => {
    const interval = setInterval(() => {
      indexRef.current += 3
      if (indexRef.current >= mock.text.length) {
        indexRef.current = mock.text.length
        setDisplayText(mock.text)
        setStreaming(false)
        clearInterval(interval)
      } else {
        setDisplayText(mock.text.slice(0, indexRef.current))
      }
    }, 16)
    return () => clearInterval(interval)
  }, [mock.text])

  // Manual drag via header grip — matches real popover pattern
  const onDragPointerDown = useCallback((e) => {
    e.preventDefault()
    e.stopPropagation()
    draggingRef.current = true
    dragStartRef.current = { x: e.clientX, y: e.clientY }
    const onPointerMove = (ev) => {
      if (!draggingRef.current) return
      const dx = ev.clientX - dragStartRef.current.x
      const dy = ev.clientY - dragStartRef.current.y
      dragStartRef.current = { x: ev.clientX, y: ev.clientY }
      if (outerRef.current) {
        const cur = outerRef.current.getBoundingClientRect()
        outerRef.current.style.top = `${cur.top + dy}px`
        outerRef.current.style.left = `${cur.left + dx}px`
      }
    }
    const onPointerUp = () => {
      draggingRef.current = false
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }, [])

  if (!position) return null

  return (
    <motion.div
      ref={outerRef}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ duration: 0.2 }}
      className="fixed z-160 pointer-events-auto"
      style={{ top: position.y, left: position.x + 50, width: 320 }}
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="rounded-xl overflow-hidden
        dark:bg-slate-800/95 bg-white/95
        border dark:border-slate-700/60 border-slate-200
        shadow-2xl backdrop-blur-xl">

        {/* Header — drag handle (matches real popover) */}
        <div
          onPointerDown={onDragPointerDown}
          className="flex items-center justify-between px-3 py-2.5 cursor-grab active:cursor-grabbing
            border-b dark:border-slate-700/40 border-slate-200/80
            dark:bg-slate-800/50 bg-slate-50/50 select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="shrink-0 dark:text-slate-600 text-slate-300">
              <IconGripVertical />
            </span>
            <div className="shrink-0 w-5 h-5 rounded-md
              bg-linear-to-br from-brand-500/20 to-violet-500/20
              flex items-center justify-center">
              <span className="dark:text-brand-400 text-brand-500">
                <IconSparkles />
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] dark:text-slate-500 text-slate-500 leading-none mb-0.5">
                Explaining
              </p>
              <p className="text-[11px] font-medium dark:text-slate-200 text-slate-700 truncate">
                {mock.label}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <span className="shrink-0 p-1 rounded-md dark:text-slate-500 text-slate-500">
              <IconPin />
            </span>
            <span className="shrink-0 p-1 rounded-md dark:text-slate-500 text-slate-500">
              <IconX />
            </span>
          </div>
        </div>

        {/* Body — streaming text */}
        <div className="px-3 py-2.5 text-xs dark:text-slate-300 text-slate-700 leading-[1.65] max-h-56 overflow-y-auto">
          <div className="whitespace-pre-wrap">
            {displayText.split('**').map((part, i) =>
              i % 2 === 1
                ? <span key={i} className="font-semibold dark:text-slate-100 text-slate-800">{part}</span>
                : <span key={i}>{part}</span>
            )}
            {streaming && (
              <span className="inline-block w-[6px] h-[14px] ml-0.5 align-middle bg-brand-500/80 animate-pulse rounded-sm" />
            )}
          </div>
        </div>

        {/* Footer — copy button (shown after streaming finishes) */}
        {!streaming && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="px-3 py-1.5 border-t dark:border-slate-700/40 border-slate-200/80 flex justify-end"
          >
            <span className="flex items-center gap-1 text-[10px] dark:text-slate-500 text-slate-500">
              <IconCopy />
              Copy
            </span>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}

/* ── Closing screen — welcome message with docs link and start button ── */
function ClosingScreen({ onDone }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.15, ease: 'easeOut' }}
        className="text-center max-w-md px-8"
      >
        {/* Logo mark */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.4, delay: 0.3, type: 'spring', stiffness: 200 }}
          className="mx-auto mb-6 w-16 h-16 rounded-2xl bg-linear-to-br from-brand-500 to-brand-700
            flex items-center justify-center shadow-2xl shadow-brand-500/30"
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="6" x2="6" y1="3" y2="15" /><circle cx="18" cy="6" r="3" /><circle cx="6" cy="18" r="3" />
            <path d="M18 9a9 9 0 0 1-9 9" />
          </svg>
        </motion.div>

        <h1 className="text-2xl font-bold text-white mb-2">
          Welcome to Lineage Pro
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-6">
          You're all set to build, visualize, and export data lineage graphs.
          Check out the{' '}
          <a
            href="/docs"
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-400 hover:text-brand-300 underline underline-offset-2 transition-colors"
          >
            documentation
          </a>
          {' '}for guides, keyboard shortcuts, and advanced features.
        </p>

        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          onClick={onDone}
          className="px-8 py-2.5 rounded-xl text-sm font-semibold text-white
            bg-linear-to-r from-brand-500 to-brand-600
            hover:from-brand-600 hover:to-brand-700
            shadow-lg shadow-brand-500/25
            transition-all duration-150 cursor-pointer"
        >
          Start Building
        </motion.button>
      </motion.div>
    </motion.div>
  )
}

export default function GuidedTour({ onFinish, onSpawnDemoNode, onClearCanvas, boardType }) {
  const [step, setStep] = useState(0)
  const [targetRect, setTargetRect] = useState(null)
  const [showMockPopover, setShowMockPopover] = useState(false)
  const [mockPopoverPos, setMockPopoverPos] = useState(null)
  const [exiting, setExiting] = useState(false)
  const rafRef = useRef(null)
  const demoSpawnedRef = useRef(false)
  const reactFlowInstance = useReactFlow()
  const visibleRef = useRef(getVisibleSteps())

  // Recompute visible steps whenever the step changes (targets may appear/disappear)
  useEffect(() => {
    visibleRef.current = getVisibleSteps()
  }, [step])

  const currentStep = TOUR_STEPS[step]
  const visible = visibleRef.current
  const visiblePos = visible.indexOf(step)
  const totalVisible = visible.length
  const isLast = step === visible[visible.length - 1]
  const isFirst = step === visible[0]
  const isRightClick = currentStep.id === 'right-click'
  const isShortcuts = currentStep.id === 'shortcuts'

  // Next is blocked on the right-click step until user right-clicks
  const nextBlocked = isRightClick && !showMockPopover

  // Spawn demo node when entering the right-click step
  useEffect(() => {
    if (isRightClick && !demoSpawnedRef.current) {
      demoSpawnedRef.current = true
      onSpawnDemoNode?.()
      // Zoom out so the node isn't too large
      setTimeout(() => {
        reactFlowInstance.setViewport({ x: 200, y: 100, zoom: 0.85 }, { duration: 300 })
      }, 50)
    }
  }, [isRightClick, onSpawnDemoNode, reactFlowInstance])

  // Lift the spotlighted target (and any stacking-context ancestors) above the overlay
  useEffect(() => {
    if (!targetRect || !currentStep.target) return
    const el = document.querySelector(currentStep.target)
    if (!el) return
    const rect = el.getBoundingClientRect()
    // Skip large containers (canvas) — they'd cover the tour popover
    if (rect.width > 600 || rect.height > 600) return

    // Collect elements whose z-index we need to lift: the target + any
    // fixed/absolute/sticky ancestors that create stacking contexts and
    // would otherwise trap the target beneath the overlay.
    const restoreFns = []

    // Lift the target itself
    const prevZ = el.style.zIndex
    const computed = window.getComputedStyle(el)
    const wasStatic = computed.position === 'static'
    if (wasStatic) el.style.position = 'relative'
    el.style.zIndex = '210'
    restoreFns.push(() => {
      if (wasStatic) el.style.position = ''
      el.style.zIndex = prevZ
    })

    // Walk up and lift any fixed/absolute/sticky ancestors that form stacking contexts
    let parent = el.parentElement
    while (parent && parent !== document.body) {
      const parentStyle = window.getComputedStyle(parent)
      const pos = parentStyle.position
      if (pos === 'fixed' || pos === 'absolute' || pos === 'sticky') {
        const prevParentZ = parent.style.zIndex
        parent.style.zIndex = '205'
        const p = parent // capture for closure
        restoreFns.push(() => { p.style.zIndex = prevParentZ })
      }
      parent = parent.parentElement
    }

    return () => restoreFns.forEach((fn) => fn())
  }, [targetRect, currentStep.target])

  // During the right-click step, no need to lift canvas — we remove the overlay entirely

  // During the right-click step, lift the canvas above the overlay so the node is fully visible
  // through the spotlight cutout. The tour popover renders in a separate higher-z portal.
  useEffect(() => {
    if (!isRightClick) return
    const canvas = document.querySelector('[data-tour="canvas"]')
    if (!canvas) return
    const prevZ = canvas.style.zIndex
    const prevPos = canvas.style.position
    canvas.style.zIndex = '155'
    canvas.style.position = 'relative'
    return () => {
      canvas.style.zIndex = prevZ
      canvas.style.position = prevPos
    }
  }, [isRightClick])
  // Listen for right-click on the demo node during the interactive step
  useEffect(() => {
    if (!isRightClick) return
    const handler = (e) => {
      const demoNode = document.querySelector('[data-tour="tour-demo-node"]')
      if (demoNode && (demoNode === e.target || demoNode.contains(e.target))) {
        e.preventDefault()
        e.stopPropagation()
        const rect = demoNode.getBoundingClientRect()
        setMockPopoverPos({ x: rect.right + 12, y: rect.top })
        setShowMockPopover(true)
      }
    }
    window.addEventListener('contextmenu', handler, true)
    return () => window.removeEventListener('contextmenu', handler, true)
  }, [isRightClick])

  // Track target element position
  const updateRect = useCallback(() => {
    if (!currentStep.target) {
      setTargetRect(null)
      return
    }
    const el = document.querySelector(currentStep.target)
    if (el) {
      setTargetRect(el.getBoundingClientRect())
    } else {
      setTargetRect(null)
    }
    rafRef.current = requestAnimationFrame(updateRect)
  }, [currentStep])

  useEffect(() => {
    updateRect()
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [updateRect])

  // Reset mock popover when leaving the right-click step
  useEffect(() => {
    if (!isRightClick) {
      setShowMockPopover(false)
      setMockPopoverPos(null)
    }
  }, [isRightClick])

  const handleFinish = useCallback(() => {
    setExiting(true)
  }, [])

  const handleExitDone = useCallback(() => {
    onFinish()
  }, [onFinish])

  const handleNext = useCallback(() => {
    if (nextBlocked) return
    if (isLast) handleFinish()
    else {
      const next = nextVisibleStep(visibleRef.current, step)
      if (next !== -1) setStep(next)
      else handleFinish()
    }
  }, [nextBlocked, isLast, handleFinish, step])

  // Keyboard navigation
  useEffect(() => {
    const handler = (e) => {
      if (exiting) return
      if (e.key === 'Escape') { handleFinish(); return }
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault()
        if (nextBlocked) return
        if (isLast) handleFinish()
        else {
          const next = nextVisibleStep(visibleRef.current, step)
          if (next !== -1) setStep(next)
          else handleFinish()
        }
      }
      if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault()
        const prev = prevVisibleStep(visibleRef.current, step)
        if (prev !== -1) setStep(prev)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [isLast, isFirst, exiting, handleFinish, nextBlocked, step])

  if (exiting) {
    return createPortal(<ClosingScreen onDone={handleExitDone} />, document.body)
  }

  const spotlightPad = 12
  const hasSpotlight = targetRect !== null

  // Clip path to cut out the spotlight area
  const clipPath = hasSpotlight
    ? `polygon(
        0% 0%, 0% 100%, 100% 100%, 100% 0%, 0% 0%,
        ${targetRect.left - spotlightPad}px ${targetRect.top - spotlightPad}px,
        ${targetRect.left - spotlightPad}px ${targetRect.bottom + spotlightPad}px,
        ${targetRect.right + spotlightPad}px ${targetRect.bottom + spotlightPad}px,
        ${targetRect.right + spotlightPad}px ${targetRect.top - spotlightPad}px,
        ${targetRect.left - spotlightPad}px ${targetRect.top - spotlightPad}px
      )`
    : undefined

  const popoverStyle = getPopoverPos(targetRect, currentStep.placement, isShortcuts)

  // Popover + mock popover content (shared between both rendering modes)
  const popoverContent = (
    <>
      {/* Mock explain popover for right-click demo */}
      <AnimatePresence>
        {showMockPopover && <MockExplainPopover position={mockPopoverPos} boardType={boardType} />}
      </AnimatePresence>

      {/* Popover card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.97 }}
          transition={{ duration: 0.25 }}
          className={`absolute pointer-events-auto ${isShortcuts ? 'w-[400px]' : 'w-[340px]'}`}
          style={popoverStyle}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="rounded-2xl overflow-hidden
            bg-white/95 dark:bg-slate-900/95
            border border-slate-200 dark:border-slate-700
            shadow-2xl backdrop-blur-xl">

            {/* Progress bar */}
            <div className="h-1 bg-slate-100 dark:bg-slate-800">
              <motion.div
                className="h-full bg-linear-to-r from-brand-500 to-brand-400"
                initial={{ width: 0 }}
                animate={{ width: `${((visiblePos + 1) / totalVisible) * 100}%` }}
                transition={{ duration: 0.4, ease: 'easeOut' }}
              />
            </div>

            <div className="px-5 pt-4 pb-4">
              {/* Icon + title */}
              <div className="flex items-center gap-2.5 mb-2">
                <span className="text-xl">{currentStep.icon}</span>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {currentStep.title}
                </h3>
                <span className="ml-auto text-[10px] font-mono text-slate-400 dark:text-slate-500">
                  {visiblePos + 1}/{totalVisible}
                </span>
              </div>

              {/* Description */}
              {currentStep.description && (
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 mb-4">
                  {currentStep.description}
                </p>
              )}

              {/* Right-click success hint */}
              {isRightClick && showMockPopover && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-[11px] text-brand-500 font-medium mb-3"
                >
                  Nice! That's how AI explains nodes in context.
                </motion.p>
              )}

              {/* Shortcuts list (single column, bigger text) */}
              {currentStep.shortcuts && (
                <div className="flex flex-col gap-2 mb-4">
                  {currentStep.shortcuts.map(([keys, desc], i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="min-w-[140px] flex items-center gap-1 shrink-0">
                        {keys.map((k, j) =>
                          k === '/' ? (
                            <span key={j} className="text-[11px] text-slate-400 dark:text-slate-500 mx-0.5">/</span>
                          ) : (
                            <kbd key={j} className="px-2 py-1 rounded text-[11px] font-medium text-center
                              bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300
                              border border-slate-200 dark:border-slate-700">
                              {k}
                            </kbd>
                          )
                        )}
                      </div>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{desc}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Buttons */}
              <div className="flex items-center justify-between">
                <button
                  onClick={handleFinish}
                  className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300
                    transition-colors cursor-pointer"
                >
                  Skip tour
                </button>
                <div className="flex items-center gap-2">
                  {!isFirst && (
                    <button
                      onClick={() => {
                        const prev = prevVisibleStep(visibleRef.current, step)
                        if (prev !== -1) setStep(prev)
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium
                        text-slate-500 dark:text-slate-400
                        hover:bg-slate-100 dark:hover:bg-slate-800
                        transition-colors cursor-pointer"
                    >
                      Back
                    </button>
                  )}
                  <button
                    onClick={handleNext}
                    disabled={nextBlocked}
                    className={`px-4 py-1.5 rounded-lg text-xs font-semibold text-white
                      shadow-md shadow-brand-500/20
                      transition-all duration-150
                      ${nextBlocked
                        ? 'bg-slate-300 dark:bg-slate-700 cursor-not-allowed shadow-none opacity-50'
                        : 'bg-linear-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 cursor-pointer'
                      }`}
                  >
                    {isLast ? 'Finish' : 'Next'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  )

  // During right-click step: canvas is at z-155, so overlay stays at z-150 (beneath canvas,
  // dims everything except spotlight cutout area where canvas shows through), and popovers
  // render in a separate z-[200] portal above the canvas.
  if (isRightClick) {
    return (
      <>
        {createPortal(
          <div className="fixed inset-0 z-[200] pointer-events-none">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="absolute inset-0 bg-black/50 pointer-events-none"
              style={hasSpotlight ? { clipPath } : {}}
            />
            {hasSpotlight && (
              <motion.div
                layoutId="spotlight-ring"
                transition={{ type: 'spring', stiffness: 200, damping: 25 }}
                className="absolute rounded-xl pointer-events-none"
                style={{
                  top: targetRect.top - spotlightPad,
                  left: targetRect.left - spotlightPad,
                  width: targetRect.width + spotlightPad * 2,
                  height: targetRect.height + spotlightPad * 2,
                  boxShadow: '0 0 0 2px rgba(99,102,241,0.5), 0 0 20px 4px rgba(99,102,241,0.15)',
                }}
              />
            )}
          </div>,
          document.body,
        )}
        {createPortal(
          <div className="fixed inset-0 z-[250] pointer-events-none">
            {popoverContent}
          </div>,
          document.body,
        )}
      </>
    )
  }

  return (
    <>
      {createPortal(
        <div className="fixed inset-0 z-[200]">
          {/* Overlay with spotlight cutout */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0 bg-black/50"
            style={{
              ...(hasSpotlight ? { clipPath } : {}),
              pointerEvents: 'auto',
            }}
            onClick={handleFinish}
          />
        </div>,
        document.body,
      )}
      {createPortal(
        <div className="fixed inset-0 z-[250] pointer-events-none">
          {/* Spotlight ring glow */}
          {hasSpotlight && (
            <motion.div
              layoutId="spotlight-ring"
              transition={{ type: 'spring', stiffness: 200, damping: 25 }}
              className="absolute rounded-xl pointer-events-none"
              style={{
                top: targetRect.top - spotlightPad,
                left: targetRect.left - spotlightPad,
                width: targetRect.width + spotlightPad * 2,
                height: targetRect.height + spotlightPad * 2,
                boxShadow: '0 0 0 2px rgba(99,102,241,0.5), 0 0 20px 4px rgba(99,102,241,0.15)',
              }}
            />
          )}

          {popoverContent}
        </div>,
        document.body,
      )}
    </>
  )
}
