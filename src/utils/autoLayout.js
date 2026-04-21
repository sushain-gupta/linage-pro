import dagre from 'dagre'

/* ── Dimension estimation matching CustomNode.jsx rendering ── */

const NODE_WIDTH = 288            // w-72 fixed width

const HEADER_HEIGHT = 36           // px-3 py-2 with badge + name
const AI_DESC_HEIGHT = 22          // italic text line
const SECTION_HEADER_HEIGHT = 16   // uppercase label + icon
const MONO_LINE_HEIGHT = 16        // 10px font-mono line + gap
const PILL_ROW_HEIGHT = 24         // one row of column/groupby pills
const PILLS_PER_ROW = 4           // approximate pills that fit per row
const MAX_PILLS_SHOWN = 8         // ColumnPills MAX constant
const BODY_PADDING = 14           // border-t pt-2 pb-2.5
const SECTION_GAP = 8             // space-y-2 between sections
const OPERATOR_PILL_HEIGHT = 22   // compact operator pill row
const TRIGGER_RULE_HEIGHT = 22    // trigger rule pill row (non-default only)
const AI_DESC_RESERVE_LINES = 3   // reserve space for AI descriptions not yet generated

export function estimateNodeDimensions(node) {
  const d = node.data || {}
  let height = HEADER_HEIGHT

  // Multi-line labels
  const label = d.label || node.label || ''
  const labelLines = label.split('\n')
  if (labelLines.length > 1) {
    let extraLines = 0
    for (const line of labelLines) {
      extraLines += Math.max(1, Math.ceil(line.length / 35))
    }
    height = Math.max(height, extraLines * MONO_LINE_HEIGHT + HEADER_HEIGHT)
  }

  // AI description — reserve space for up to 3 lines even when not yet generated
  // so layout doesn't jump when descriptions are added later
  if (d.aiDescription) {
    const descLines = d.aiDescription.split('\n').reduce((sum, line) => {
      return sum + Math.max(1, Math.ceil(line.length / 30))
    }, 0)
    height += Math.max(descLines, AI_DESC_RESERVE_LINES) * AI_DESC_HEIGHT
  } else {
    height += AI_DESC_RESERVE_LINES * AI_DESC_HEIGHT
  }
  if (d.aiDescLoading) height += 24

  const cols = d.columns || []
  const selectedCols = d.selectedColumns || []
  const expressions = d.expressions || []
  const joins = d.joins || []
  const joinConds = d.joinConditions || []
  const groupBy = d.groupBy || []
  const orderBy = d.orderBy || []
  const hasWhere = !!d.where
  const hasHaving = !!d.having
  const hasLimit = d.limit != null
  const hasDistinct = !!d.distinct
  const hasSubquery = !!d.subqueryOf
  const hasDynamicTable = !!(d.targetLag || d.warehouse)
  const hasMergeConfig = !!(d.mergeConfig && (d.mergeConfig.matchCondition || d.mergeConfig.whenMatched || d.mergeConfig.whenNotMatched))

  // For Airflow nodes, only varName and operatorType show inline (rest is in inspector panel)
  // They render side-by-side in a single row
  const hasAirflowRow = !!(d.varName || d.operatorType)

  const sectionCount =
    (cols.length > 0 ? 1 : 0) +
    (selectedCols.length > 0 ? 1 : 0) +
    (expressions.length > 0 ? 1 : 0) +
    (joins.length > 0 ? 1 : 0) +
    (joinConds.length > 0 ? 1 : 0) +
    (hasWhere ? 1 : 0) +
    (groupBy.length > 0 ? 1 : 0) +
    (hasHaving ? 1 : 0) +
    (orderBy.length > 0 ? 1 : 0) +
    (hasLimit ? 1 : 0) +
    (hasDistinct ? 1 : 0) +
    (hasSubquery ? 1 : 0) +
    (hasDynamicTable ? 1 : 0) +
    (hasMergeConfig ? 1 : 0) +
    (hasAirflowRow ? 1 : 0)

  if (sectionCount > 0) {
    height += BODY_PADDING
    let sections = 0

    // Columns — pill rows
    if (cols.length > 0) {
      const shown = Math.min(cols.length, MAX_PILLS_SHOWN)
      const rows = Math.ceil((shown + (cols.length > MAX_PILLS_SHOWN ? 1 : 0)) / PILLS_PER_ROW)
      height += SECTION_HEADER_HEIGHT + rows * PILL_ROW_HEIGHT
      sections++
    }

    // Selected Columns — pill rows (same layout as columns)
    if (selectedCols.length > 0) {
      if (selectedCols.includes('*')) {
        height += SECTION_HEADER_HEIGHT + PILL_ROW_HEIGHT
      } else {
        const shown = Math.min(selectedCols.length, MAX_PILLS_SHOWN)
        const rows = Math.ceil((shown + (selectedCols.length > MAX_PILLS_SHOWN ? 1 : 0)) / PILLS_PER_ROW)
        height += SECTION_HEADER_HEIGHT + rows * PILL_ROW_HEIGHT
      }
      sections++
    }

    // Expressions — pill rows (max 4 shown + overflow)
    if (expressions.length > 0) {
      const shown = Math.min(expressions.length, 4)
      const rows = Math.ceil((shown + (expressions.length > 4 ? 1 : 0)) / PILLS_PER_ROW)
      height += SECTION_HEADER_HEIGHT + rows * PILL_ROW_HEIGHT
      sections++
    }

    // Joins
    if (joins.length > 0) {
      height += SECTION_HEADER_HEIGHT + joins.length * MONO_LINE_HEIGHT
      sections++
    }

    // Join Conditions
    if (joinConds.length > 0) {
      height += SECTION_HEADER_HEIGHT + joinConds.length * MONO_LINE_HEIGHT
      sections++
    }

    // WHERE
    if (hasWhere) {
      const whereLen = d.where.length || 0
      const whereLines = Math.max(1, Math.ceil(whereLen / 40))
      height += SECTION_HEADER_HEIGHT + whereLines * MONO_LINE_HEIGHT
      sections++
    }

    // GROUP BY — pill rows
    if (groupBy.length > 0) {
      const rows = Math.ceil(groupBy.length / PILLS_PER_ROW)
      height += SECTION_HEADER_HEIGHT + rows * PILL_ROW_HEIGHT
      sections++
    }

    // HAVING
    if (hasHaving) {
      const havingLen = d.having.length || 0
      const havingLines = Math.max(1, Math.ceil(havingLen / 40))
      height += SECTION_HEADER_HEIGHT + havingLines * MONO_LINE_HEIGHT
      sections++
    }

    // ORDER BY — pill rows
    if (orderBy.length > 0) {
      const rows = Math.ceil(orderBy.length / PILLS_PER_ROW)
      height += SECTION_HEADER_HEIGHT + rows * PILL_ROW_HEIGHT
      sections++
    }

    // LIMIT — single pill row
    if (hasLimit) {
      height += SECTION_HEADER_HEIGHT + PILL_ROW_HEIGHT
      sections++
    }

    // DISTINCT badge
    if (hasDistinct) {
      height += PILL_ROW_HEIGHT
      sections++
    }

    // Subquery badge
    if (hasSubquery) {
      height += PILL_ROW_HEIGHT
      sections++
    }

    // Dynamic Table config (targetLag + warehouse pills)
    if (hasDynamicTable) {
      height += SECTION_HEADER_HEIGHT + PILL_ROW_HEIGHT
      sections++
    }

    // MERGE config (matchCondition + whenMatched + whenNotMatched pills)
    if (hasMergeConfig) {
      let mergeRows = 0
      if (d.mergeConfig.matchCondition) mergeRows++
      if (d.mergeConfig.whenMatched) mergeRows++
      if (d.mergeConfig.whenNotMatched) mergeRows++
      height += Math.ceil(mergeRows / PILLS_PER_ROW) * PILL_ROW_HEIGHT
      sections++
    }

    // Airflow: varName + operator pill in a single horizontal row
    if (hasAirflowRow) {
      height += OPERATOR_PILL_HEIGHT
      sections++
    }

    // Airflow: trigger rule pill (shown for all nodes with a trigger rule)
    const tr = d.triggerRule || ''
    if (tr) {
      height += TRIGGER_RULE_HEIGHT
      sections++
    }

    // Gaps between sections
    if (sections > 1) {
      height += (sections - 1) * SECTION_GAP
    }
  }

  return { width: NODE_WIDTH, height: Math.max(50, height) }
}

