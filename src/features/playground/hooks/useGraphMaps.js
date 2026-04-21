import { useMemo } from 'react'

/**
 * Builds adjacency maps, a node lookup map, a node color map, and FK edge IDs
 * from the current nodes and edges. These are foundational data structures
 * reused by preview highlight, column trace, tag trace, and styled node/edge hooks.
 */
export function useGraphMaps(nodes, edges) {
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

  // Shared node lookup map
  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])

  // Build a node color map for edge coloring
  const nodeColorMap = useMemo(() => {
    const map = new Map()
    for (const n of nodes) {
      map.set(n.id, n.data?.color || '#3b82f6')
    }
    return map
  }, [nodes])

  // Detect FK edges: edges where the target node has fkReferences pointing to the source node's label
  const fkEdgeIds = useMemo(() => {
    const ids = new Set()
    for (const edge of edges) {
      const targetNode = nodeMap.get(edge.target)
      const sourceNode = nodeMap.get(edge.source)
      if (!targetNode?.data?.fkReferences || !sourceNode?.data?.label) continue
      const sourceLabel = sourceNode.data.label.toLowerCase()
      for (const ref of Object.values(targetNode.data.fkReferences)) {
        if (ref && ref.toLowerCase().includes(sourceLabel)) {
          ids.add(edge.id)
          break
        }
      }
    }
    return ids
  }, [nodeMap, edges])

  return { outgoing, incoming, nodeMap, nodeColorMap, fkEdgeIds }
}
