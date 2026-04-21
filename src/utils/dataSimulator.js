/* ── Data Simulator ─────────────────────────────────────────────
 * Generates preview data that flows consistently through the graph.
 * Source nodes get seeded with dummy rows; downstream nodes derive
 * their data by applying SQL-like transformations (SELECT, WHERE,
 * JOIN, GROUP BY, expressions, ORDER BY, DISTINCT, LIMIT).
 * ─────────────────────────────────────────────────────────────── */

import { generateDummyRows } from './dummyData'

const SEED_ROW_COUNT = 50

// ── Deterministic pseudo-random (mulberry32) seeded from node ID ──
function hashStr(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0
  }
  return h >>> 0
}

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Temporarily override Math.random for deterministic seed generation
function withSeededRandom(nodeId, fn) {
  const orig = Math.random
  Math.random = mulberry32(hashStr(nodeId))
  try { return fn() } finally { Math.random = orig }
}

// ── Expression parsing helpers ──

function parseAlias(expr) {
  if (typeof expr !== 'string') return { raw: String(expr), alias: null }
  // Match "... AS alias" or "... → alias" (backend uses → for function expressions)
  const m = expr.match(/(?:\bAS\s+|→\s*)(\w+)\s*$/i)
  return m ? { raw: expr.slice(0, m.index).trim(), alias: m[1] } : { raw: expr, alias: null }
}

const AGG_RE = /^(SUM|AVG|COUNT|MIN|MAX|COUNT_DISTINCT)\s*\(\s*(.+?)\s*\)$/i

function parseAggregate(rawExpr) {
  const m = rawExpr.match(AGG_RE)
  if (!m) return null
  return { fn: m[1].toUpperCase(), arg: m[2] }
}

// ── Row-as-object helpers ──
// Internally we work with rows as { col: value } objects for easy column access.

function rowsToObjects(columns, rows) {
  return rows.map((r) => {
    const obj = {}
    columns.forEach((c, i) => { obj[c] = r[i] })
    return obj
  })
}

function objectsToRows(columns, objects) {
  return objects.map((obj) => columns.map((c) => obj[c] !== undefined ? obj[c] : null))
}

// ── Evaluate a simple WHERE clause against a row object ──
// Supports: col = val, col != val, col > val, col < val, col >= val, col <= val
// AND / OR connectors, IS NULL, IS NOT NULL, LIKE (basic), IN (...)
// This is best-effort; complex expressions fall through (no filter applied).

function evaluateWhere(whereStr, row) {
  if (!whereStr || !whereStr.trim()) return true
  try {
    // Split by AND/OR while preserving the connector
    const tokens = whereStr.split(/\b(AND|OR)\b/i)
    let result = null
    let connector = 'AND'

    for (const token of tokens) {
      const t = token.trim()
      if (!t) continue
      if (/^AND$/i.test(t)) { connector = 'AND'; continue }
      if (/^OR$/i.test(t)) { connector = 'OR'; continue }

      const condResult = evaluateCondition(t, row)
      if (condResult === null) return true // can't evaluate → don't filter

      if (result === null) {
        result = condResult
      } else if (connector === 'AND') {
        result = result && condResult
      } else {
        result = result || condResult
      }
    }
    return result !== null ? result : true
  } catch {
    return true // can't parse → don't filter
  }
}