/**
 * Set sourceHandle / targetHandle on edges to match a layout direction.
 * Call alongside autoLayout() so edges connect to the correct side handles.
 */
export function layoutEdgeHandles(edges, direction = 'LR') {
  const posMap = {
    LR: { source: 'source-right',  target: 'target-left' },
    RL: { source: 'source-left',   target: 'target-right' },
    TB: { source: 'source-bottom', target: 'target-top' },
    BT: { source: 'source-top',    target: 'target-bottom' },
  }
  const handles = posMap[direction] || posMap.LR
  return edges.map((edge) => ({
    ...edge,
    sourceHandle: handles.source,
    targetHandle: handles.target,
  }))
}

/**
 * Apply dagre auto-layout to nodes and edges.
 * Returns new nodes array with updated positions.
 * @param {Array} nodes
 * @param {Array} edges
 * @param {string} direction - dagre rankdir ('LR', 'TB', etc.)
 * @param {{ align?: string }} opts - options. align: dagre alignment ('UL' | undefined).
 *   undefined = center alignment (good for SQL), 'UL' = top-left (good for Airflow).
 */
export function autoLayout(nodes, edges, direction = 'LR', opts = {}) {
  const graph = new dagre.graphlib.Graph()
  graph.setDefaultEdgeLabel(() => ({}))
  graph.setGraph({
    rankdir: direction,
    nodesep: 60,
    ranksep: 200,
    edgesep: 15,
    marginx: 40,
    marginy: 40,
    align: opts.align ?? undefined,
    ranker: 'network-simplex',
  })

  const dims = new Map()
  const MEASURED_PADDING = 10 // extra breathing room around measured nodes
  nodes.forEach((node) => {
    // Prefer actual measured dimensions from ReactFlow (set after DOM render)
    const d = (node.width && node.height)
      ? { width: node.width, height: node.height + MEASURED_PADDING }
      : estimateNodeDimensions(node)
    dims.set(node.id, d)
    graph.setNode(node.id, { width: d.width, height: d.height })
  })

  edges.forEach((edge) => {
    graph.setEdge(edge.source, edge.target)
  })

  dagre.layout(graph)

  // Map rankdir to handle positions
  const posMap = {
    LR: { source: 'right',  target: 'left' },
    RL: { source: 'left',   target: 'right' },
    TB: { source: 'bottom', target: 'top' },
    BT: { source: 'top',    target: 'bottom' },
  }
  const handles = posMap[direction] || posMap.LR

  return nodes.map((node) => {
    const pos = graph.node(node.id)
    const d = dims.get(node.id)
    return {
      ...node,
      sourcePosition: handles.source,
      targetPosition: handles.target,
      position: {
        x: pos.x - d.width / 2,
        y: pos.y - d.height / 2,
      },
    }
  })
}
