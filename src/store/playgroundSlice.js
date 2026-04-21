import { createSlice, current } from '@reduxjs/toolkit'
import { applyNodeChanges, applyEdgeChanges, addEdge } from 'reactflow'
import { autoLayout, layoutEdgeHandles } from '../utils/autoLayout'
import { isSqlDialect } from '../config/sqlDialects'

const MAX_HISTORY = 50
const MAX_SNAPSHOTS = 30

function pushUndo(state) {
  const snapshot = {
    nodes: current(state.nodes),
    edges: current(state.edges),
  }
  state.undoStack = [...state.undoStack.slice(-MAX_HISTORY + 1), snapshot]
  state.redoStack = []
}

// Compute a case-insensitive qualified name for duplicate detection.
// Matches the export logic: database.schema.label (or alias).
function qualifiedNodeName(d) {
  const parts = []
  if (d.database) parts.push(d.database.trim().toUpperCase())
  if (d.schema) parts.push(d.schema.trim().toUpperCase())
  parts.push((d.alias || d.label || '').trim().toUpperCase())
  return parts.join('.')
}

// Check if any other SQL node in `nodes` has the same qualified name.
function hasDuplicateName(nodes, excludeId, qName) {
  if (!qName) return false
  return nodes.some(
    (n) => n.id !== excludeId && n.data?.nodeType === 'table' && qualifiedNodeName(n.data) === qName,
  )
}

// Recompute availableColumns for all downstream nodes by walking edges.
// Each node inherits columns from ALL upstream parents (via edges targeting it).
// Source nodes (no incoming edges) keep their own `columns` as the canonical list.
function propagateColumns(state) {
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]))
  // Build incoming-edges map: nodeId -> [sourceNodeId, ...]
  const incoming = new Map()
  for (const edge of state.edges) {
    if (!incoming.has(edge.target)) incoming.set(edge.target, [])
    incoming.get(edge.target).push(edge.source)
  }
  // Topological order via Kahn's algorithm
  const inDegree = new Map(state.nodes.map((n) => [n.id, 0]))
  for (const edge of state.edges) {
    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1)
  }
  const queue = []
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id)
  }
  const order = []
  while (queue.length > 0) {
    const id = queue.shift()
    order.push(id)
    for (const edge of state.edges) {
      if (edge.source === id) {
        inDegree.set(edge.target, inDegree.get(edge.target) - 1)
        if (inDegree.get(edge.target) === 0) queue.push(edge.target)
      }
    }
  }
  // Walk in topo order and propagate
  for (const nodeId of order) {
    const node = nodeMap.get(nodeId)
    if (!node) continue
    const parents = incoming.get(nodeId) || []
    if (parents.length === 0) continue // source node — columns are user-defined
    // Collect all columns from upstream parents (deduplicated, preserving order)
    const seen = new Set()
    const available = []
    const availableTypes = {}
    for (const parentId of parents) {
      const parent = nodeMap.get(parentId)
      if (!parent) continue
      // Parent's output columns: determined by what it selects/defines
      const pd = parent.data
      const parentSelected = pd.selectedColumns || []
      let parentCols
      if (parentSelected.includes('*')) {
        parentCols = pd.availableColumns || pd.columns || []
      } else if (parentSelected.length > 0) {
        parentCols = parentSelected
      } else {
        parentCols = pd.columns || []
      }
      // If parent columns contain "*", expand it from parent's available/columns
      if (parentCols.includes('*')) {
        const expanded = pd.availableColumns && pd.availableColumns.length > 0
          ? pd.availableColumns
          : (pd.columns || []).filter((c) => c !== '*')
        parentCols = expanded
      }
      const parentExprs = (pd.expressions || []).map((expr) => {
        // Extract alias from "expr AS alias" pattern
        const asMatch = expr.match(/\bAS\s+(\w+)\s*$/i)
        return asMatch ? asMatch[1] : expr
      })
      // Merge parent's own columnTypes + inherited availableColumnTypes
      const parentTypes = { ...(pd.availableColumnTypes || {}), ...(pd.columnTypes || {}) }
      for (const col of [...parentCols, ...parentExprs]) {
        if (col !== '*' && !seen.has(col)) {
          seen.add(col)
          available.push(col)
          if (parentTypes[col]) availableTypes[col] = parentTypes[col]
        }
      }
    }
    node.data.availableColumns = available
    node.data.availableColumnTypes = availableTypes
    // Clean up selectedColumns: remove any that are no longer available (unless '*')
    if (node.data.selectedColumns && !node.data.selectedColumns.includes('*')) {
      node.data.selectedColumns = node.data.selectedColumns.filter(
        (c) => available.includes(c)
      )
    }
  }
}

/**
 * Sync tags on all nodes after edge changes.
 * - Person nodes with direct task connections: auto-set tags to those task labels.
 * - Person nodes with only person connections (child members): tags stay manual
 *   (the + tag dropdown in the UI provides upstream task labels as suggestions).
 * - Non-person nodes: remove orphaned tags referencing unreachable upstream labels.
 */