function evaluateCondition(cond, row) {
  // Helper: resolve column ref, stripping table alias (e.g. o.status → status)
  const colVal = (ref) => {
    if (row.hasOwnProperty(ref)) return row[ref]
    if (ref.includes('.')) {
      const bare = ref.split('.').pop()
      if (row.hasOwnProperty(bare)) return row[bare]
    }
    return undefined
  }

  // IS NOT NULL
  let m = cond.match(/^([\w.]+)\s+IS\s+NOT\s+NULL$/i)
  if (m) return colVal(m[1]) != null

  // IS NULL
  m = cond.match(/^([\w.]+)\s+IS\s+NULL$/i)
  if (m) return colVal(m[1]) == null

  // IN (...)
  m = cond.match(/^([\w.]+)\s+IN\s*\((.+)\)$/i)
  if (m) {
    const val = colVal(m[1])
    const list = m[2].split(',').map((s) => parseLiteral(s.trim()))
    return list.some((v) => looseEqual(val, v))
  }

  // LIKE
  m = cond.match(/^([\w.]+)\s+LIKE\s+'(.+)'$/i)
  if (m) {
    const val = colVal(m[1])
    if (val == null) return false
    const pattern = m[2].replace(/%/g, '.*').replace(/_/g, '.')
    return new RegExp(`^${pattern}$`, 'i').test(String(val))
  }

  // Comparison operators: >=, <=, !=, <>, =, >, <
  m = cond.match(/^(\w[\w.]*)\s*(>=|<=|!=|<>|=|>|<)\s*(.+)$/)
  if (m) {
    const left = resolveValue(m[1].trim(), row)
    const right = resolveValue(m[3].trim(), row)
    return compare(left, m[2], right)
  }

  return null // can't parse
}

function resolveValue(token, row) {
  // Column reference
  if (row.hasOwnProperty(token)) return row[token]
  // Strip table alias/qualifier (e.g. o.status → status, RAW_ORDERS.customer_id → customer_id)
  if (token.includes('.')) {
    const bare = token.split('.').pop()
    if (row.hasOwnProperty(bare)) return row[bare]
  }
  // Quoted string
  if (/^'.*'$/.test(token)) return token.slice(1, -1)
  // Number
  const n = Number(token)
  if (!isNaN(n)) return n
  // Boolean
  if (/^true$/i.test(token)) return true
  if (/^false$/i.test(token)) return false
  if (/^null$/i.test(token)) return null
  return token
}

function parseLiteral(token) {
  if (/^'.*'$/.test(token)) return token.slice(1, -1)
  const n = Number(token)
  if (!isNaN(n)) return n
  return token
}

function looseEqual(a, b) {
  if (a == null && b == null) return true
  if (a == null || b == null) return false
  return String(a).toLowerCase() === String(b).toLowerCase()
}

function compare(left, op, right) {
  if (left == null || right == null) return false
  const nl = typeof left === 'number' ? left : Number(left)
  const nr = typeof right === 'number' ? right : Number(right)
  const numeric = !isNaN(nl) && !isNaN(nr)

  switch (op) {
    case '=': return numeric ? nl === nr : looseEqual(left, right)
    case '!=': case '<>': return numeric ? nl !== nr : !looseEqual(left, right)
    case '>': return numeric ? nl > nr : String(left) > String(right)
    case '<': return numeric ? nl < nr : String(left) < String(right)
    case '>=': return numeric ? nl >= nr : String(left) >= String(right)
    case '<=': return numeric ? nl <= nr : String(left) <= String(right)
    default: return false
  }
}

// ── Aggregate computation ──

function computeAggregate(fn, arg, rows) {
  if (fn === 'COUNT' && arg === '*') return rows.length
  if (fn === 'COUNT_DISTINCT') {
    const vals = rows.map((r) => r[arg]).filter((v) => v != null)
    return new Set(vals.map(String)).size
  }
  const vals = rows.map((r) => r[arg]).filter((v) => v != null).map(Number).filter((n) => !isNaN(n))
  if (vals.length === 0) return null
  switch (fn) {
    case 'COUNT': return vals.length
    case 'SUM': return +(vals.reduce((a, b) => a + b, 0)).toFixed(2)
    case 'AVG': return +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)
    case 'MIN': return Math.min(...vals)
    case 'MAX': return Math.max(...vals)
    default: return null
  }
}

// ── Column alias extraction from expression string ──

function exprColumnName(expr) {
  const { raw, alias } = parseAlias(expr)
  return alias || raw
}

// ── JOIN logic ──

