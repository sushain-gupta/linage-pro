import { useMemo, useCallback } from 'react'
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
} from 'reactflow'
import 'reactflow/dist/style.css'
import CustomNode from './CustomNode'
import usePlaygroundStore from '../../store/usePlaygroundStore'
import { useTheme } from '../../hooks/useTheme'

const nodeTypes = { custom: CustomNode }

// BFS traversal helper — returns set of visited node IDs and edge IDs
function bfs(startId, adjacency, edgeMap) {
  const visitedNodes = new Set()
  const visitedEdges = new Set()
  const queue = [startId]
  visitedNodes.add(startId)

  while (queue.length > 0) {
    const current = queue.shift()
    const neighbors = adjacency.get(current) || []
    for (const { nodeId, edgeId } of neighbors) {
      if (!visitedNodes.has(nodeId)) {
        visitedNodes.add(nodeId)
        queue.push(nodeId)
      }
      visitedEdges.add(edgeId)
    }
  }

  return { visitedNodes, visitedEdges }
}

export default function PlaygroundCanvas({ reactFlowWrapper }) {
  const { theme } = useTheme()
  const nodes = usePlaygroundStore((s) => s.nodes)
  const edges = usePlaygroundStore((s) => s.edges)
  const onNodesChange = usePlaygroundStore((s) => s.onNodesChange)
  const onEdgesChange = usePlaygroundStore((s) => s.onEdgesChange)
  const onConnect = usePlaygroundStore((s) => s.onConnect)
  const onNodeDragStart = usePlaygroundStore((s) => s.onNodeDragStart)
  const setSelectedNode = usePlaygroundStore((s) => s.setSelectedNode)
  const setSelectedEdge = usePlaygroundStore((s) => s.setSelectedEdge)
  const clearSelection = usePlaygroundStore((s) => s.clearSelection)
  const selectedNodeId = usePlaygroundStore((s) => s.selectedNodeId)
  const previewMode = usePlaygroundStore((s) => s.previewMode)
  const previewNodeId = usePlaygroundStore((s) => s.previewNodeId)
  const previewDirection = usePlaygroundStore((s) => s.previewDirection)
  const setPreviewNode = usePlaygroundStore((s) => s.setPreviewNode)
  const edgeDotted = usePlaygroundStore((s) => s.edgeDotted)
  const edgeAnimated = usePlaygroundStore((s) => s.edgeAnimated)
  const edgeType = usePlaygroundStore((s) => s.edgeType)

  const defaultEdgeOptions = useMemo(() => ({
    type: edgeType,
    animated: edgeAnimated,
    style: {
      strokeWidth: 2,
      ...(edgeDotted ? { strokeDasharray: '6 4' } : {}),
    },
  }), [edgeDotted, edgeAnimated, edgeType])

  // Build adjacency maps for BFS
  const { outgoing, incoming } = useMemo(() => {
    const out = new Map()
    const inc = new Map()
    for (const edge of edges) {
      if (!out.has(edge.source)) out.set(edge.source, [])
      out.get(edge.source).push({ nodeId: edge.target, edgeId: edge.id })

      if (!inc.has(edge.target)) inc.set(edge.target, [])
      inc.get(edge.target).push({ nodeId: edge.source, edgeId: edge.id })
    }
    return { outgoing: out, incoming: inc }
  }, [edges])

  // Compute highlighted node/edge sets via BFS when a preview node is selected
  const { highlightedNodeIds, highlightedEdgeIds } = useMemo(() => {
    if (!previewMode || !previewNodeId) {
      return { highlightedNodeIds: new Set(), highlightedEdgeIds: new Set() }
    }

    const nodeIds = new Set([previewNodeId])
    const edgeIds = new Set()

    if (previewDirection === 'downstream' || previewDirection === 'all') {
      const downstream = bfs(previewNodeId, outgoing, edges)
      for (const id of downstream.visitedNodes) nodeIds.add(id)
      for (const id of downstream.visitedEdges) edgeIds.add(id)
    }

    if (previewDirection === 'upstream' || previewDirection === 'all') {
      const upstream = bfs(previewNodeId, incoming, edges)
      for (const id of upstream.visitedNodes) nodeIds.add(id)
      for (const id of upstream.visitedEdges) edgeIds.add(id)
    }

    return { highlightedNodeIds: nodeIds, highlightedEdgeIds: edgeIds }
  }, [previewMode, previewNodeId, previewDirection, outgoing, incoming, edges])

  const hasPreviewSelection = previewMode && previewNodeId

  // Build a node color map for edge coloring
  const nodeColorMap = useMemo(() => {
    const map = new Map()
    for (const n of nodes) {
      map.set(n.id, n.data?.color || '#3b82f6')
    }
    return map
  }, [nodes])

  // Style edges with highlight/dim classes and dotted/animated options
  const styledEdges = useMemo(() => {
    return edges.map((edge) => {
      const isHighlighted = hasPreviewSelection && highlightedEdgeIds.has(edge.id)
      const isDimmed = hasPreviewSelection && !isHighlighted
      const sourceColor = nodeColorMap.get(edge.source) || '#3b82f6'
      return {
        ...edge,
        type: edgeType,
        animated: edgeAnimated,
        className: isDimmed ? 'dim-edge' : '',
        style: {
          ...edge.style,
          strokeWidth: isHighlighted ? 2.5 : isDimmed ? 1.5 : 2,
          ...(edgeDotted ? { strokeDasharray: '6 4' } : { strokeDasharray: undefined }),
          ...(isHighlighted
            ? {
                stroke: sourceColor,
                opacity: 1,
                filter: `drop-shadow(0 0 6px ${sourceColor}40)`,
              }
            : isDimmed
              ? { stroke: undefined, opacity: 0.1, filter: undefined }
              : {}),
        },
      }
    })
  }, [edges, hasPreviewSelection, highlightedEdgeIds, nodeColorMap, edgeDotted, edgeAnimated, edgeType])

  // Style nodes with selected state and dim/highlight for preview
  const styledNodes = useMemo(() => {
    return nodes.map((n) => ({
      ...n,
      selected: n.id === selectedNodeId,
      data: {
        ...n.data,
        dimmed: hasPreviewSelection && !highlightedNodeIds.has(n.id),
        highlighted: hasPreviewSelection && highlightedNodeIds.has(n.id),
        previewSelected: previewMode && previewNodeId === n.id,
      },
    }))
  }, [nodes, selectedNodeId, hasPreviewSelection, highlightedNodeIds, previewMode, previewNodeId])

  const onNodeClick = useCallback(
    (_, node) => {
      if (previewMode) {
        // In preview mode, toggle highlight on click
        setPreviewNode(previewNodeId === node.id ? null : node.id)
      } else {
        setSelectedNode(node.id)
      }
    },
    [previewMode, previewNodeId, setPreviewNode, setSelectedNode]
  )

  const onEdgeClick = useCallback(
    (_, edge) => {
      if (!previewMode) {
        setSelectedEdge(edge.id)
      }
    },
    [previewMode, setSelectedEdge]
  )

  const onPaneClick = useCallback(() => {
    if (previewMode) {
      setPreviewNode(null)
    } else {
      clearSelection()
    }
  }, [previewMode, setPreviewNode, clearSelection])

  const isDark = theme === 'dark'

  return (
    <div ref={reactFlowWrapper} className="w-full h-full">
      <ReactFlow
        nodes={styledNodes}
        edges={styledEdges}
        onNodesChange={previewMode ? undefined : onNodesChange}
        onEdgesChange={previewMode ? undefined : onEdgesChange}
        onConnect={previewMode ? undefined : onConnect}
        onNodeDragStart={previewMode ? undefined : onNodeDragStart}
        onNodeClick={onNodeClick}
        onEdgeClick={onEdgeClick}
        onPaneClick={onPaneClick}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        connectionMode="strict"
        nodesDraggable={!previewMode}
        nodesConnectable={!previewMode}
        elementsSelectable={!previewMode}
        fitView
        fitViewOptions={{ padding: 0.3 }}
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
          className="!rounded-xl !overflow-hidden !border
            dark:!border-slate-700 !border-slate-200
            !shadow-lg"
        />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => n.data?.color || '#64748b'}
          maskColor={isDark ? 'rgba(15, 23, 42, 0.8)' : 'rgba(248, 250, 252, 0.8)'}
          className="!rounded-xl !overflow-hidden !border
            dark:!border-slate-700 !border-slate-200"
        />
      </ReactFlow>
    </div>
  )
}
