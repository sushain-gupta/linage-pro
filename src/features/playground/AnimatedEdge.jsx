import { useRef, useEffect, useState, useMemo, useCallback } from 'react'
import { getBezierPath, getSmoothStepPath, EdgeLabelRenderer, useReactFlow } from 'reactflow'
import { useDispatch } from 'react-redux'
import { addEdgeBendPoint, updateEdgeBendPoint, removeEdgeBendPoint } from '../../store/playgroundSlice'

// Build an SVG path string through source → bendPoints → target
// The curve passes exactly through each bend point
function buildBendPath(sx, sy, tx, ty, bendPoints) {
  if (!bendPoints || bendPoints.length === 0) return null

  const pts = [{ x: sx, y: sy }, ...bendPoints, { x: tx, y: ty }]

  if (pts.length === 2) return `M ${pts[0].x},${pts[0].y} L ${pts[1].x},${pts[1].y}`

  let d = `M ${pts[0].x},${pts[0].y}`

  if (pts.length === 3) {
    // Single bend point — compute control point so curve passes through the bend point at t=0.5
    // C = 2*P - 0.5*S - 0.5*E
    const s = pts[0], p = pts[1], e = pts[2]
    const cx = 2 * p.x - 0.5 * s.x - 0.5 * e.x
    const cy = 2 * p.y - 0.5 * s.y - 0.5 * e.y
    d += ` Q ${cx},${cy} ${e.x},${e.y}`
    return d
  }

  // Multiple bend points — use line segments to each bend point for reliability
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i].x},${pts[i].y}`
  }

  return d
}

// Compute the label position (midpoint of the bend path)
function bendPathCenter(sx, sy, tx, ty, bendPoints) {
  const pts = [{ x: sx, y: sy }, ...bendPoints, { x: tx, y: ty }]
  const mid = Math.floor(pts.length / 2)
  if (pts.length % 2 === 1) return { x: pts[mid].x, y: pts[mid].y }
  return { x: (pts[mid - 1].x + pts[mid].x) / 2, y: (pts[mid - 1].y + pts[mid].y) / 2 }
}

export function AnimatedBezierEdge(props) {
  const bp = props.data?.bendPoints
  if (bp && bp.length > 0) {
    const edgePath = buildBendPath(props.sourceX, props.sourceY, props.targetX, props.targetY, bp)
    const center = bendPathCenter(props.sourceX, props.sourceY, props.targetX, props.targetY, bp)
    return <AnimatedEdgeInner {...props} edgePath={edgePath} labelX={center.x} labelY={center.y} />
  }
  const [edgePath, labelX, labelY] = getBezierPath(props)
  return <AnimatedEdgeInner {...props} edgePath={edgePath} labelX={labelX} labelY={labelY} />
}

export function AnimatedSmoothStepEdge(props) {
  const bp = props.data?.bendPoints
  if (bp && bp.length > 0) {
    const edgePath = buildBendPath(props.sourceX, props.sourceY, props.targetX, props.targetY, bp)
    const center = bendPathCenter(props.sourceX, props.sourceY, props.targetX, props.targetY, bp)
    return <AnimatedEdgeInner {...props} edgePath={edgePath} labelX={center.x} labelY={center.y} />
  }
  const [edgePath, labelX, labelY] = getSmoothStepPath(props)
  return <AnimatedEdgeInner {...props} edgePath={edgePath} labelX={labelX} labelY={labelY} />
}

const MIN_DUR = 3   // seconds — floor for short edges
const MAX_DUR = 6   // seconds — ceiling for long edges
const SHORT = 100   // path length considered "short"
const LONG = 600    // path length considered "long"

function AnimatedEdgeInner({
  id,
  edgePath,
  style = {},
  markerEnd,
  data,
  label,
  labelStyle,
  labelBgStyle,
  labelBgPadding,
  labelBgBorderRadius,
  labelX,
  labelY,
  selected,
  sourceX,
  sourceY,
  targetX,
  targetY,
}) {
  const sourceColor = data?.sourceColor || '#3b82f6'
  const animate = data?.animate
  const isFkEdge = data?.isFkEdge
  const isLineageEdge = data?.isLineageEdge
  const onNav = data?.onNav
  const bendPoints = data?.bendPoints || []
  const pathRef = useRef(null)
  const [dur, setDur] = useState('2s')
  const [pathLen, setPathLen] = useState(0)
  const dispatch = useDispatch()
  const reactFlowInstance = useReactFlow()
  const dragRef = useRef(null) // tracks in-progress bend point drag

  useEffect(() => {
    if (pathRef.current) {
      const len = pathRef.current.getTotalLength()
      setPathLen(len)
      // Short edges → slow (MIN_DUR), long edges → fast-ish (MAX_DUR)
      const t = Math.min(Math.max((len - SHORT) / (LONG - SHORT), 0), 1)
      setDur(`${MIN_DUR + t * (MAX_DUR - MIN_DUR)}s`)
    }
  }, [edgePath])

  // Compute single arrow position along the path
  const navArrow = useMemo(() => {
    if (!isLineageEdge || !onNav || !pathRef.current || pathLen === 0) {
      return null
    }
    const p = pathRef.current
    // Place arrow near the source end of the edge (close to where it originates)
    const along = 0.15
    const pt = p.getPointAtLength(pathLen * along)

    // Compute angle from path tangent (sample a small delta)
    const pt2 = p.getPointAtLength(Math.min(pathLen * along + 2, pathLen))
    const angle = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * (180 / Math.PI)

    // Arrow always points in the flow direction (source → target)
    return { x: pt.x, y: pt.y, angle }
  }, [isLineageEdge, onNav, pathLen, edgePath])

  const padX = labelBgPadding?.[1] ?? 6
  const padY = labelBgPadding?.[0] ?? 4

  // FK edge styling: dashed blue stroke
  const fkStyle = isFkEdge ? {
    stroke: '#3b82f6',
    strokeWidth: 2,
    strokeDasharray: '6 3',
    opacity: 0.85,
  } : {}

  // --- Bend point drag handlers ---
  const handleBendPointerDown = useCallback((e, index) => {
    e.stopPropagation()
    e.preventDefault()
    dragRef.current = { index, edgeId: id }

    const onPointerMove = (ev) => {
      if (!dragRef.current) return
      const pos = reactFlowInstance.screenToFlowPosition({ x: ev.clientX, y: ev.clientY })
      dispatch(updateEdgeBendPoint({ edgeId: id, index: dragRef.current.index, point: pos }))
    }

    const onPointerUp = () => {
      dragRef.current = null
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }, [id, dispatch, reactFlowInstance])

  // Dragging the virtual midpoint handle creates a real bend point then drags it
  const handleMidpointPointerDown = useCallback((e) => {
    e.stopPropagation()
    e.preventDefault()
    const midpoint = { x: (sourceX + targetX) / 2, y: (sourceY + targetY) / 2 }
    dispatch(addEdgeBendPoint({ edgeId: id, point: midpoint, index: 0 }))
    dragRef.current = { index: 0, edgeId: id }

    const onPointerMove = (ev) => {
      if (!dragRef.current) return
      const pos = reactFlowInstance.screenToFlowPosition({ x: ev.clientX, y: ev.clientY })
      dispatch(updateEdgeBendPoint({ edgeId: id, index: 0, point: pos }))
    }

    const onPointerUp = () => {
      dragRef.current = null
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }, [id, sourceX, sourceY, targetX, targetY, dispatch, reactFlowInstance])

  const handleBendDoubleClick = useCallback((e, index) => {
    e.stopPropagation()
    dispatch(removeEdgeBendPoint({ edgeId: id, index }))
  }, [id, dispatch])

  return (
    <>
      <g>
        {/* Invisible wider path for easier interaction */}
        <path
          d={edgePath}
          fill="none"
          stroke="transparent"
          strokeWidth={20}
          pointerEvents="stroke"
          className="react-flow__edge-interaction"
        />

        <path
          id={id}
          className="react-flow__edge-path"
          d={edgePath}
          style={{ ...style, ...fkStyle }}
          markerEnd={markerEnd}
          fill="none"
        />

        <path
          ref={pathRef}
          d={edgePath}
          fill="none"
          stroke="none"
        />

        {animate && (
          <circle
            r={4}
            fill={sourceColor}
            filter={`drop-shadow(0 0 4px ${sourceColor})`}
          >
            <animateMotion
              dur={dur}
              repeatCount="indefinite"
              path={edgePath}
              calcMode="spline"
              keyTimes="0;1"
              keySplines="0.4 0 0.6 1"
            />
            <animate
              attributeName="opacity"
              values="0;0.9;0.9;0"
              keyTimes="0;0.1;0.9;1"
              dur={dur}
              repeatCount="indefinite"
            />
          </circle>
        )}
      </g>

      {(label || isFkEdge) && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'none',
              fontSize: labelStyle?.fontSize ?? 10,
              fontFamily: labelStyle?.fontFamily ?? 'ui-monospace, monospace',
              fontWeight: labelStyle?.fontWeight ?? 600,
              color: isFkEdge && !label ? '#3b82f6' : (labelStyle?.fill ?? '#64748b'),
              background: labelBgStyle?.fill ?? '#ffffff',
              opacity: labelBgStyle?.fillOpacity ?? 0.9,
              padding: `${padY}px ${padX}px`,
              borderRadius: labelBgBorderRadius ?? 4,
            }}
          >
            {label || (isFkEdge ? 'FK' : '')}
          </div>
        </EdgeLabelRenderer>
      )}

      {/* Navigation chevron on lineage/preview edges */}
      {isLineageEdge && navArrow && onNav && (
        <EdgeLabelRenderer>
          <button
            onClick={(e) => { e.stopPropagation(); onNav() }}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${navArrow.x}px, ${navArrow.y}px) rotate(${navArrow.angle}deg)`,
              pointerEvents: 'all',
              background: 'rgba(15, 23, 42, 0.85)',
              border: `2px solid ${sourceColor}`,
              borderRadius: '50%',
              cursor: 'pointer',
              padding: 4,
              lineHeight: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 28,
              height: 28,
              zIndex: 10,
            }}
            title="Navigate"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={sourceColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 3px ${sourceColor}80)` }}>
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </EdgeLabelRenderer>
      )}

      {/* Draggable bend point handles */}
      <EdgeLabelRenderer>
        {bendPoints.length === 0 ? (
          // Virtual midpoint handle — drag to create a bend point
          <div
            onPointerDown={handleMidpointPointerDown}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: '#6366f1',
              border: '2px solid #fff',
              cursor: 'grab',
              pointerEvents: 'all',
              boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
              opacity: 0.7,
              transition: 'opacity 0.15s, transform 0.15s',
              zIndex: 10,
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = 1; e.currentTarget.style.transform = `translate(-50%, -50%) translate(${labelX}px, ${labelY}px) scale(1.3)` }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = 0.7; e.currentTarget.style.transform = `translate(-50%, -50%) translate(${labelX}px, ${labelY}px) scale(1)` }}
            title="Drag to bend"
          />
        ) : (
          bendPoints.map((bp, i) => (
            <div
              key={i}
              onPointerDown={(e) => handleBendPointerDown(e, i)}
              onDoubleClick={(e) => handleBendDoubleClick(e, i)}
              style={{
                position: 'absolute',
                transform: `translate(-50%, -50%) translate(${bp.x}px, ${bp.y}px)`,
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: selected ? '#6366f1' : '#94a3b8',
                border: '2px solid #fff',
                cursor: 'grab',
                pointerEvents: 'all',
                boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                zIndex: 10,
              }}
              title="Drag to move, double-click to remove"
            />
          ))
        )}
      </EdgeLabelRenderer>
    </>
  )
}
