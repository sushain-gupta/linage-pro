/**
 * Graph traversal helpers.
 * Pure functions with no side effects — used by PlaygroundCanvas trace logic.
 */

/**
 * BFS traversal — returns set of visited node IDs and edge IDs.
 * @param {string} startId - The starting node ID
 * @param {Map} adjacency - Map of nodeId -> [{nodeId, edgeId}]
 */
export function bfs(startId, adjacency) {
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