function joinRows(leftRows, leftCols, rightRows, rightCols, joinType, conditions) {
  const type = (joinType || 'JOIN').toUpperCase()
  const result = []

  const nullRight = {}
  rightCols.forEach((c) => { nullRight[c] = null })
  const nullLeft = {}
  leftCols.forEach((c) => { nullLeft[c] = null })

  // Parse conditions: [{ left: 'tbl.col', right: 'tbl2.col', compOp: '=' }]
  const matchers = (conditions || []).filter((c) => c.left && c.right).map((c) => ({
    leftCol: c.left.includes('.') ? c.left.split('.').pop() : c.left,
    rightCol: c.right.includes('.') ? c.right.split('.').pop() : c.right,
    op: c.compOp || '=',
  }))

  const matches = (lr, rr) => {
    if (matchers.length === 0) return true // CROSS JOIN
    return matchers.every((m) => compare(lr[m.leftCol], m.op, rr[m.rightCol]))
  }

  if (type === 'CROSS JOIN') {
    for (const lr of leftRows) {
      for (const rr of rightRows) {
        result.push({ ...lr, ...rr })
      }
    }
    return result
  }

  const rightMatched = new Set()

  for (const lr of leftRows) {
    let hasMatch = false
    for (let ri = 0; ri < rightRows.length; ri++) {
      if (matches(lr, rightRows[ri])) {
        result.push({ ...lr, ...rightRows[ri] })
        hasMatch = true
        rightMatched.add(ri)
      }
    }
    if (!hasMatch && (type === 'LEFT JOIN' || type === 'LEFT OUTER JOIN' || type === 'FULL JOIN' || type === 'FULL OUTER JOIN')) {
      result.push({ ...lr, ...nullRight })
    }
  }

  if (type === 'RIGHT JOIN' || type === 'RIGHT OUTER JOIN' || type === 'FULL JOIN' || type === 'FULL OUTER JOIN') {
    for (let ri = 0; ri < rightRows.length; ri++) {
      if (!rightMatched.has(ri)) {
        result.push({ ...nullLeft, ...rightRows[ri] })
      }
    }
  }

  return result
}

// ── SET operations ──

function setOperation(op, leftRows, leftCols, rightRows, rightCols) {
  // Use left columns as the canonical column set
  const normalizeRow = (row) => leftCols.map((c) => row[c] !== undefined ? row[c] : null)
  const rowKey = (arr) => arr.map((v) => v == null ? '\0NULL' : String(v)).join('\0')

  switch ((op || '').toUpperCase().replace(/\s+/g, ' ')) {
    case 'UNION ALL':
      return [...leftRows, ...rightRows]
    case 'UNION': {
      const seen = new Set()
      const result = []
      for (const row of [...leftRows, ...rightRows]) {
        const key = rowKey(normalizeRow(row))
        if (!seen.has(key)) { seen.add(key); result.push(row) }
      }
      return result
    }
    case 'INTERSECT': {
      const rightKeys = new Set(rightRows.map((r) => rowKey(normalizeRow(r))))
      return leftRows.filter((r) => rightKeys.has(rowKey(normalizeRow(r))))
    }
    case 'EXCEPT': case 'MINUS': {
      const rightKeys = new Set(rightRows.map((r) => rowKey(normalizeRow(r))))
      return leftRows.filter((r) => !rightKeys.has(rowKey(normalizeRow(r))))
    }
    default:
      return [...leftRows, ...rightRows]
  }
}

// ── Get output columns for a node (what it exposes downstream) ──

function getNodeOutputColumns(data) {
  const selected = data.selectedColumns || []
  if (selected.includes('*')) return data.availableColumns || data.columns || []
  if (selected.length > 0) return selected
  return data.columns || []
}

// ── Main simulation ──

