import { useState, useRef, useCallback, useEffect } from 'react'
import {
  X,
  Sparkles,
  GripVertical,
  Pin,
  PinOff,
} from 'lucide-react'
import { useReactFlow, useOnViewportChange } from 'reactflow'
import { getModel } from '../../../../utils/aiConstants'
import useStreamingResponse from '../../hooks/useStreamingResponse'
import { CopyButton, StreamingText } from './SharedAiComponents'

export default function NodeExplainPopover({ nodeLabel, nodeData, position, onClose, sql, boardType, wrapperRef, upstream, downstream }) {
  const { text, loading, stream } = useStreamingResponse()
  const reactFlowInstance = useReactFlow()
  const [pinned, setPinned] = useState(false)
  const outerRef = useRef(null)
  const innerRef = useRef(null)
  // Flow-space anchor — the popover's true position in the graph
  const flowPosRef = useRef(() => {
    const rect = wrapperRef.current?.getBoundingClientRect() || { left: 0, top: 0 }
    return reactFlowInstance.screenToFlowPosition({
      x: position.x + 50 + rect.left,
      y: position.y + rect.top,
    })
  })
  if (typeof flowPosRef.current === 'function') {
    flowPosRef.current = flowPosRef.current()
  }
  const pinnedRef = useRef(false)
  const posRef = useRef(position)
  const draggingRef = useRef(false)
  const dragStartRef = useRef({ x: 0, y: 0 })

  // Direct DOM update — no React re-render
  const applyPosition = useCallback((x, y, zoom) => {
    posRef.current = { x, y }
    if (outerRef.current) {
      outerRef.current.style.left = `${x}px`
      outerRef.current.style.top = `${y}px`
    }
    if (innerRef.current) {
      const z = pinnedRef.current ? 1 : zoom
      innerRef.current.style.transform = `scale(${z})`
    }
  }, [])

  useEffect(() => {
    stream('/ai/explain-node', { nodeLabel, sql, nodeData, upstream, downstream, model: getModel(boardType), boardType: boardType || '' })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Re-derive position and zoom on viewport pan/zoom — direct DOM, no setState
  useOnViewportChange({
    onChange: useCallback(() => {
      const zoom = reactFlowInstance.getZoom()
      if (pinnedRef.current) {
        // Only update scale
        if (innerRef.current) innerRef.current.style.transform = 'scale(1)'
        return
      }
      const fp = flowPosRef.current
      const sp = reactFlowInstance.flowToScreenPosition({ x: fp.x, y: fp.y })
      const rect = wrapperRef.current?.getBoundingClientRect() || { left: 0, top: 0 }
      applyPosition(sp.x - rect.left, sp.y - rect.top, zoom)
    }, [reactFlowInstance, wrapperRef, applyPosition]),
  })

  const displayName = nodeLabel.split('\n')[0]

  const handlePin = useCallback(() => {
    setPinned((prev) => {
      pinnedRef.current = !prev
      if (prev) {
        // Unpinning: convert current pos back to flow anchor
        const p = posRef.current
        const rect = wrapperRef.current?.getBoundingClientRect() || { left: 0, top: 0 }
        flowPosRef.current = reactFlowInstance.screenToFlowPosition({
          x: p.x + rect.left,
          y: p.y + rect.top,
        })
      }
      // Update scale immediately
      if (innerRef.current) {
        innerRef.current.style.transform = `scale(${!prev ? 1 : reactFlowInstance.getZoom()})`
      }
      return !prev
    })
  }, [reactFlowInstance, wrapperRef])

  const onDragPointerDown = useCallback((e) => {
    e.preventDefault()
    draggingRef.current = true
    dragStartRef.current = { x: e.clientX, y: e.clientY }
    const onPointerMove = (ev) => {
      if (!draggingRef.current) return
      const dx = ev.clientX - dragStartRef.current.x
      const dy = ev.clientY - dragStartRef.current.y
      dragStartRef.current = { x: ev.clientX, y: ev.clientY }
      if (!pinnedRef.current) {
        const zoom = reactFlowInstance.getZoom()
        flowPosRef.current = {
          x: flowPosRef.current.x + dx / zoom,
          y: flowPosRef.current.y + dy / zoom,
        }
        const sp = reactFlowInstance.flowToScreenPosition(flowPosRef.current)
        const rect = wrapperRef.current?.getBoundingClientRect() || { left: 0, top: 0 }
        applyPosition(sp.x - rect.left, sp.y - rect.top, zoom)
      } else {
        const p = posRef.current
        applyPosition(p.x + dx, p.y + dy, 1)
      }
    }
    const onPointerUp = () => {
      draggingRef.current = false
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }, [reactFlowInstance, wrapperRef, applyPosition])

  const initialZoom = reactFlowInstance.getZoom()

  return (
    <div
      ref={outerRef}
      className="absolute z-4"
      style={{ left: position.x + 50, top: position.y }}
    >
      <div
        ref={innerRef}
        className="rounded-xl overflow-hidden
          dark:bg-slate-800/95 bg-white/95
          border dark:border-slate-700/60 border-slate-300/70
          shadow-2xl shadow-slate-300/40 dark:shadow-2xl dark:shadow-black/30 backdrop-blur-xl animate-fade-in"
        style={{
          width: 320,
          transform: `scale(${initialZoom})`,
          transformOrigin: 'top left',
        }}
      >
        {/* Header — drag handle */}
        <div
          onPointerDown={onDragPointerDown}
          className="flex items-center justify-between px-3 py-2.5 cursor-grab active:cursor-grabbing
            border-b dark:border-slate-700/40 border-slate-200/80
            dark:bg-slate-800/50 bg-slate-50/50 select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <GripVertical size={12} className="shrink-0 dark:text-slate-600 text-slate-300" />
            <div className="shrink-0 w-5 h-5 rounded-md bg-linear-to-br from-brand-500/20 to-violet-500/20
              flex items-center justify-center">
              <Sparkles size={10} className="dark:text-brand-400 text-brand-500" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] dark:text-slate-500 text-slate-500 leading-none mb-0.5">Explaining</p>
              <p className="text-[11px] font-medium dark:text-slate-200 text-slate-700 truncate">{displayName}</p>
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              onClick={handlePin}
              onPointerDown={(e) => e.stopPropagation()}
              title={pinned ? 'Unpin from screen' : 'Pin to screen'}
              className={`shrink-0 p-1 rounded-md transition-colors
                ${pinned
                  ? 'dark:text-brand-400 text-brand-500 dark:bg-brand-500/15 bg-brand-50'
                  : 'dark:text-slate-500 text-slate-500 hover:dark:bg-slate-700 hover:bg-slate-200'
                }`}
            >
              {pinned ? <PinOff size={11} /> : <Pin size={11} />}
            </button>
            <button
              onClick={onClose}
              onPointerDown={(e) => e.stopPropagation()}
              className="shrink-0 p-1 rounded-md dark:text-slate-500 text-slate-500
                hover:dark:bg-slate-700 hover:bg-slate-200 transition-colors"
            >
              <X size={12} />
            </button>
          </div>
        </div>
        <div className={`px-3 py-2.5 text-sm dark:text-slate-300 text-slate-700 leading-[1.65] max-h-56 overflow-y-auto break-words overflow-wrap-anywhere
          ${loading ? 'bubble-shimmer bubble-glow' : ''}`}>
          <StreamingText text={text} loading={loading} />
        </div>
        {text && !loading && (
          <div className="px-3 py-1.5 border-t dark:border-slate-700/40 border-slate-200/80 flex justify-end">
            <CopyButton text={text} size={11} />
          </div>
        )}
      </div>
    </div>
  )
}