function syncTagsFromEdges(state) {
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]))
  const incoming = new Map()
  const outgoing = new Map()
  for (const edge of state.edges) {
    if (!incoming.has(edge.target)) incoming.set(edge.target, [])
    incoming.get(edge.target).push(edge.source)
    if (!outgoing.has(edge.source)) outgoing.set(edge.source, [])
    outgoing.get(edge.source).push(edge.target)
  }

  for (const node of state.nodes) {
    if (node.data?.taskRole === 'person') {
      // Collect directly connected task labels (both edge directions)
      const neighborIds = [
        ...(outgoing.get(node.id) || []),
        ...(incoming.get(node.id) || []),
      ]
      const directTaskLabels = []
      for (const nid of neighborIds) {
        const nd = nodeMap.get(nid)
        if (nd && !nd.data?.nodeType && nd.data?.taskRole !== 'person' && nd.data?.label) {
          directTaskLabels.push(nd.data.label)
        }
      }

      if (directTaskLabels.length > 0) {
        // Has direct task connections — auto-manage tags to match
        const uniqueLabels = [...new Set(directTaskLabels)]
        const prev = node.data.tags || []
        if (prev.length !== uniqueLabels.length || !prev.every((t, i) => t === uniqueLabels[i])) {
          node.data.tags = uniqueLabels
        }
      } else {
        // Only person connections (child member) — clean tags that are no longer
        // reachable upstream, but don't auto-add. User picks from + tag dropdown.
        const tags = node.data?.tags
        if (tags && tags.length > 0) {
          const reachable = new Set()
          const visited = new Set([node.id])
          const queue = [...(incoming.get(node.id) || []), ...(outgoing.get(node.id) || [])]
          for (const pid of queue) visited.add(pid)
          while (queue.length > 0) {
            const cur = queue.shift()
            const curNode = nodeMap.get(cur)
            if (curNode && curNode.data?.label && curNode.data?.taskRole !== 'person') {
              reachable.add(curNode.data.label)
            }
            for (const pid of [...(incoming.get(cur) || []), ...(outgoing.get(cur) || [])]) {
              if (!visited.has(pid)) {
                visited.add(pid)
                queue.push(pid)
              }
            }
          }
          const cleaned = tags.filter((t) => reachable.has(t))
          if (cleaned.length !== tags.length) {
            node.data.tags = cleaned
          }
        }
      }
    } else {
      // Non-person nodes: remove tags referencing unreachable upstream labels
      const tags = node.data?.tags
      if (!tags || tags.length === 0) continue

      const reachable = new Set()
      const visited = new Set([node.id])
      const queue = (incoming.get(node.id) || []).slice()
      for (const pid of queue) visited.add(pid)
      while (queue.length > 0) {
        const cur = queue.shift()
        const curNode = nodeMap.get(cur)
        if (curNode) {
          const label = curNode.data?.label
          if (label && curNode.data?.taskRole !== 'person') reachable.add(label)
        }
        for (const pid of (incoming.get(cur) || [])) {
          if (!visited.has(pid)) {
            visited.add(pid)
            queue.push(pid)
          }
        }
      }

      const cleaned = tags.filter((t) => reachable.has(t))
      if (cleaned.length !== tags.length) {
        node.data.tags = cleaned
      }
    }
  }
}

const initialState = {
  nodes: [],
  edges: [],
  selectedNodeIds: [],
  selectedEdgeIds: [],
  previewMode: false,
  previewNodeId: null,
  previewEdgeId: null,
  previewDirection: 'all',
  previewAnimate: false,
  newEdgeDotted: false,
  newEdgeType: 'default',
  undoStack: [],
  redoStack: [],
  versionHistory: [],   // Array of { id, label, timestamp, nodes, edges, nodeCount, edgeCount }
  lastSql: '',
  lastLineage: {},
  _lineageAnchors: null,
  _lineageDirection: null,
  customTemplates: [],        // User-saved subgraph templates: [{ id, label, desc, nodes, edges }]
  showColumnLineage: true,    // Column-level lineage — always on
  activeColumnTrace: null,    // { nodeId, column } — currently traced column for column lineage
  activeTagTrace: null,       // { tag, nodeId } — currently traced tag + origin node for directional tag lineage
}

