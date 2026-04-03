import dagre from 'dagre'

const NODE_WIDTH = 160
const NODE_HEIGHT = 50

/**
 * Apply dagre auto-layout to nodes and edges.
 * Returns new nodes array with updated positions.
 */
export function autoLayout(nodes, edges, direction = 'LR') {
  const graph = new dagre.graphlib.Graph()
  graph.setDefaultEdgeLabel(() => ({}))
  graph.setGraph({
    rankdir: direction,
    nodesep: 50,
    ranksep: 100,
    edgesep: 15,
    marginx: 30,
    marginy: 30,
  })

  nodes.forEach((node) => {
    graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT })
  })

  edges.forEach((edge) => {
    graph.setEdge(edge.source, edge.target)
  })

  dagre.layout(graph)

  return nodes.map((node) => {
    const pos = graph.node(node.id)
    return {
      ...node,
      position: {
        x: pos.x - NODE_WIDTH / 2,
        y: pos.y - NODE_HEIGHT / 2,
      },
    }
  })
}
