import { toPng } from 'html-to-image'

/**
 * Export nodes and edges as a JSON file download.
 */
export function exportAsJson(nodes, edges, fileName = 'lineage') {
  const data = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    nodes: nodes.map((n) => ({
      id: n.id,
      label: n.data?.label,
      color: n.data?.color,
      position: n.position,
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
    })),
  }

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName.replace(/\s+/g, '_')}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Export nodes and edges as a CSV file matching the import format.
 * Columns: source_node, target_node, node_color, source_x, source_y, target_x, target_y
 */
export function exportAsCsv(nodes, edges, fileName = 'lineage') {
  const nodeMap = new Map(nodes.map((n) => [n.id, { data: n.data, position: n.position }]))

  const rows = ['source_node,target_node,node_color,source_x,source_y,target_x,target_y']
  for (const edge of edges) {
    const sourceNode = nodeMap.get(edge.source)
    const targetNode = nodeMap.get(edge.target)
    if (!sourceNode || !targetNode) continue
    const sourceLabel = sourceNode.data.label || edge.source
    const targetLabel = targetNode.data.label || edge.target
    const color = sourceNode.data.color || '#64748b'
    const sx = Math.round(sourceNode.position.x)
    const sy = Math.round(sourceNode.position.y)
    const tx = Math.round(targetNode.position.x)
    const ty = Math.round(targetNode.position.y)
    rows.push(`${sourceLabel},${targetLabel},${color},${sx},${sy},${tx},${ty}`)
  }

  const blob = new Blob([rows.join('\n')], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName.replace(/\s+/g, '_')}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Export the canvas as a PNG image download.
 * Captures the full .react-flow element (nodes + edges + background)
 * and temporarily hides controls/minimap for a clean export.
 */
export async function exportAsImage(element) {
  if (!element) return

  const reactFlowEl = element.querySelector('.react-flow')
  if (!reactFlowEl) return

  // Temporarily hide UI overlays (controls, minimap) for clean export
  const controls = reactFlowEl.querySelector('.react-flow__controls')
  const minimap = reactFlowEl.querySelector('.react-flow__minimap')
  if (controls) controls.style.display = 'none'
  if (minimap) minimap.style.display = 'none'

  const isDark = document.documentElement.classList.contains('dark')

  // Inline computed styles on edge paths so html-to-image captures them
  const edgePaths = reactFlowEl.querySelectorAll('.react-flow__edge-path')
  const savedStyles = []
  edgePaths.forEach((path) => {
    const computed = window.getComputedStyle(path)
    savedStyles.push({
      el: path,
      stroke: path.style.stroke,
      strokeWidth: path.style.strokeWidth,
      opacity: path.style.opacity,
    })
    if (!path.style.stroke) path.style.stroke = computed.stroke || (isDark ? '#475569' : '#94a3b8')
    if (!path.style.strokeWidth) path.style.strokeWidth = computed.strokeWidth || '2'
    if (!path.style.opacity) path.style.opacity = computed.opacity || '1'
  })

  try {
    const dataUrl = await toPng(reactFlowEl, {
      backgroundColor: isDark ? '#020617' : '#f8fafc',
      quality: 1,
      pixelRatio: 2,
      filter: (node) => {
        // Exclude attribution badge if present
        if (node?.classList?.contains('react-flow__attribution')) return false
        return true
      },
    })

    const a = document.createElement('a')
    a.href = dataUrl
    a.download = `lineage_${Date.now()}.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  } catch (err) {
    console.error('Failed to export image:', err)
  } finally {
    // Restore inlined edge styles
    savedStyles.forEach(({ el, stroke, strokeWidth, opacity }) => {
      el.style.stroke = stroke
      el.style.strokeWidth = strokeWidth
      el.style.opacity = opacity
    })
    // Restore UI overlays
    if (controls) controls.style.display = ''
    if (minimap) minimap.style.display = ''
  }
}