const playgroundSlice = createSlice({
  name: 'playground',
  initialState,
  reducers: {
    // --- Undo / Redo ---
    undo(state) {
      if (state.undoStack.length === 0) return
      const prev = state.undoStack[state.undoStack.length - 1]
      state.redoStack.push({
        nodes: current(state.nodes),
        edges: current(state.edges),
      })
      state.undoStack = state.undoStack.slice(0, -1)
      state.nodes = prev.nodes
      state.edges = prev.edges
      state.selectedNodeIds = []
      state.selectedEdgeIds = []
    },

    redo(state) {
      if (state.redoStack.length === 0) return
      const next = state.redoStack[state.redoStack.length - 1]
      state.undoStack.push({
        nodes: current(state.nodes),
        edges: current(state.edges),
      })
      state.redoStack = state.redoStack.slice(0, -1)
      state.nodes = next.nodes
      state.edges = next.edges
      state.selectedNodeIds = []
      state.selectedEdgeIds = []
    },

    // --- Node operations ---
    addNode: {
      reducer(state, action) {
        pushUndo(state)
        const node = action.payload
        // Auto-suffix SQL node labels to avoid duplicate qualified names
        if (node.data?.nodeType === 'table') {
          let label = node.data.label
          let suffix = 1
          while (hasDuplicateName(state.nodes, node.id, qualifiedNodeName({ ...node.data, label }))) {
            suffix++
            label = `${node.data.label} (${suffix})`
          }
          if (label !== node.data.label) node.data = { ...node.data, label }
        }
        state.nodes.push(node)
        state.selectedNodeIds = [node.id]
        state.selectedEdgeIds = []
        state._lineageAnchors = null
        state._lineageDirection = null
      },
      prepare(position, boardType) {
        const id = `node_${Date.now()}`
        let data
        if (isSqlDialect(boardType)) {
            data = {
              label: 'New Table',
              color: '#10b981',
              nodeType: 'table',
              objectType: 'TABLE',        // TABLE | VIEW | MATERIALIZED_VIEW | etc. (varies by dialect)
              columns: [],                // user-defined columns (source nodes)
              availableColumns: [],        // inherited from upstream (auto-populated on connect)
              selectedColumns: [],         // which availableColumns to include in output ('*' = select all)
              expressions: [],            // computed column expressions (e.g. "SUM(amount) AS total")
              snowflakeRef: '',           // future: qualified table name for DESCRIBE TABLE lookup
              orderBy: [],               // array of { column, direction } for ORDER BY
              limit: null,               // number or null for LIMIT clause
              having: '',                // free-text HAVING clause (after GROUP BY)
              distinct: false,           // SELECT DISTINCT toggle
              columnTypes: {},           // map column name → type string (e.g. { id: 'NUMBER', name: 'VARCHAR' })
              targetLag: '',             // Dynamic Table: target lag value (e.g. '1 HOUR', 'DOWNSTREAM')
              warehouse: '',             // Dynamic Table: warehouse name
              columnConstraints: {},     // map column name → array of constraints: ['PK','FK','NOT_NULL','UNIQUE']
              fkReferences: {},          // map column name → 'other_table.col' for FK columns
              qualityChecks: {},         // map column name → array of DQ labels: ['non-null','positive','unique']
              mergeConfig: null,         // MERGE: { matchCondition, whenMatched, whenNotMatched }
              subqueryOf: '',            // Subquery: parent node ID this subquery belongs to (inline in WHERE/FROM)
            }
        } else if (boardType === 'airflow') {
            data = { label: 'new_task', color: '#3b82f6', nodeType: 'airflow', subtype: 'task', operatorType: 'PythonOperator', varName: '', triggerRule: '', retries: null, executionTimeout: null, visibleFields: [] }
        } else {
            data = { label: 'New Node', color: '#64748b', tags: [], status: 'not_started', taskRole: 'task', dueDate: null, statusUpdatedAt: null, description: '', priority: 'medium', links: [], attachments: [] }
        }
        return {
          payload: {
            id,
            type: 'custom',
            position: position || { x: 250, y: 150 },
            data,
          },
        }
      },
    },

    deleteNode(state, action) {
      const nodeId = action.payload || state.selectedNodeIds[0]
      if (!nodeId) return
      pushUndo(state)
      state.nodes = state.nodes.filter((n) => n.id !== nodeId)
      state.edges = state.edges.filter((e) => e.source !== nodeId && e.target !== nodeId)
      state.selectedNodeIds = state.selectedNodeIds.filter((nid) => nid !== nodeId)
      propagateColumns(state)
      syncTagsFromEdges(state)
    },

    deleteEdge(state, action) {
      const edgeId = action.payload || state.selectedEdgeIds[0]
      if (!edgeId) return
      pushUndo(state)
      state.edges = state.edges.filter((e) => e.id !== edgeId)
      state.selectedEdgeIds = state.selectedEdgeIds.filter((eid) => eid !== edgeId)
      propagateColumns(state)
      syncTagsFromEdges(state)
    },

    deleteSelected(state) {
      if (state.selectedNodeIds.length === 0 && state.selectedEdgeIds.length === 0) return
      pushUndo(state)
      const nodeSet = new Set(state.selectedNodeIds)
      const edgeSet = new Set(state.selectedEdgeIds)
      state.nodes = state.nodes.filter((n) => !nodeSet.has(n.id))
      state.edges = state.edges.filter(
        (e) => !edgeSet.has(e.id) && !nodeSet.has(e.source) && !nodeSet.has(e.target)
      )
      state.selectedNodeIds = []
      state.selectedEdgeIds = []
      propagateColumns(state)
      syncTagsFromEdges(state)
    },

    updateNodeLabel(state, action) {
      const { id, label } = action.payload
      pushUndo(state)
      const node = state.nodes.find((n) => n.id === id)
      if (node) {
        const oldLabel = node.data.label
        node.data = { ...node.data, label }
        // Cascade: rename matching tags on all other nodes
        if (oldLabel && oldLabel !== label) {
          for (const n of state.nodes) {
            if (n.id === id || !n.data.tags) continue
            const idx = n.data.tags.indexOf(oldLabel)
            if (idx !== -1) {
              const newTags = [...n.data.tags]
              newTags[idx] = label
              n.data = { ...n.data, tags: newTags }
            }
          }
        }
      }
    },

    duplicateNode(state, action) {
      if (state.selectedNodeIds.length === 0) return
      pushUndo(state)
      const cursorPos = action.payload
      const newIds = []
      const anchorNode = state.nodes.find(n => n.id === state.selectedNodeIds[0])
      for (const nodeId of state.selectedNodeIds) {
        const source = state.nodes.find((n) => n.id === nodeId)
        if (!source) continue
        const newId = `node_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
        const dupData = { ...source.data }
        // Auto-suffix SQL node labels to avoid duplicate qualified names
        if (dupData.nodeType === 'table') {
          const baseName = dupData.label.replace(/\s+\(copy(?:\s+\d+)?\)$/, '')
          let label = `${baseName} (copy)`
          let suffix = 1
          while (hasDuplicateName(state.nodes, newId, qualifiedNodeName({ ...dupData, label }))) {
            suffix++
            label = `${baseName} (copy ${suffix})`
          }
          dupData.label = label
        }
        let position
        if (cursorPos && anchorNode) {
          const offsetX = source.position.x - anchorNode.position.x
          const offsetY = source.position.y - anchorNode.position.y
          position = { x: cursorPos.x + offsetX, y: cursorPos.y + offsetY }
        } else {
          position = { x: source.position.x + 30, y: source.position.y + 30 }
        }
        state.nodes.push({
          id: newId,
          type: source.type,
          position,
          data: dupData,
        })
        newIds.push(newId)
      }
      state.selectedNodeIds = newIds
      state.selectedEdgeIds = []
    },

    // Add pre-built template nodes+edges to the canvas
    addTemplateNodes(state, action) {
      const { nodes: rawTplNodes, edges: rawTplEdges } = action.payload
      if (!rawTplNodes?.length) return
      pushUndo(state)

      // Auto-layout just the template subgraph so connections route cleanly (LR)
      const laidOutNodes = autoLayout(rawTplNodes, rawTplEdges || [], 'LR')
      const laidOutEdges = layoutEdgeHandles(rawTplEdges || [], 'LR')

      // Re-center the laid-out result at the original intended position
      const origCx = rawTplNodes.reduce((s, n) => s + n.position.x, 0) / rawTplNodes.length
      const origCy = rawTplNodes.reduce((s, n) => s + n.position.y, 0) / rawTplNodes.length
      const newCx = laidOutNodes.reduce((s, n) => s + n.position.x, 0) / laidOutNodes.length
      const newCy = laidOutNodes.reduce((s, n) => s + n.position.y, 0) / laidOutNodes.length
      const dx = origCx - newCx
      const dy = origCy - newCy
      const tplNodes = laidOutNodes.map((n) => ({
        ...n,
        position: { x: n.position.x + dx, y: n.position.y + dy },
      }))
      const tplEdges = laidOutEdges

      for (const n of tplNodes) {
        // Deduplicate label
        if (n.data?.nodeType === 'table') {
          let label = n.data.label
          let suffix = 1
          while (hasDuplicateName(state.nodes, n.id, qualifiedNodeName({ ...n.data, label }))) {
            suffix++
            label = `${n.data.label} (${suffix})`
          }
          if (label !== n.data.label) n.data = { ...n.data, label }
        }
        state.nodes.push(n)
      }
      if (tplEdges?.length) {
        for (const e of tplEdges) state.edges.push(e)
      }
      state.selectedNodeIds = tplNodes.map((n) => n.id)
      state.selectedEdgeIds = []
      state._lineageAnchors = null
      state._lineageDirection = null
      propagateColumns(state)
    },

    updateNodeColor(state, action) {
      const { id, color } = action.payload
      pushUndo(state)
      const node = state.nodes.find((n) => n.id === id)
      if (node) node.data = { ...node.data, color }
    },

    updateSelectedNodesColor(state, action) {
      const color = action.payload
      if (state.selectedNodeIds.length === 0) return
      pushUndo(state)
      const idSet = new Set(state.selectedNodeIds)
      state.nodes = state.nodes.map((n) =>
        idSet.has(n.id) ? { ...n, data: { ...n.data, color } } : n
      )
    },

    // --- ReactFlow callbacks ---
    onNodesChange(state, action) {
      // Filter out selection changes — we manage selection via selectedNodeIds
      const changes = action.payload.filter((c) => c.type !== 'select')
      if (changes.length > 0) state.nodes = applyNodeChanges(changes, state.nodes)
    },

    onEdgesChange(state, action) {
      // Filter out selection changes — we manage selection via selectedEdgeIds
      const changes = action.payload.filter((c) => c.type !== 'select')
      if (changes.length > 0) state.edges = applyEdgeChanges(changes, state.edges)
    },

    onConnect(state, action) {
      const connection = action.payload
      // Prevent duplicate edges between the same source → target pair
      const duplicate = state.edges.some(
        (e) => e.source === connection.source && e.target === connection.target
      )
      if (duplicate) return
      pushUndo(state)
      state.edges = addEdge(
        {
          ...connection,
          type: state.newEdgeType,
          animated: false,
          style: { strokeWidth: 2 },
          data: {
            dotted: state.newEdgeDotted,
            type: state.newEdgeType,
            joinType: '',          // JOIN | LEFT JOIN | RIGHT JOIN | FULL JOIN | CROSS JOIN
            joinConditions: [],    // Array of { left, right } pairs for ON clause
            showAnnotation: false, // whether to show join label on edge
            bendPoints: [],        // Array of { x, y } user-defined bend points
          },
        },
        state.edges
      )
      propagateColumns(state)
      syncTagsFromEdges(state)
    },

    onNodeDragStart(state) {
      pushUndo(state)
    },

    // --- Selection ---
    setSelectedNode(state, action) {
      const id = action.payload
      // Skip if already the sole selection — avoids creating new array references
      if (state.selectedNodeIds.length === 1 && state.selectedNodeIds[0] === id && state.selectedEdgeIds.length === 0 && !state._lineageAnchors) return
      state.selectedNodeIds = [id]
      state.selectedEdgeIds = []
      state._lineageAnchors = null
      state._lineageDirection = null
    },

    toggleSelectedNode(state, action) {
      const id = action.payload
      const idx = state.selectedNodeIds.indexOf(id)
      if (idx >= 0) {
        state.selectedNodeIds.splice(idx, 1)
      } else {
        state.selectedNodeIds.push(id)
      }
      state._lineageAnchors = null
      state._lineageDirection = null
    },

    setSelectedEdge(state, action) {
      state.selectedEdgeIds = [action.payload]
      state.selectedNodeIds = []
      state._lineageAnchors = null
      state._lineageDirection = null
    },

    toggleSelectedEdge(state, action) {
      const id = action.payload
      const idx = state.selectedEdgeIds.indexOf(id)
      if (idx >= 0) {
        state.selectedEdgeIds.splice(idx, 1)
      } else {
        state.selectedEdgeIds.push(id)
      }
      state._lineageAnchors = null
      state._lineageDirection = null
    },

    setSelection(state, action) {
      state.selectedNodeIds = action.payload.nodeIds || []
      state.selectedEdgeIds = action.payload.edgeIds || []
      state._lineageAnchors = null
      state._lineageDirection = null
    },

    clearSelection(state) {
      state.selectedNodeIds = []
      state.selectedEdgeIds = []
      state._lineageAnchors = null
      state._lineageDirection = null
    },

    selectAllNodes(state) {
      state.selectedNodeIds = state.nodes.map((n) => n.id)
      state.selectedEdgeIds = []
    },

    selectAllEdges(state) {
      state.selectedEdgeIds = state.edges.map((e) => e.id)
      state.selectedNodeIds = []
    },

    selectAll(state) {
      state.selectedNodeIds = state.nodes.map((n) => n.id)
      state.selectedEdgeIds = state.edges.map((e) => e.id)
    },

    selectDownstream(state, action) {
      // action.payload = { anchor?: string[] } — optional origin node override
      const anchors = action.payload?.anchor || state._lineageAnchors || state.selectedNodeIds
      if (anchors.length === 0) return

      // If already showing downstream, toggle off → back to just anchors
      if (state._lineageDirection === 'downstream') {
        state.selectedNodeIds = [...anchors]
        state.selectedEdgeIds = []
        state._lineageDirection = null
        state._lineageAnchors = anchors
        return
      }

      const outgoing = new Map()
      for (const e of state.edges) {
        if (!outgoing.has(e.source)) outgoing.set(e.source, [])
        outgoing.get(e.source).push({ nodeId: e.target, edgeId: e.id })
      }
      const visitedNodes = new Set(anchors)
      const visitedEdges = new Set()
      const queue = [...anchors]
      while (queue.length > 0) {
        const cur = queue.shift()
        for (const { nodeId, edgeId } of outgoing.get(cur) || []) {
          visitedEdges.add(edgeId)
          if (!visitedNodes.has(nodeId)) {
            visitedNodes.add(nodeId)
            queue.push(nodeId)
          }
        }
      }
      state.selectedNodeIds = [...visitedNodes]
      state.selectedEdgeIds = [...visitedEdges]
      state._lineageAnchors = [...anchors]
      state._lineageDirection = 'downstream'
    },

    selectUpstream(state, action) {
      const anchors = action.payload?.anchor || state._lineageAnchors || state.selectedNodeIds
      if (anchors.length === 0) return

      // If already showing upstream, toggle off → back to just anchors
      if (state._lineageDirection === 'upstream') {
        state.selectedNodeIds = [...anchors]
        state.selectedEdgeIds = []
        state._lineageDirection = null
        state._lineageAnchors = anchors
        return
      }

      const incoming = new Map()
      for (const e of state.edges) {
        if (!incoming.has(e.target)) incoming.set(e.target, [])
        incoming.get(e.target).push({ nodeId: e.source, edgeId: e.id })
      }
      const visitedNodes = new Set(anchors)
      const visitedEdges = new Set()
      const queue = [...anchors]
      while (queue.length > 0) {
        const cur = queue.shift()
        for (const { nodeId, edgeId } of incoming.get(cur) || []) {
          visitedEdges.add(edgeId)
          if (!visitedNodes.has(nodeId)) {
            visitedNodes.add(nodeId)
            queue.push(nodeId)
          }
        }
      }
      state.selectedNodeIds = [...visitedNodes]
      state.selectedEdgeIds = [...visitedEdges]
      state._lineageAnchors = [...anchors]
      state._lineageDirection = 'upstream'
    },

    selectAllLineage(state) {
      const anchors = state._lineageAnchors || state.selectedNodeIds
      if (anchors.length === 0) return

      // If already showing both, toggle off → back to just anchors
      if (state._lineageDirection === 'both') {
        state.selectedNodeIds = [...anchors]
        state.selectedEdgeIds = []
        state._lineageDirection = null
        state._lineageAnchors = anchors
        return
      }

      const outgoing = new Map()
      const incoming = new Map()
      for (const e of state.edges) {
        if (!outgoing.has(e.source)) outgoing.set(e.source, [])
        outgoing.get(e.source).push({ nodeId: e.target, edgeId: e.id })
        if (!incoming.has(e.target)) incoming.set(e.target, [])
        incoming.get(e.target).push({ nodeId: e.source, edgeId: e.id })
      }
      const visitedNodes = new Set(anchors)
      const visitedEdges = new Set()
      const queue = [...anchors]
      // BFS downstream
      while (queue.length > 0) {
        const cur = queue.shift()
        for (const { nodeId, edgeId } of outgoing.get(cur) || []) {
          visitedEdges.add(edgeId)
          if (!visitedNodes.has(nodeId)) {
            visitedNodes.add(nodeId)
            queue.push(nodeId)
          }
        }
      }
      // BFS upstream from anchors
      const queue2 = [...anchors]
      while (queue2.length > 0) {
        const cur = queue2.shift()
        for (const { nodeId, edgeId } of incoming.get(cur) || []) {
          visitedEdges.add(edgeId)
          if (!visitedNodes.has(nodeId)) {
            visitedNodes.add(nodeId)
            queue2.push(nodeId)
          }
        }
      }
      state.selectedNodeIds = [...visitedNodes]
      state.selectedEdgeIds = [...visitedEdges]
      state._lineageAnchors = [...anchors]
      state._lineageDirection = 'both'
    },

    // Focus a node without clearing lineage (for edge-navigation while lineage is active)
    focusNode(state, action) {
      state.selectedNodeIds = [action.payload]
      state.selectedEdgeIds = []
      // Intentionally preserve _lineageAnchors and _lineageDirection
    },

    // --- Bulk operations ---
    setNodes(state, action) {
      state.nodes = action.payload
    },

    setEdges(state, action) {
      state.edges = action.payload
    },

    loadFromBoard(state, action) {
      const { nodes, edges } = action.payload
      state.nodes = (nodes || []).map((n) => ({
        ...n,
        data: { ...n.data, aiDescLoading: false },
      }))
      state.edges = edges || []
      state.selectedNodeIds = []
      state.selectedEdgeIds = []
      state.previewMode = false
      state.previewNodeId = null
      state.previewEdgeId = null
      state.previewDirection = 'all'
      state._lineageAnchors = null
      state._lineageDirection = null
      state.activeColumnTrace = null
      state.undoStack = []
      state.redoStack = []
      state.versionHistory = []
    },

    replaceGraph(state, action) {
      pushUndo(state)
      const { nodes, edges } = action.payload
      state.nodes = nodes
      state.edges = edges
      state.selectedNodeIds = []
      state.selectedEdgeIds = []
      propagateColumns(state)
    },

    /** Restore specific nodes to their snapshot state (for workspace reset).
     *  Payload: { nodeIds: string[], snapshotNodes: Node[], snapshotEdges: Edge[] }
     *  Replaces node data for the given IDs with snapshot data (preserving current position).
     *  Replaces internal edges between those nodes with snapshot edges. */
    restoreFileNodes(state, action) {
      pushUndo(state)
      const { nodeIds, snapshotNodes, snapshotEdges } = action.payload
      const restoreIds = new Set(nodeIds)
      const snapshotNodeMap = new Map(snapshotNodes.map((n) => [n.id, n]))

      // Replace node data with snapshot, preserving current position
      for (let i = 0; i < state.nodes.length; i++) {
        const node = state.nodes[i]
        if (restoreIds.has(node.id) && snapshotNodeMap.has(node.id)) {
          const snap = snapshotNodeMap.get(node.id)
          state.nodes[i] = { ...snap, position: node.position }
        }
      }

      // Remove existing internal edges between these nodes, then add snapshot edges
      const isInternalEdge = (e) => restoreIds.has(e.source) && restoreIds.has(e.target)
      state.edges = state.edges.filter((e) => !isInternalEdge(e))
      for (const snapEdge of snapshotEdges) {
        state.edges.push(snapEdge)
      }

      propagateColumns(state)
    },

    /** Remove all nodes belonging to a file and their connected edges */
    removeFileNodes(state, action) {
      const { nodeIds } = action.payload
      if (!nodeIds || nodeIds.length === 0) return
      pushUndo(state)
      const removeSet = new Set(nodeIds)
      state.nodes = state.nodes.filter((n) => !removeSet.has(n.id))
      state.edges = state.edges.filter((e) => !removeSet.has(e.source) && !removeSet.has(e.target))
      state.selectedNodeIds = state.selectedNodeIds.filter((nid) => !removeSet.has(nid))
      propagateColumns(state)
    },

    reLayoutNodes(state, action) {
      if (state.nodes.length === 0) return
      pushUndo(state)
      const { direction, align } = action.payload || {}
      if (direction) {
        state.nodes = autoLayout(state.nodes, state.edges, direction, align ? { align } : {})
        state.edges = layoutEdgeHandles(state.edges, direction)
      } else {
        const isSql = state.nodes.some((n) => n.data?.nodeType === 'table')
        state.nodes = autoLayout(state.nodes, state.edges, 'LR', isSql ? {} : { align: 'UL' })
        state.edges = layoutEdgeHandles(state.edges, 'LR')
      }
      // Reset bend points on all edges
      for (const edge of state.edges) {
        if (edge.data?.bendPoints?.length) {
          edge.data = { ...edge.data, bendPoints: [] }
        }
      }
    },

    // --- Preview ---
    togglePreviewMode(state) {
      state.previewMode = !state.previewMode
      state.previewNodeId = null
      state.previewEdgeId = null
      state.previewDirection = 'all'
      state.previewAnimate = false
      state.activeColumnTrace = null
      state.activeTagTrace = null
    },

    setPreviewNode(state, action) {
      state.previewNodeId = action.payload
      state.previewEdgeId = null
    },

    setPreviewEdge(state, action) {
      state.previewEdgeId = action.payload
      state.previewNodeId = null
    },

    setPreviewDirection(state, action) {
      state.previewDirection = action.payload
    },

    togglePreviewAnimate(state) {
      state.previewAnimate = !state.previewAnimate
    },

    // --- Edge style ---
    setNewEdgeDotted(state, action) {
      state.newEdgeDotted = action.payload
    },

    setNewEdgeType(state, action) {
      state.newEdgeType = action.payload
    },

    setSelectedEdgesDotted(state, action) {
      if (state.selectedEdgeIds.length === 0) return
      pushUndo(state)
      const dotted = action.payload
      const idSet = new Set(state.selectedEdgeIds)
      state.edges = state.edges.map((e) =>
        idSet.has(e.id) ? { ...e, data: { ...e.data, dotted } } : e
      )
    },

    setSelectedEdgesType(state, action) {
      if (state.selectedEdgeIds.length === 0) return
      pushUndo(state)
      const type = action.payload
      const idSet = new Set(state.selectedEdgeIds)
      state.edges = state.edges.map((e) =>
        idSet.has(e.id) ? { ...e, type, data: { ...e.data, type } } : e
      )
    },

    setAllEdgesDotted(state, action) {
      pushUndo(state)
      const dotted = action.payload
      state.edges = state.edges.map((e) => ({ ...e, data: { ...e.data, dotted } }))
    },

    setAllEdgesType(state, action) {
      pushUndo(state)
      const type = action.payload
      state.edges = state.edges.map((e) => ({ ...e, type, data: { ...e.data, type } }))
    },

    // --- Misc ---
    setLastSql(state, action) {
      state.lastSql = action.payload
    },

    setLastLineage(state, action) {
      state.lastLineage = action.payload
    },

    // --- Version History (snapshots) ---
    saveSnapshot(state, action) {
      const label = action.payload || `Snapshot ${state.versionHistory.length + 1}`
      const snap = {
        id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        timestamp: Date.now(),
        nodes: current(state.nodes),
        edges: current(state.edges),
        nodeCount: state.nodes.length,
        edgeCount: state.edges.length,
      }
      state.versionHistory = [...state.versionHistory.slice(-(MAX_SNAPSHOTS - 1)), snap]
    },

    restoreSnapshot(state, action) {
      const snapId = action.payload
      const snap = state.versionHistory.find((s) => s.id === snapId)
      if (!snap) return
      pushUndo(state)
      state.nodes = snap.nodes
      state.edges = snap.edges
      state.selectedNodeIds = []
      state.selectedEdgeIds = []
    },

    deleteSnapshot(state, action) {
      const snapId = action.payload
      state.versionHistory = state.versionHistory.filter((s) => s.id !== snapId)
    },

    renameSnapshot(state, action) {
      const { id, label } = action.payload
      const snap = state.versionHistory.find((s) => s.id === id)
      if (snap) snap.label = label
    },

    updateNodeData(state, action) {
      const { nodeId, data } = action.payload
      const node = state.nodes.find((n) => n.id === nodeId)
      if (!node) return
      // Handle __removeField: remove the field from visibleFields and reset its value
      if (data.__removeField) {
        const fieldKey = data.__removeField
        const newData = { ...node.data }
        newData.visibleFields = (newData.visibleFields || []).filter((k) => k !== fieldKey)
        // Reset field value to default
        const resetValues = { pool: '', taskGroup: '', params: {}, retryDelay: null, priorityWeight: null, queue: '', dependsOnPast: false, waitForDownstream: false, schema: '', database: '', alias: '', orderBy: [], limit: null, having: '', distinct: false, columnTypes: {}, targetLag: '', warehouse: '' }
        if (fieldKey in resetValues) newData[fieldKey] = resetValues[fieldKey]
        node.data = newData
        return
      }
      // Auto-track statusUpdatedAt when status changes
      let mergedData = data
      if (data.status !== undefined && data.status !== node.data.status) {
        mergedData = { ...data, statusUpdatedAt: new Date().toISOString() }
      }
      const prevColumns = node.data.columns
      const prevExpressions = node.data.expressions
      node.data = { ...node.data, ...mergedData }
      // Re-propagate if columns or expressions changed (affects downstream availableColumns)
      if (data.columns !== undefined || data.expressions !== undefined) {
        const colsChanged = JSON.stringify(prevColumns) !== JSON.stringify(node.data.columns)
        const exprsChanged = JSON.stringify(prevExpressions) !== JSON.stringify(node.data.expressions)
        if (colsChanged || exprsChanged) propagateColumns(state)
      }
      // Re-sync tags if taskRole changed (task↔person affects auto-managed tags on neighbors)
      if (data.taskRole !== undefined) {
        syncTagsFromEdges(state)
      }
    },

    // Cascade a column rename from a source node to all downstream nodes & edges
    renameColumnCascade(state, action) {
      const { sourceNodeId, oldName, newName } = action.payload
      if (!oldName || !newName || oldName === newName) return

      // Build adjacency list: source -> [target, ...]
      const children = new Map()
      for (const edge of state.edges) {
        if (!children.has(edge.source)) children.set(edge.source, [])
        children.get(edge.source).push(edge.target)
      }

      // BFS to collect all downstream node IDs
      const downstream = new Set()
      const bfsQueue = [sourceNodeId]
      while (bfsQueue.length > 0) {
        const cur = bfsQueue.shift()
        for (const child of children.get(cur) || []) {
          if (!downstream.has(child)) {
            downstream.add(child)
            bfsQueue.push(child)
          }
        }
      }
      if (downstream.size === 0) return

      // Helper: word-boundary replace in a free-text SQL fragment
      const replaceInSql = (str) => {
        if (!str) return str
        const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        return str.replace(new RegExp(`\\b${escaped}\\b`, 'g'), newName)
      }

      // Update downstream nodes
      const nodeMap = new Map(state.nodes.map((n) => [n.id, n]))
      for (const nodeId of downstream) {
        const node = nodeMap.get(nodeId)
        if (!node) continue
        const d = node.data

        // selectedColumns — exact match replacement
        if (d.selectedColumns && !d.selectedColumns.includes('*')) {
          d.selectedColumns = d.selectedColumns.map((c) => (c === oldName ? newName : c))
        }

        // where — free-text SQL
        if (d.where) d.where = replaceInSql(d.where)

        // groupBy — array of column names
        if (Array.isArray(d.groupBy)) {
          d.groupBy = d.groupBy.map((c) => (c === oldName ? newName : c))
        } else if (typeof d.groupBy === 'string' && d.groupBy) {
          d.groupBy = replaceInSql(d.groupBy)
        }

        // having — free-text SQL
        if (d.having) d.having = replaceInSql(d.having)

        // orderBy — array of { column, direction }
        if (Array.isArray(d.orderBy)) {
          d.orderBy = d.orderBy.map((o) => (o.column === oldName ? { ...o, column: newName } : o))
        }

        // expressions — array of SQL strings like "SUM(amount) AS total"
        if (Array.isArray(d.expressions)) {
          d.expressions = d.expressions.map((expr) => replaceInSql(expr))
        }
      }

      // Update edges whose source or target is in the downstream set (or is the source node)
      const affected = new Set([sourceNodeId, ...downstream])
      for (const edge of state.edges) {
        if (!affected.has(edge.source) && !affected.has(edge.target)) continue
        if (!edge.data?.joinConditions) continue
        edge.data.joinConditions = edge.data.joinConditions.map((jc) => ({
          ...jc,
          left: jc.left === oldName ? newName : jc.left,
          right: jc.right === oldName ? newName : jc.right,
        }))
      }

      // Re-propagate availableColumns through the graph
      propagateColumns(state)
    },

    updateEdgeData(state, action) {
      const { edgeId, data } = action.payload
      const edge = state.edges.find((e) => e.id === edgeId)
      if (!edge) return
      edge.data = { ...edge.data, ...data }
    },

    updateMultipleNodesData(state, action) {
      const updates = action.payload
      state.nodes = state.nodes.map((n) =>
        updates[n.id] ? { ...n, data: { ...n.data, ...updates[n.id] } } : n
      )
    },

    setAiDescLoading(state, action) {
      const loading = action.payload
      state.nodes = state.nodes.map((n) => ({
        ...n,
        data: { ...n.data, aiDescLoading: loading },
      }))
    },

    // --- Custom Templates ---
    saveCustomTemplate(state, action) {
      const { label, desc, nodes, edges } = action.payload
      const id = `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      state.customTemplates.push({ id, label, desc, nodes, edges })
    },
    deleteCustomTemplate(state, action) {
      state.customTemplates = state.customTemplates.filter((t) => t.id !== action.payload)
    },

    // --- Column-Level Lineage ---
    toggleColumnLineage(state) {
      state.showColumnLineage = !state.showColumnLineage
      if (!state.showColumnLineage) {
        state.activeColumnTrace = null
      }
    },
    setActiveColumnTrace(state, action) {
      // payload: { nodeId, column } or null
      state.activeColumnTrace = action.payload
    },
    setActiveTagTrace(state, action) {
      // payload: { tag, nodeId } or null
      state.activeTagTrace = action.payload
    },

    // --- Edge Bend Points ---
    addEdgeBendPoint(state, action) {
      const { edgeId, point, index } = action.payload
      const edge = state.edges.find((e) => e.id === edgeId)
      if (!edge) return
      pushUndo(state)
      if (!edge.data) edge.data = {}
      if (!edge.data.bendPoints) edge.data.bendPoints = []
      if (index != null) {
        edge.data.bendPoints.splice(index, 0, point)
      } else {
        edge.data.bendPoints.push(point)
      }
    },
    updateEdgeBendPoint(state, action) {
      const { edgeId, index, point } = action.payload
      const edge = state.edges.find((e) => e.id === edgeId)
      if (!edge?.data?.bendPoints?.[index]) return
      edge.data.bendPoints[index] = point
    },
    removeEdgeBendPoint(state, action) {
      const { edgeId, index } = action.payload
      const edge = state.edges.find((e) => e.id === edgeId)
      if (!edge?.data?.bendPoints) return
      pushUndo(state)
      edge.data.bendPoints.splice(index, 1)
    },
  },
})

export const {
  undo,
  redo,
  addNode,
  deleteNode,
  deleteEdge,
  deleteSelected,
  updateNodeLabel,
  duplicateNode,
  addTemplateNodes,
  updateNodeColor,
  updateSelectedNodesColor,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onNodeDragStart,
  setSelectedNode,
  toggleSelectedNode,
  setSelectedEdge,
  toggleSelectedEdge,
  setSelection,
  clearSelection,
  selectAllNodes,
  selectAllEdges,
  selectAll,
  selectDownstream,
  selectUpstream,
  selectAllLineage,
  focusNode,
  setNodes,
  setEdges,
  loadFromBoard,
  replaceGraph,
  restoreFileNodes,
  removeFileNodes,
  reLayoutNodes,
  togglePreviewMode,
  setPreviewNode,
  setPreviewEdge,
  setPreviewDirection,
  togglePreviewAnimate,
  setNewEdgeDotted,
  setNewEdgeType,
  setSelectedEdgesDotted,
  setSelectedEdgesType,
  setAllEdgesDotted,
  setAllEdgesType,
  setLastSql,
  setLastLineage,
  saveSnapshot,
  restoreSnapshot,
  deleteSnapshot,
  renameSnapshot,
  updateNodeData,
  renameColumnCascade,
  updateEdgeData,
  updateMultipleNodesData,
  setAiDescLoading,
  saveCustomTemplate,
  deleteCustomTemplate,
  toggleColumnLineage,
  setActiveColumnTrace,
  setActiveTagTrace,
  addEdgeBendPoint,
  updateEdgeBendPoint,
  removeEdgeBendPoint,
} = playgroundSlice.actions

// --- Selectors ---
export const selectNodes = (state) => state.playground.nodes
export const selectEdges = (state) => state.playground.edges
export const selectSelectedNodeIds = (state) => state.playground.selectedNodeIds
export const selectSelectedEdgeIds = (state) => state.playground.selectedEdgeIds
export const selectPreviewMode = (state) => state.playground.previewMode
export const selectPreviewNodeId = (state) => state.playground.previewNodeId
export const selectPreviewEdgeId = (state) => state.playground.previewEdgeId
export const selectPreviewDirection = (state) => state.playground.previewDirection
export const selectPreviewAnimate = (state) => state.playground.previewAnimate
export const selectNewEdgeDotted = (state) => state.playground.newEdgeDotted
export const selectNewEdgeType = (state) => state.playground.newEdgeType
export const selectUndoStack = (state) => state.playground.undoStack
export const selectRedoStack = (state) => state.playground.redoStack
export const selectVersionHistory = (state) => state.playground.versionHistory
export const selectLastSql = (state) => state.playground.lastSql
export const selectLastLineage = (state) => state.playground.lastLineage
export const selectCustomTemplates = (state) => state.playground.customTemplates
export const selectShowColumnLineage = (state) => state.playground.showColumnLineage
export const selectActiveColumnTrace = (state) => state.playground.activeColumnTrace
export const selectActiveTagTrace = (state) => state.playground.activeTagTrace
export const selectLineageDirection = (state) => state.playground._lineageDirection

// Exported helpers for component-level duplicate name validation
export { qualifiedNodeName, hasDuplicateName }

export default playgroundSlice.reducer