/**
 * Simulate data for a specific node by propagating through the graph.
 *
 * @param {string}   targetNodeId - The node to generate preview data for
 * @param {Object[]} nodes        - All nodes in the graph
 * @param {Object[]} edges        - All edges in the graph
 * @returns {{ columns: string[], rows: any[][], columnTypes: Object }}
 */
export function simulateNodeData(targetNodeId, nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]))

  // Build incoming edges map: nodeId -> [{ sourceId, edge }]
  const incomingMap = new Map()
  const outgoingMap = new Map()
  for (const e of edges) {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) continue
    if (!incomingMap.has(e.target)) incomingMap.set(e.target, [])
    incomingMap.get(e.target).push({ sourceId: e.source, edge: e })
    if (!outgoingMap.has(e.source)) outgoingMap.set(e.source, new Set())
    outgoingMap.get(e.source).add(e.target)
  }

  // Find all ancestors of targetNodeId (BFS upstream) so we only compute what's needed
  const needed = new Set([targetNodeId])
  const queue = [targetNodeId]
  while (queue.length) {
    const nid = queue.shift()
    for (const { sourceId } of (incomingMap.get(nid) || [])) {
      if (!needed.has(sourceId)) {
        needed.add(sourceId)
        queue.push(sourceId)
      }
    }
  }

  // Topological sort (Kahn's) over needed nodes
  const inDeg = new Map()
  for (const nid of needed) inDeg.set(nid, 0)
  for (const e of edges) {
    if (needed.has(e.source) && needed.has(e.target)) {
      inDeg.set(e.target, (inDeg.get(e.target) || 0) + 1)
    }
  }
  const topoQueue = []
  for (const [id, deg] of inDeg) {
    if (deg === 0) topoQueue.push(id)
  }
  const topo = []
  while (topoQueue.length) {
    const cur = topoQueue.shift()
    topo.push(cur)
    for (const e of edges) {
      if (e.source === cur && needed.has(e.target)) {
        inDeg.set(e.target, inDeg.get(e.target) - 1)
        if (inDeg.get(e.target) === 0) topoQueue.push(e.target)
      }
    }
  }
  // Include disconnected needed nodes
  for (const nid of needed) {
    if (!topo.includes(nid)) topo.push(nid)
  }

  // Cache: nodeId -> { columns: string[], rows: object[] (row objects) }
  const cache = new Map()

  for (const nodeId of topo) {
    const node = nodeMap.get(nodeId)
    if (!node) continue
    const d = node.data || {}
    const incoming = incomingMap.get(nodeId) || []

    if (incoming.length === 0 || d.nodeType === 'table') {
      // ── Source node (or table node): seed with dummy data ──
      // Table nodes always seed from their own columns even if they have incoming edges,
      // because they represent persistent storage that always contains data.
      const cols = (d.columns && d.columns.length > 0) ? d.columns : (d.availableColumns || [])
      const types = d.columnTypes || {}
      if (cols.length === 0) {
        cache.set(nodeId, { columns: [], rows: [] })
        continue
      }
      const { rows } = withSeededRandom(nodeId, () => generateDummyRows(cols, types, SEED_ROW_COUNT, 0))
      cache.set(nodeId, { columns: cols, rows: rowsToObjects(cols, rows) })
      continue
    }

    // ── Downstream node: derive from upstream ──
    let rows = []
    let currentCols = []

    // Separate SET operation edges from JOIN edges
    const setEdges = incoming.filter((inc) => (inc.edge.data || {}).setOperation)
    const joinEdges = incoming.filter((inc) => !(inc.edge.data || {}).setOperation)

    // Sort so that non-join edges (FROM/base — no joinType) come first,
    // and edges with joinType (LEFT JOIN, JOIN, etc.) come after.
    // This ensures the base CTE/table is used as FROM, not a joined table.
    joinEdges.sort((a, b) => {
      const aJoin = (a.edge.data || {}).joinType ? 1 : 0
      const bJoin = (b.edge.data || {}).joinType ? 1 : 0
      return aJoin - bJoin
    })

    // Start with FROM (first join edge, or first incoming if all are set ops)
    const fromEdge = joinEdges[0] || incoming[0]
    const fromCache = cache.get(fromEdge.sourceId)
    if (fromCache) {
      rows = fromCache.rows.map((r) => ({ ...r }))
      currentCols = [...fromCache.columns]
    }

    // Apply JOINs (remaining join edges)
    for (let i = 1; i < joinEdges.length; i++) {
      const inc = joinEdges[i]
      const rightCache = cache.get(inc.sourceId)
      if (!rightCache) continue
      const edgeData = inc.edge.data || {}
      const jType = edgeData.joinType || 'JOIN'
      const jConds = edgeData.joinConditions || []
      rows = joinRows(rows, currentCols, rightCache.rows, rightCache.columns, jType, jConds)
      // Merge columns
      for (const c of rightCache.columns) {
        if (!currentCols.includes(c)) currentCols.push(c)
      }
    }

    // Apply SET operations
    for (const inc of setEdges) {
      const rightCache = cache.get(inc.sourceId)
      if (!rightCache) continue
      const op = (inc.edge.data || {}).setOperation || 'UNION ALL'
      rows = setOperation(op, rows, currentCols, rightCache.rows, rightCache.columns)
      for (const c of rightCache.columns) {
        if (!currentCols.includes(c)) currentCols.push(c)
      }
    }

    // Apply WHERE
    if (d.where) {
      rows = rows.filter((row) => evaluateWhere(d.where, row))
    }

    // Determine output columns
    const selected = d.selectedColumns || []
    let outputCols = []
    if (selected.includes('*') || selected.length === 0) {
      outputCols = [...currentCols]
    } else {
      outputCols = selected.filter((c) => currentCols.includes(c))
    }

    // Add own columns that aren't from upstream (user-defined on this node)
    const ownCols = (d.columns && d.columns.length > 0) ? d.columns : (d.availableColumns || [])
    for (const c of ownCols) {
      if (c === '*') continue // wildcard already expanded from upstream
      if (!outputCols.includes(c)) outputCols.push(c)
    }

    // Parse expressions
    const exprs = (d.expressions || []).map((expr) => {
      const { raw, alias } = parseAlias(expr)
      const agg = parseAggregate(raw)
      return { raw, alias, agg, colName: alias || raw }
    })

    // Add expression column names to output
    for (const expr of exprs) {
      if (!outputCols.includes(expr.colName)) outputCols.push(expr.colName)
    }

    // Remove original columns that were renamed via AS alias
    // e.g. "name AS customer_name" means 'name' should not appear in output
    for (const expr of exprs) {
      if (expr.alias && expr.raw !== expr.alias && /^\w+$/.test(expr.raw) && outputCols.includes(expr.raw)) {
        outputCols = outputCols.filter((c) => c !== expr.raw)
      }
    }

    const hasAggregates = exprs.some((e) => e.agg)
    const groupByCols = d.groupBy || []

    if (hasAggregates || groupByCols.length > 0) {
      // ── GROUP BY + aggregates ──
      const groupMap = new Map()
      for (const row of rows) {
        const key = groupByCols.map((c) => row[c] == null ? '\0NULL' : String(row[c])).join('\0')
        if (!groupMap.has(key)) groupMap.set(key, [])
        groupMap.get(key).push(row)
      }

      // If no GROUP BY specified but we have aggregates, treat all rows as one group
      if (groupByCols.length === 0) {
        const allRows = [...rows]
        rows = [buildAggRow({}, exprs, allRows, outputCols)]
      } else {
        const grouped = []
        for (const [, groupRows] of groupMap) {
          const baseRow = {}
          for (const c of groupByCols) {
            baseRow[c] = groupRows[0][c]
          }
          grouped.push(buildAggRow(baseRow, exprs, groupRows, outputCols))
        }
        rows = grouped
      }

      // Apply HAVING
      if (d.having) {
        rows = rows.filter((row) => evaluateWhere(d.having, row))
      }
    } else {
      // ── No aggregation — evaluate non-aggregate expressions per row ──
      for (const expr of exprs) {
        for (const row of rows) {
          row[expr.colName] = evaluateScalarExpr(expr.raw, row)
        }
      }
    }

    // Apply DISTINCT
    if (d.distinct) {
      const seen = new Set()
      const unique = []
      for (const row of rows) {
        const key = outputCols.map((c) => row[c] == null ? '\0NULL' : String(row[c])).join('\0')
        if (!seen.has(key)) { seen.add(key); unique.push(row) }
      }
      rows = unique
    }

    // Apply ORDER BY
    if (d.orderBy && d.orderBy.length > 0) {
      rows.sort((a, b) => {
        for (const { column, direction } of d.orderBy) {
          const av = a[column], bv = b[column]
          if (av == null && bv == null) continue
          if (av == null) return 1
          if (bv == null) return -1
          const na = Number(av), nb = Number(bv)
          const cmp = (!isNaN(na) && !isNaN(nb)) ? na - nb : String(av).localeCompare(String(bv))
          if (cmp !== 0) return (direction || 'ASC').toUpperCase() === 'DESC' ? -cmp : cmp
        }
        return 0
      })
    }

    // Apply LIMIT
    if (d.limit != null && d.limit > 0) {
      rows = rows.slice(0, d.limit)
    }

    // Project to output columns only
    rows = rows.map((row) => {
      const out = {}
      for (const c of outputCols) out[c] = row[c] !== undefined ? row[c] : null
      return out
    })

    cache.set(nodeId, { columns: outputCols, rows })
  }

  // Return result for target node
  const result = cache.get(targetNodeId)
  if (!result) return { columns: [], rows: [], columnTypes: {} }

  const targetData = nodeMap.get(targetNodeId)?.data || {}
  const types = { ...(targetData.availableColumnTypes || {}), ...(targetData.columnTypes || {}) }

  return {
    columns: result.columns,
    rows: objectsToRows(result.columns, result.rows),
    columnTypes: types,
  }
}

