import { useMemo } from 'react'
import { bfs } from '../../../utils/graphHelpers'

/**
 * Compute highlighted node/edge sets via BFS when a preview node is selected,
 * or highlight just the two endpoints when a preview edge is selected.
 * Downstream BFS is tag-aware: tagless nodes pass through, matching-tag nodes are included,
 * non-matching-tag nodes are skipped entirely.
 */
export function usePreviewHighlight({
  previewMode,
  previewNodeId,
  previewEdgeId,
  previewDirection,
  outgoing,
  incoming,
  edges,
  nodeMap,
}) {
  const { highlightedNodeIds, highlightedEdgeIds } = useMemo(() => {
    if (!previewMode || (!previewNodeId && !previewEdgeId)) {
      return { highlightedNodeIds: new Set(), highlightedEdgeIds: new Set() }
    }

    // Edge-based highlight: just the edge and its two endpoint nodes
    if (previewEdgeId) {
      const edge = edges.find((e) => e.id === previewEdgeId)
      if (!edge) return { highlightedNodeIds: new Set(), highlightedEdgeIds: new Set() }
      return {
        highlightedNodeIds: new Set([edge.source, edge.target]),
        highlightedEdgeIds: new Set([edge.id]),
      }
    }

    // Node-based highlight: BFS traversal
    const nodeIds = new Set([previewNodeId])
    const edgeIds = new Set()
    const clickedLabel = nodeMap.get(previewNodeId)?.data?.label

    if (previewDirection === 'downstream' || previewDirection === 'all') {
      // Tag-aware downstream BFS
      const queue = [previewNodeId]
      const visited = new Set([previewNodeId])
      while (queue.length > 0) {
        const current = queue.shift()
        const neighbors = outgoing.get(current) || []
        for (const { nodeId: neighborId, edgeId } of neighbors) {
          if (visited.has(neighborId)) {
            if (nodeIds.has(neighborId)) edgeIds.add(edgeId)
            continue
          }
          visited.add(neighborId)
          const neighborData = nodeMap.get(neighborId)?.data
          const neighborTags = neighborData?.tags
          const hasTags = neighborTags && neighborTags.length > 0
          const tagMatches = hasTags && clickedLabel && neighborTags.includes(clickedLabel)
          if (!hasTags || tagMatches) {
            nodeIds.add(neighborId)
            edgeIds.add(edgeId)
            queue.push(neighborId)
          }
        }
      }
    }

    if (previewDirection === 'upstream' || previewDirection === 'all') {
      const upstream = bfs(previewNodeId, incoming, edges)
      for (const id of upstream.visitedNodes) nodeIds.add(id)
      for (const id of upstream.visitedEdges) edgeIds.add(id)
    }

    return { highlightedNodeIds: nodeIds, highlightedEdgeIds: edgeIds }
  }, [previewMode, previewNodeId, previewEdgeId, previewDirection, outgoing, incoming, edges, nodeMap])

  const hasPreviewSelection = previewMode && (previewNodeId || previewEdgeId)

  return { highlightedNodeIds, highlightedEdgeIds, hasPreviewSelection }
}
