import { useMemo, useCallback, useState, useEffect, useRef } from 'react'
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useReactFlow,
} from 'reactflow'
import 'reactflow/dist/style.css'
import CustomNode from './CustomNode'
import { AnimatedBezierEdge, AnimatedSmoothStepEdge } from './AnimatedEdge'
import { useSelector, useDispatch } from 'react-redux'
import {
  onNodesChange,
  onEdgesChange,
  onConnect,
  onNodeDragStart,
  setSelectedNode,
  toggleSelectedNode,
  setSelectedEdge,
  toggleSelectedEdge,
  clearSelection,
  focusNode,
  setPreviewNode,
  setPreviewEdge,
  selectNodes,
  selectEdges,
  selectSelectedNodeIds,
  selectSelectedEdgeIds,
  selectPreviewMode,
  selectPreviewNodeId,
  selectPreviewEdgeId,
  selectPreviewDirection,
  selectPreviewAnimate,
  selectLastSql,
  selectShowColumnLineage,
  selectActiveColumnTrace,
  selectActiveTagTrace,
  selectLineageDirection,
} from '../../store/playgroundSlice'
import { useTheme } from '../../hooks/useTheme'
import { AnimatePresence, motion } from 'framer-motion'
import { NodeExplainPopover } from './AiPanel'
import { setCursorPosition } from './utils/cursorPosition'
import { useGraphMaps } from './hooks/useGraphMaps'
import { useAutoReLayout } from './hooks/useAutoReLayout'
import { useInitialFocus } from './hooks/useInitialFocus'
import { usePreviewHighlight } from './hooks/usePreviewHighlight'
import { useColumnTrace } from './hooks/useColumnTrace'
import { useTagTrace } from './hooks/useTagTrace'
import { useWorkspaceImpact } from './hooks/useWorkspaceImpact'
import { useStyledEdges } from './hooks/useStyledEdges'
import { useStyledNodes } from './hooks/useStyledNodes'

const nodeTypes = { custom: CustomNode }
const edgeTypes = {
  animatedDefault: AnimatedBezierEdge,
  animatedSmoothstep: AnimatedSmoothStepEdge,
}