// ── Build an aggregated row from a group ──

function buildAggRow(baseRow, exprs, groupRows, outputCols) {
  const row = { ...baseRow }
  for (const expr of exprs) {
    if (expr.agg) {
      row[expr.colName] = computeAggregate(expr.agg.fn, expr.agg.arg, groupRows)
    } else {
      row[expr.colName] = evaluateScalarExpr(expr.raw, groupRows[0] || {})
    }
  }
  // Fill any non-aggregate, non-group-by columns from the first row
  for (const c of outputCols) {
    if (row[c] === undefined && groupRows[0]) {
      row[c] = groupRows[0][c]
    }
  }
  return row
}

// ── Evaluate a scalar (non-aggregate) expression against a row ──
// Best-effort: handles column refs, simple arithmetic, falls back to null

function evaluateScalarExpr(rawExpr, row) {
  if (!rawExpr) return null
  const e = rawExpr.trim()
  // Direct column reference
  if (row.hasOwnProperty(e)) return row[e]
  // Qualified column reference (tbl.col)
  if (e.includes('.') && !e.includes('(')) {
    const col = e.split('.').pop()
    if (row.hasOwnProperty(col)) return row[col]
  }
  // Literal number
  const n = Number(e)
  if (!isNaN(n) && e !== '') return n
  // Literal string
  if (/^'.*'$/.test(e)) return e.slice(1, -1)
  // ── SQL function recognition ──
  const fn = e.match(/^(\w+)\s*\(/)
  if (fn) {
    const name = fn[1].toUpperCase()
    // Timestamp / date / time functions
    if (['CURRENT_TIMESTAMP', 'NOW', 'SYSDATE', 'SYSTIMESTAMP', 'GETDATE', 'LOCALTIMESTAMP'].includes(name))
      return new Date().toISOString().replace('T', ' ').slice(0, 23)
    if (['CURRENT_DATE', 'CURDATE', 'TODAY'].includes(name))
      return new Date().toISOString().slice(0, 10)
    if (['CURRENT_TIME', 'CURTIME'].includes(name))
      return new Date().toISOString().slice(11, 19)
    // String functions
    if (name === 'UPPER') { const arg = extractFnArg(e, row); return arg != null ? String(arg).toUpperCase() : null }
    if (name === 'LOWER') { const arg = extractFnArg(e, row); return arg != null ? String(arg).toLowerCase() : null }
    if (name === 'TRIM') { const arg = extractFnArg(e, row); return arg != null ? String(arg).trim() : null }
    if (name === 'LENGTH' || name === 'LEN') { const arg = extractFnArg(e, row); return arg != null ? String(arg).length : null }
    if (name === 'CONCAT') {
      const args = extractFnArgs(e, row)
      return args.every((a) => a != null) ? args.map(String).join('') : null
    }
    if (name === 'COALESCE') {
      const args = extractFnArgs(e, row)
      return args.find((a) => a != null) ?? null
    }
    if (name === 'IFNULL' || name === 'NVL') {
      const args = extractFnArgs(e, row)
      return args[0] != null ? args[0] : (args[1] ?? null)
    }
    // Numeric functions
    if (name === 'ABS') { const arg = extractFnArg(e, row); return arg != null ? Math.abs(Number(arg)) : null }
    if (name === 'ROUND') {
      const args = extractFnArgs(e, row)
      const v = Number(args[0]), p = args[1] != null ? Number(args[1]) : 0
      return !isNaN(v) ? +v.toFixed(p) : null
    }
    if (name === 'CEIL' || name === 'CEILING') { const arg = extractFnArg(e, row); return arg != null ? Math.ceil(Number(arg)) : null }
    if (name === 'FLOOR') { const arg = extractFnArg(e, row); return arg != null ? Math.floor(Number(arg)) : null }
    // Cast / type conversion — return the inner value
    if (name === 'CAST' || name === 'TRY_CAST' || name === 'TO_NUMBER' || name === 'TO_VARCHAR' || name === 'TO_CHAR'
      || name === 'TO_DATE' || name === 'TO_TIMESTAMP') {
      const arg = extractFnArg(e, row)
      return arg
    }
    // Unrecognised function — return function name as placeholder
    return `<${name}(...)>`
  }
  // Simple arithmetic: col + col, col - col, col * col, col / col
  const arith = e.match(/^(.+?)\s*([+\-*/])\s*(.+)$/)
  if (arith) {
    const left = resolveValue(arith[1].trim(), row)
    const right = resolveValue(arith[3].trim(), row)
    const nl = Number(left), nr = Number(right)
    if (!isNaN(nl) && !isNaN(nr)) {
      switch (arith[2]) {
        case '+': return +(nl + nr).toFixed(4)
        case '-': return +(nl - nr).toFixed(4)
        case '*': return +(nl * nr).toFixed(4)
        case '/': return nr !== 0 ? +(nl / nr).toFixed(4) : null
      }
    }
    // String concatenation with ||
  }
  const concatParts = e.split(/\s*\|\|\s*/)
  if (concatParts.length > 1) {
    const vals = concatParts.map((p) => resolveValue(p.trim(), row))
    return vals.every((v) => v != null) ? vals.map(String).join('') : null
  }
  // ── CASE WHEN ... THEN ... ELSE ... END ──
  const caseMatch = e.match(/^CASE\b(.+)\bEND$/is)
  if (caseMatch) {
    return evaluateCaseExpr(caseMatch[1].trim(), row)
  }
  // Can't evaluate
  return null
}

// Extract single argument from fn(arg)
function extractFnArg(expr, row) {
  const m = expr.match(/^\w+\s*\(\s*(.+?)\s*\)$/)
  if (!m) return null
  return resolveValue(m[1].trim(), row)
}

// Extract multiple comma-separated arguments from fn(arg1, arg2, ...)
function extractFnArgs(expr, row) {
  const m = expr.match(/^\w+\s*\(\s*(.+?)\s*\)$/)
  if (!m) return []
  return m[1].split(',').map((a) => resolveValue(a.trim(), row))
}

/**
 * Evaluate a simple CASE WHEN expression body (content between CASE and END).
 * Supports: WHEN <condition> THEN <value> [WHEN ...] [ELSE <value>]
 * Conditions support: =, !=, <>, IS NULL, IS NOT NULL, OR, AND, and nested COALESCE/functions.
 */
function evaluateCaseExpr(body, row) {
  // Split into WHEN...THEN branches and optional ELSE
  const branches = []
  let elseValue = null

  // Match WHEN ... THEN ... patterns (non-greedy between keywords)
  const whenRe = /\bWHEN\b\s+(.*?)\s+\bTHEN\b\s+(.*?)(?=\s+\bWHEN\b|\s+\bELSE\b|$)/gis
  let wm
  while ((wm = whenRe.exec(body)) !== null) {
    branches.push({ cond: wm[1].trim(), val: wm[2].trim() })
  }

  const elseMatch = body.match(/\bELSE\b\s+(.+)$/is)
  if (elseMatch) {
    elseValue = elseMatch[1].trim()
  }

  for (const branch of branches) {
    if (evaluateCaseCondition(branch.cond, row)) {
      return evaluateScalarExpr(branch.val, row)
    }
  }

  return elseValue != null ? evaluateScalarExpr(elseValue, row) : null
}

/**
 * Evaluate a CASE WHEN condition string.
 * Handles OR/AND, comparison operators, IS NULL, IS NOT NULL, and nested function calls.
 */
function evaluateCaseCondition(cond, row) {
  // Split on OR (top-level only — skip OR inside parentheses)
  const orParts = splitTopLevel(cond, /\bOR\b/i)
  if (orParts.length > 1) {
    return orParts.some((p) => evaluateCaseCondition(p.trim(), row))
  }

  // Split on AND
  const andParts = splitTopLevel(cond, /\bAND\b/i)
  if (andParts.length > 1) {
    return andParts.every((p) => evaluateCaseCondition(p.trim(), row))
  }

  const c = cond.trim()

  // IS NOT NULL
  const notNullMatch = c.match(/^(.+?)\s+IS\s+NOT\s+NULL$/i)
  if (notNullMatch) {
    return evaluateScalarExpr(notNullMatch[1].trim(), row) != null
  }

  // IS NULL
  const nullMatch = c.match(/^(.+?)\s+IS\s+NULL$/i)
  if (nullMatch) {
    return evaluateScalarExpr(nullMatch[1].trim(), row) == null
  }

  // Comparison: left OP right
  const cmpMatch = c.match(/^(.+?)\s*(!=|<>|>=|<=|=|>|<)\s*(.+)$/)
  if (cmpMatch) {
    const left = evaluateScalarExpr(cmpMatch[1].trim(), row)
    const right = evaluateScalarExpr(cmpMatch[3].trim(), row)
    return compare(left, cmpMatch[2], right) === true
  }

  // Bare truthy check
  const v = evaluateScalarExpr(c, row)
  return !!v
}

/**
 * Split a string by a regex pattern, but only at the top level (not inside parentheses).
 */
function splitTopLevel(str, pattern) {
  const parts = []
  let depth = 0
  let last = 0
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '(') depth++
    else if (str[i] === ')') depth--
    else if (depth === 0) {
      // Try to match the pattern at position i
      const sub = str.slice(i)
      const m = sub.match(pattern)
      if (m && m.index === 0) {
        parts.push(str.slice(last, i))
        last = i + m[0].length
        i = last - 1 // will be incremented by for loop
      }
    }
  }
  parts.push(str.slice(last))
  return parts.filter((p) => p.trim())
}