export default function PlaygroundCanvas({ reactFlowWrapper, aiOpen, boardType, onViewportChange }) {
  const { theme } = useTheme()
  const [explainPopover, setExplainPopover] = useState(null)
  const [edgeNavPopover, setEdgeNavPopover] = useState(null)
  const navigateRef = useRef(null) // stable ref for navigateToNode, used in styledEdges
  const dispatch = useDispatch()

  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)

  // Clear edge nav popover when the referenced edge is deleted
  useEffect(() => {
    if (edgeNavPopover && !edges.some((e) => e.id === edgeNavPopover.edgeId)) {
      setEdgeNavPopover(null)
    }
  }, [edges, edgeNavPopover])
  const selectedNodeIds = useSelector(selectSelectedNodeIds)
  const selectedEdgeIds = useSelector(selectSelectedEdgeIds)
  const previewMode = useSelector(selectPreviewMode)
  const previewNodeId = useSelector(selectPreviewNodeId)
  const previewEdgeId = useSelector(selectPreviewEdgeId)
  const previewDirection = useSelector(selectPreviewDirection)
  const previewAnimate = useSelector(selectPreviewAnimate)
  const lastSql = useSelector(selectLastSql)
  const showColumnLineage = useSelector(selectShowColumnLineage)
  const activeColumnTrace = useSelector(selectActiveColumnTrace)
  const activeTagTrace = useSelector(selectActiveTagTrace)
  const lineageDirection = useSelector(selectLineageDirection)

  // --- Extracted hooks ---
  const reactFlowInstance = useReactFlow()

  useAutoReLayout(nodes)
  useInitialFocus(nodes, edges, reactFlowInstance)

  const { outgoing, incoming, nodeMap, nodeColorMap, fkEdgeIds } = useGraphMaps(nodes, edges)

  const { highlightedNodeIds, highlightedEdgeIds, hasPreviewSelection } = usePreviewHighlight({
    previewMode, previewNodeId, previewEdgeId, previewDirection,
    outgoing, incoming, edges, nodeMap,
  })

  const { columnTraceNodeIds, columnTraceEdgeIds, columnTraceColumns, onColumnClick } = useColumnTrace({
    showColumnLineage, activeColumnTrace, nodeMap, outgoing, incoming,
  })

  const { tagTraceNodeIds, tagTraceEdgeIds, onTagClick } = useTagTrace({
    activeTagTrace, nodes, edges, outgoing, incoming, nodeMap,
  })

  // Build selected node/edge sets for efficient lookups
  const selectedNodeSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds])
  const selectedEdgeSet = useMemo(() => new Set(selectedEdgeIds), [selectedEdgeIds])

  const { impactSourceNodeIds, impactedNodeIds, wsSelectedFileNodeIds, hasImpactAnalysis, hasFileSelection } = useWorkspaceImpact()

  const styledEdges = useStyledEdges({
    edges, hasPreviewSelection, highlightedEdgeIds, selectedEdgeSet, nodeColorMap,
    previewAnimate, theme, fkEdgeIds, showColumnLineage, activeColumnTrace,
    columnTraceEdgeIds, activeTagTrace, tagTraceEdgeIds, hasImpactAnalysis,
    impactSourceNodeIds, impactedNodeIds, hasFileSelection, wsSelectedFileNodeIds,
    lineageDirection, nodeMap, navigateRef,
  })

  const styledNodes = useStyledNodes({
    nodes, hasPreviewSelection, highlightedNodeIds, selectedNodeSet, previewMode,
    previewNodeId, showColumnLineage, activeColumnTrace, columnTraceNodeIds,
    columnTraceColumns, activeTagTrace, tagTraceNodeIds, hasImpactAnalysis,
    impactSourceNodeIds, impactedNodeIds, hasFileSelection, wsSelectedFileNodeIds,
    incoming, outgoing, nodeMap, onColumnClick, onTagClick,
  })

  const onPaneClick = useCallback(() => {
    if (previewMode) {
      // In preview mode, selection persists — only Escape deselects
      return
    }
    dispatch(clearSelection())
    setEdgeNavPopover(null)
  }, [previewMode, dispatch])

  const onEdgeClickWrapped = useCallback(
    (event, edge) => {
      if (previewMode) {
        dispatch(setPreviewEdge(previewEdgeId === edge.id ? null : edge.id))
      } else if (event.shiftKey) {
        dispatch(toggleSelectedEdge(edge.id))
      } else if (lineageDirection && selectedEdgeIds.includes(edge.id)) {
        const sourceNode = nodes.find((n) => n.id === edge.source)
        const targetNode = nodes.find((n) => n.id === edge.target)
        if (sourceNode && targetNode) {
          setEdgeNavPopover({
            x: event.clientX,
            y: event.clientY,
            sourceNode,
            targetNode,
            edgeId: edge.id,
          })
        }
      } else {
        dispatch(setSelectedEdge(edge.id))
        const sourceNode = nodes.find((n) => n.id === edge.source)
        const targetNode = nodes.find((n) => n.id === edge.target)
        if (sourceNode && targetNode) {
          setEdgeNavPopover({
            x: event.clientX,
            y: event.clientY,
            sourceNode,
            targetNode,
            edgeId: edge.id,
          })
        }
      }
    },
    [previewMode, previewEdgeId, dispatch, nodes, lineageDirection, selectedEdgeIds]
  )

  const navigateToNode = useCallback(
    (node, edgeId) => {
      setEdgeNavPopover(null)

      // In preview mode, just pan the viewport — don't change selection or lineage
      if (!previewMode) {
        if (lineageDirection) {
          dispatch(focusNode(node.id))
        } else {
          dispatch(setSelectedNode(node.id))
        }
      }

      // Try smooth path traversal along the edge curve
      // ReactFlow renders edge paths in SVG with id={edgeId} and class react-flow__edge-path
      const pathEl = edgeId ? document.getElementById(edgeId) : null

      if (pathEl && pathEl.getTotalLength) {
        const totalLen = pathEl.getTotalLength()
        // Determine direction: if navigating to source, traverse path in reverse
        const targetIsSource = node.id === (function() {
          // Find the edge to determine source vs target
          const edgeData = edges.find(e => e.id === edgeId)
          return edgeData?.source
        })()
        const steps = 60 // frames
        let frame = 0
        const animate = () => {
          frame++
          const t = frame / steps
          // Ease in-out cubic
          const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
          // Reverse direction if navigating to source
          const along = targetIsSource ? (1 - eased) * totalLen : eased * totalLen
          const pt = pathEl.getPointAtLength(along)
          // SVG points are in flow-coordinate space (ReactFlow transforms the SVG container)
          reactFlowInstance.setCenter(pt.x, pt.y, { zoom: reactFlowInstance.getZoom(), duration: 0 })
          if (frame < steps) {
            requestAnimationFrame(animate)
          } else {
            // Final settle on node center
            const x = node.position.x + (node.width || 200) / 2
            const y = node.position.y + (node.height || 100) / 2
            reactFlowInstance.setCenter(x, y, { zoom: 1.2, duration: 300 })
          }
        }
        requestAnimationFrame(animate)
      } else {
        // Fallback: simple center navigation
        const x = node.position.x + (node.width || 200) / 2
        const y = node.position.y + (node.height || 100) / 2
        reactFlowInstance.setCenter(x, y, { zoom: 1.2, duration: 400 })
      }
    },
    [dispatch, reactFlowInstance, lineageDirection, edges, previewMode]
  )
  navigateRef.current = navigateToNode

  const onNodeClickWrapped = useCallback(
    (event, node) => {
      setEdgeNavPopover(null)
      if (previewMode) {
        dispatch(setPreviewNode(previewNodeId === node.id ? null : node.id))
      } else if (event.shiftKey) {
        dispatch(toggleSelectedNode(node.id))
      } else {
        dispatch(setSelectedNode(node.id))
      }
    },
    [previewMode, previewNodeId, dispatch]
  )

  const onNodeContextMenu = useCallback((event, node) => {
    event.preventDefault()
    // Position popover to the right of the node
    const nodeEl = document.querySelector(`[data-id="${node.id}"]`)
    const wrapperRect = reactFlowWrapper.current?.getBoundingClientRect()
    const offsetX = wrapperRect ? wrapperRect.left : 0
    const offsetY = wrapperRect ? wrapperRect.top : 0
    let x, y
    if (nodeEl) {
      const nodeRect = nodeEl.getBoundingClientRect()
      x = nodeRect.right - offsetX + 12
      y = nodeRect.top - offsetY
    } else {
      x = event.clientX - offsetX + 10
      y = event.clientY - offsetY + 10
    }
    setExplainPopover({
      nodeLabel: node.data?.label || node.id,
      nodeData: node.data || {},
      position: { x, y },
      upstream: edges.filter(e => e.target === node.id).map(e => {
        const n = nodes.find(n => n.id === e.source)
        return (n?.data?.label || e.source).split('\n')[0]
      }),
      downstream: edges.filter(e => e.source === node.id).map(e => {
        const n = nodes.find(n => n.id === e.target)
        return (n?.data?.label || e.target).split('\n')[0]
      }),
    })
  }, [reactFlowWrapper, edges, nodes])

  const handleMouseMove = useCallback((e) => {
    const pos = reactFlowInstance.screenToFlowPosition({ x: e.clientX, y: e.clientY })
    setCursorPosition(pos)
  }, [reactFlowInstance])

  const handleNodesChange = useCallback((changes) => dispatch(onNodesChange(changes)), [dispatch])
  const handleEdgesChange = useCallback((changes) => dispatch(onEdgesChange(changes)), [dispatch])
  const handleConnect = useCallback((connection) => dispatch(onConnect(connection)), [dispatch])
  const handleNodeDragStart = useCallback(() => dispatch(onNodeDragStart()), [dispatch])

  const isDark = theme === 'dark'

  return (
    <div ref={reactFlowWrapper} data-tour="canvas" className="w-full h-full relative">
      <ReactFlow
        nodes={styledNodes}
        edges={styledEdges}
        onNodesChange={previewMode ? undefined : handleNodesChange}
        onEdgesChange={previewMode ? undefined : handleEdgesChange}
        onConnect={previewMode ? undefined : handleConnect}
        onNodeDragStart={previewMode ? undefined : handleNodeDragStart}
        onNodeClick={onNodeClickWrapped}
        onEdgeClick={onEdgeClickWrapped}
        onPaneClick={onPaneClick}
        onNodeContextMenu={onNodeContextMenu}
        onMoveEnd={onViewportChange}
        onMouseMove={handleMouseMove}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionMode="strict"
        selectionOnDrag={false}
        multiSelectionKeyCode={null}
        selectNodesOnDrag={false}
        nodesDraggable={!previewMode}
        nodesConnectable={!previewMode}
        elementsSelectable={true}
        deleteKeyCode={null}
        className=""
      >
        <Background
          variant="dots"
          color={isDark ? '#334155' : '#cbd5e1'}
          gap={20}
          size={1.5}
        />
        <Controls
          showInteractive={false}
          className="rounded-xl! overflow-hidden! border!
            dark:border-slate-700! border-slate-200!
            shadow-lg!"
          style={{ left: 40, bottom: 40 }}
        />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => n.data?.color || '#64748b'}
          maskColor={isDark ? 'rgba(15, 23, 42, 0.8)' : 'rgba(248, 250, 252, 0.8)'}
          className="!rounded-xl !overflow-hidden !border
            dark:!border-slate-700 !border-slate-200"
          style={{ right: aiOpen ? 420 : 10, transition: 'right 0.3s ease' }}
        />
        <AnimatePresence>
          {explainPopover && (
            <motion.div
              key={explainPopover.nodeLabel}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.15 }}
            >
              <NodeExplainPopover
                nodeLabel={explainPopover.nodeLabel}
                nodeData={explainPopover.nodeData}
                position={explainPopover.position}
                upstream={explainPopover.upstream}
                downstream={explainPopover.downstream}
                onClose={() => setExplainPopover(null)}
                sql={boardType === 'airflow' ? '' : lastSql}
                boardType={boardType}
                wrapperRef={reactFlowWrapper}
              />
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {edgeNavPopover && (
            <motion.div
              key="edge-nav-popover"
              initial={{ opacity: 0, scale: 0.95, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 4 }}
              transition={{ duration: 0.15 }}
              className="fixed z-50"
              style={{ left: edgeNavPopover.x, top: edgeNavPopover.y + 8 }}
            >
              <div className="bg-white dark:bg-slate-800 rounded-md shadow-lg border
                border-slate-200 dark:border-slate-700 py-0.5 min-w-[140px]">
                <button
                  className="w-full text-left px-2 py-1 text-xs text-slate-700 dark:text-slate-200
                    hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 transition-colors"
                  onClick={() => navigateToNode(edgeNavPopover.sourceNode, edgeNavPopover.edgeId)}
                >
                  <span className="text-slate-400 dark:text-slate-500 text-[10px]">←</span>
                  <span className="truncate">Go to <strong>{edgeNavPopover.sourceNode.data?.label || edgeNavPopover.sourceNode.id}</strong></span>
                </button>
                <button
                  className="w-full text-left px-2 py-1 text-xs text-slate-700 dark:text-slate-200
                    hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 transition-colors"
                  onClick={() => navigateToNode(edgeNavPopover.targetNode, edgeNavPopover.edgeId)}
                >
                  <span className="text-slate-400 dark:text-slate-500 text-[10px]">→</span>
                  <span className="truncate">Go to <strong>{edgeNavPopover.targetNode.data?.label || edgeNavPopover.targetNode.id}</strong></span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </ReactFlow>
    </div>
  )
}
