import { toPng } from 'html-to-image'
import JSZip from 'jszip'
import { getDialectConfig } from '../config/sqlDialects'

/**
 * Export nodes and edges as a JSON file download.
 */
export function exportAsJson(nodes, edges, fileName = 'lineage') {
  const data = {
    version: '2.0',
    exportedAt: new Date().toISOString(),
    nodes: nodes.map((n) => ({
      id: n.id,
      label: n.data?.label,
      color: n.data?.color,
      position: n.position,
      data: {
        nodeType: n.data?.nodeType,
        objectType: n.data?.objectType,
        columns: n.data?.columns,
        availableColumns: n.data?.availableColumns,
        selectedColumns: n.data?.selectedColumns,
        expressions: n.data?.expressions,
        groupBy: n.data?.groupBy,
        where: n.data?.where,
        having: n.data?.having,
        orderBy: n.data?.orderBy,
        limit: n.data?.limit,
        distinct: n.data?.distinct,
        columnTypes: n.data?.columnTypes,
        columnConstraints: n.data?.columnConstraints,
        fkReferences: n.data?.fkReferences,
        qualityChecks: n.data?.qualityChecks,
        targetLag: n.data?.targetLag,
        warehouse: n.data?.warehouse,
        mergeConfig: n.data?.mergeConfig,
        subqueryOf: n.data?.subqueryOf,
        snowflakeRef: n.data?.snowflakeRef,
        subtype: n.data?.subtype,
        cteName: n.data?.cteName,
        sourceTable: n.data?.sourceTable,
        alias: n.data?.alias,
        database: n.data?.database,
        schema: n.data?.schema,
        comment: n.data?.comment,
        cluster_by: n.data?.cluster_by,
        copy_grants: n.data?.copy_grants,
        tags: n.data?.tags,
        status: n.data?.status,
        taskRole: n.data?.taskRole,
        dueDate: n.data?.dueDate,
        statusUpdatedAt: n.data?.statusUpdatedAt,
        description: n.data?.description,
        priority: n.data?.priority,
        links: n.data?.links,
        attachments: (n.data?.attachments || []).map(({ id, name, type, size }) => ({ id, name, type, size })),
        visibleFields: n.data?.visibleFields,
        aiDescription: n.data?.aiDescription,
        joins: n.data?.joins,
        joinConditions: n.data?.joinConditions,
        // Airflow-specific fields
        operatorType: n.data?.operatorType,
        params: n.data?.params,
        triggerRule: n.data?.triggerRule,
        pool: n.data?.pool,
        retries: n.data?.retries,
        taskGroup: n.data?.taskGroup,
        varName: n.data?.varName,
        executionTimeout: n.data?.executionTimeout,
      },
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      data: {
        dotted: e.data?.dotted || false,
        type: e.data?.type || 'default',
        joinType: e.data?.joinType || '',
        joinConditions: e.data?.joinConditions || [],
        showAnnotation: e.data?.showAnnotation || false,
        setOperation: e.data?.setOperation || '',
      },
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

  const rows = ['source_node,target_node,node_color,source_x,source_y,target_x,target_y,edge_dotted,edge_type']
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
    const dotted = edge.data?.dotted ? 1 : 0
    const type = edge.data?.type || 'default'
    rows.push(`${sourceLabel},${targetLabel},${color},${sx},${sy},${tx},${ty},${dotted},${type}`)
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
 * Sanitise a label into a valid Python variable name.
 */
function _pyVar(label) {
  return (label || 'task')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/^(\d)/, '_$1')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '') || 'task'
}

/**
 * Map operator type to its likely import path.
 */
const _OPERATOR_IMPORTS = {
  PythonOperator: 'from airflow.operators.python import PythonOperator',
  BashOperator: 'from airflow.operators.bash import BashOperator',
  PostgresOperator: 'from airflow.providers.postgres.operators.postgres import PostgresOperator',
  MySqlOperator: 'from airflow.providers.mysql.operators.mysql import MySqlOperator',
  ExternalTaskSensor: 'from airflow.sensors.external_task import ExternalTaskSensor',
  HttpSensor: 'from airflow.providers.http.sensors.http import HttpSensor',
  S3KeySensor: 'from airflow.providers.amazon.aws.sensors.s3 import S3KeySensor',
  FileSensor: 'from airflow.sensors.filesystem import FileSensor',
  BranchPythonOperator: 'from airflow.operators.python import BranchPythonOperator',
  TriggerDagRunOperator: 'from airflow.operators.trigger_dagrun import TriggerDagRunOperator',
  DummyOperator: 'from airflow.operators.empty import EmptyOperator',
  EmptyOperator: 'from airflow.operators.empty import EmptyOperator',
}

/**
 * Export nodes and edges as an Airflow DAG Python script.
 */
export function exportAsAirflow(nodes, edges, fileName = 'dag') {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]))
  const lines = []

  // Collect operator types used
  const operatorTypes = new Set()
  let needsPythonOp = false
  for (const n of nodes) {
    const op = n.data?.operatorType
    if (op) {
      operatorTypes.add(op)
    } else {
      needsPythonOp = true
    }
  }
  if (needsPythonOp) operatorTypes.add('PythonOperator')

  // Imports
  lines.push('from airflow import DAG')
  lines.push('from datetime import datetime, timedelta')
  const importLines = new Set()
  for (const op of operatorTypes) {
    const known = _OPERATOR_IMPORTS[op]
    if (known) {
      importLines.add(known)
    } else {
      importLines.add(`# from airflow.operators.xxx import ${op}  # TODO: adjust import path`)
    }
  }
  for (const imp of [...importLines].sort()) {
    lines.push(imp)
  }

  // Check if any task uses task_group
  const taskGroupNames = new Set()
  for (const n of nodes) {
    if (n.data?.taskGroup) taskGroupNames.add(n.data.taskGroup)
  }
  if (taskGroupNames.size > 0) {
    lines.push('from airflow.utils.task_group import TaskGroup')
  }

  // DAG definition
  const dagId = fileName.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase()
  lines.push('')
  lines.push('')
  lines.push('default_args = {')
  lines.push('    "owner": "airflow",')
  lines.push('    "start_date": datetime(2024, 1, 1),')
  lines.push('    "retries": 1,')
  lines.push('}')
  lines.push('')
  lines.push(`dag = DAG(`)
  lines.push(`    dag_id="${dagId}",`)
  lines.push('    default_args=default_args,')
  lines.push('    schedule_interval="@daily",')
  lines.push('    catchup=False,')
  lines.push(')')

  // Build var name map (label -> python var)
  const varNames = new Map()
  const usedVars = new Set()
  for (const n of nodes) {
    let v = _pyVar(n.data?.label)
    while (usedVars.has(v)) v += '_'
    usedVars.add(v)
    varNames.set(n.id, v)
  }

  // Task definitions — grouped by task_group when applicable
  lines.push('')
  lines.push('')
  lines.push('# ── Task definitions ──')

  // Group nodes by taskGroup
  const ungrouped = []
  const grouped = new Map() // taskGroup name -> [node, ...]
  for (const n of nodes) {
    const tg = n.data?.taskGroup
    if (tg) {
      if (!grouped.has(tg)) grouped.set(tg, [])
      grouped.get(tg).push(n)
    } else {
      ungrouped.push(n)
    }
  }

  // TaskGroup lookup maps for dependency collapsing
  const nodeToGroup = new Map()   // nodeId -> tgName
  const groupMembers = new Map()  // tgName -> Set of node IDs
  const groupVarNames = new Map() // virtual group nodeId ("__tg__<name>") -> python var
  for (const [tgName, tgNodes] of grouped) {
    const memberIds = new Set(tgNodes.map((n) => n.id))
    groupMembers.set(tgName, memberIds)
    const tgVar = _pyVar(tgName) + '_group'
    const virtualId = `__tg__${tgName}`
    groupVarNames.set(virtualId, tgVar)
    for (const n of tgNodes) nodeToGroup.set(n.id, tgName)
  }

  const emitTask = (n, indent) => {
    const d = n.data || {}
    const v = varNames.get(n.id)
    const taskId = d.label || n.id
    const op = d.operatorType || 'PythonOperator'
    lines.push('')
    if (d.aiDescription) {
      for (const line of d.aiDescription.split('\n')) {
        lines.push(`${indent}# ${line}`)
      }
    }
    lines.push(`${indent}${v} = ${op}(`)
    lines.push(`${indent}    task_id="${taskId}",`)

    // Emit params
    const params = d.params || {}
    const skip = new Set(['task_id', 'dag'])
    for (const [key, val] of Object.entries(params)) {
      if (skip.has(key)) continue
      if (typeof val === 'string') {
        lines.push(`${indent}    ${key}="${val}",`)
      } else {
        lines.push(`${indent}    ${key}=${JSON.stringify(val)},`)
      }
    }

    // If no operatorType, add a placeholder callable
    if (!d.operatorType && op === 'PythonOperator') {
      if (!params.python_callable) {
        lines.push(`${indent}    python_callable=lambda: None,  # TODO: implement`)
      }
    }

    if (d.triggerRule && d.triggerRule !== 'all_success') {
      lines.push(`${indent}    trigger_rule="${d.triggerRule}",`)
    }
    if (d.pool) {
      lines.push(`${indent}    pool="${d.pool}",`)
    }
    if (d.retries != null) {
      lines.push(`${indent}    retries=${d.retries},`)
    }
    if (d.retryDelay != null) {
      lines.push(`${indent}    retry_delay=timedelta(seconds=${d.retryDelay}),`)
    }
    if (d.executionTimeout != null) {
      lines.push(`${indent}    execution_timeout=timedelta(seconds=${d.executionTimeout}),`)
    }
    if (d.priorityWeight != null) {
      lines.push(`${indent}    priority_weight=${d.priorityWeight},`)
    }
    if (d.queue) {
      lines.push(`${indent}    queue="${d.queue}",`)
    }
    if (d.dependsOnPast === true) {
      lines.push(`${indent}    depends_on_past=True,`)
    }
    if (d.waitForDownstream === true) {
      lines.push(`${indent}    wait_for_downstream=True,`)
    }
    lines.push(`${indent}    dag=dag,`)
    lines.push(`${indent})`)
  }

  // Emit ungrouped tasks
  for (const n of ungrouped) {
    emitTask(n, '')
  }

  // Emit grouped tasks inside TaskGroup context managers
  for (const [tgName, tgNodes] of grouped) {
    const tgVar = _pyVar(tgName) + '_group'
    lines.push('')
    lines.push(`with TaskGroup("${tgName}", dag=dag) as ${tgVar}:`)
    for (const n of tgNodes) {
      emitTask(n, '    ')
    }
  }

  // Dependencies — emit in topological order with chained expressions
  lines.push('')
  lines.push('')
  lines.push('# ── Dependencies ──')

  // Helper: resolve a node ID to its virtual group ID if it belongs to a TaskGroup
  const resolveId = (id) => {
    const tg = nodeToGroup.get(id)
    return tg ? `__tg__${tg}` : id
  }

  // Helper: get the python variable name for an ID (real or virtual group)
  const getVar = (id) => groupVarNames.get(id) || varNames.get(id)

  // Separate dotted (cross-dependency) edges from normal edges
  const dottedEdgeSet = new Set() // "resolvedSrc->resolvedTgt"
  const normalEdges = []
  const crossDepTargets = new Set() // resolved IDs that receive at least one dotted edge
  for (const e of edges) {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) continue
    if (e.data?.dotted) {
      const src = resolveId(e.source)
      const tgt = resolveId(e.target)
      if (src !== tgt) {
        dottedEdgeSet.add(`${src}->${tgt}`)
        crossDepTargets.add(tgt)
      }
    } else {
      normalEdges.push(e)
    }
  }

  // Build adjacency maps from normal edges only
  // When TaskGroups exist, collapse member nodes into a single virtual group node
  // so dependency chains reference the group variable instead of individual tasks.
  const downstream = new Map() // nodeId -> Set of downstream nodeIds
  const upstream = new Map()   // nodeId -> Set of upstream nodeIds

  for (const e of normalEdges) {
    const src = resolveId(e.source)
    const tgt = resolveId(e.target)
    // Skip intra-group edges (both nodes in the same TaskGroup)
    if (src === tgt) continue
    if (!downstream.has(src)) downstream.set(src, new Set())
    downstream.get(src).add(tgt)
    if (!upstream.has(tgt)) upstream.set(tgt, new Set())
    upstream.get(tgt).add(src)
  }

  // Topological sort (Kahn's algorithm) — use ALL edges (normal + dotted) for ordering
  const allDownstream = new Map()
  const allUpstream = new Map()
  for (const e of edges) {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) continue
    const src = resolveId(e.source)
    const tgt = resolveId(e.target)
    if (src === tgt) continue // skip intra-group
    if (!allDownstream.has(src)) allDownstream.set(src, new Set())
    allDownstream.get(src).add(tgt)
    if (!allUpstream.has(tgt)) allUpstream.set(tgt, new Set())
    allUpstream.get(tgt).add(src)
  }
  // Collect all IDs including virtual group IDs
  const realIds = [...nodeMap.keys()].filter((id) => !nodeToGroup.has(id))
  const virtualIds = [...groupVarNames.keys()]
  const allIds = [...realIds, ...virtualIds]
  const inDegree = new Map()
  for (const id of allIds) inDegree.set(id, allUpstream.has(id) ? allUpstream.get(id).size : 0)
  const queue = allIds.filter((id) => inDegree.get(id) === 0)
  const topoOrder = []
  while (queue.length) {
    const n = queue.shift()
    topoOrder.push(n)
    if (allDownstream.has(n)) {
      for (const child of allDownstream.get(n)) {
        inDegree.set(child, inDegree.get(child) - 1)
        if (inDegree.get(child) === 0) queue.push(child)
      }
    }
  }

  // Helper: format a group of node ids as a >> token
  // Uses getVar to resolve both real node IDs and virtual TaskGroup IDs
  const fmtGroup = (ids) => {
    if (ids.length === 1) return getVar(ids[0])
    return `[${ids.map((id) => getVar(id)).join(', ')}]`
  }

  // Build chains: walk topo order, greedily extend chains of >> groups.
  // A "group" is either a single node or a fan-out/fan-in set.
  // We chain A >> B when A's downstream set equals exactly the upstream set of B
  // and those downstream nodes all share the same upstream set.
  const emittedEdges = new Set() // "srcId->tgtId"

  // For each node in topo order, try to start a chain if it has unemitted downstream edges
  for (const startId of topoOrder) {
    if (!downstream.has(startId)) continue
    // Skip if all edges from this node are already emitted
    const unemitted = [...downstream.get(startId)].filter((t) => !emittedEdges.has(`${startId}->${t}`))
    if (unemitted.length === 0) continue

    // Determine the starting group: if startId has multiple upstreams that all
    // share the same downstream set, start with that fan-in group
    const startUps = upstream.get(startId)
    let chainGroups = []
    let currentGroupIds

    if (startUps && startUps.size > 1) {
      // Check if all upstreams of startId share startId's downstream set as well
      // (i.e. they were part of a fan-in that hasn't been emitted)
      const fanInSources = [...startUps].filter((s) => !emittedEdges.has(`${s}->${startId}`))
      if (fanInSources.length > 1) {
        // This is a fan-in into startId — emit [sources] as the first group
        chainGroups.push(fanInSources)
        for (const s of fanInSources) emittedEdges.add(`${s}->${startId}`)
        chainGroups.push([startId])
        currentGroupIds = [startId]
      } else {
        currentGroupIds = [startId]
        chainGroups.push([startId])
      }
    } else {
      currentGroupIds = [startId]
      chainGroups.push([startId])
    }

    // Extend the chain forward
    while (true) {
      // Collect all unemitted downstream targets of every node in the current group
      const nextTargets = new Set()
      for (const id of currentGroupIds) {
        if (!downstream.has(id)) continue
        for (const t of downstream.get(id)) {
          if (!emittedEdges.has(`${id}->${t}`)) nextTargets.add(t)
        }
      }
      if (nextTargets.size === 0) break

      const nextArr = [...nextTargets]

      // Verify: every node in currentGroup goes to every node in nextTargets (cross-product)
      // and every node in nextTargets has exactly currentGroup as its unemitted upstreams
      let canChain = true
      for (const id of currentGroupIds) {
        const ds = downstream.has(id) ? [...downstream.get(id)].filter((t) => !emittedEdges.has(`${id}->${t}`)) : []
        if (ds.length !== nextArr.length || !nextArr.every((t) => ds.includes(t))) {
          canChain = false
          break
        }
      }
      if (canChain) {
        for (const tgt of nextArr) {
          const tgtUps = upstream.get(tgt)
          if (tgtUps) {
            const unemittedUps = [...tgtUps].filter((s) => !emittedEdges.has(`${s}->${tgt}`))
            if (unemittedUps.length !== currentGroupIds.length || !currentGroupIds.every((s) => unemittedUps.includes(s))) {
              canChain = false
              break
            }
          }
        }
      }

      if (!canChain) break

      // Mark edges as emitted
      for (const id of currentGroupIds) {
        for (const t of nextArr) {
          emittedEdges.add(`${id}->${t}`)
        }
      }

      chainGroups.push(nextArr)
      currentGroupIds = nextArr

      // Stop extending through nodes that receive cross-dependencies (dotted edges)
      // — their downstream should start a new chain
      if (nextArr.some((t) => crossDepTargets.has(t))) break
    }

    // Only emit if chain has at least 2 groups (i.e. at least one >> )
    if (chainGroups.length >= 2) {
      lines.push(chainGroups.map((g) => fmtGroup(g)).join(' >> '))

       // If chain ends at a cross-dep target, emit its dotted edges right after
      const lastGroup = chainGroups[chainGroups.length - 1]
      for (const tgt of lastGroup) {
        if (crossDepTargets.has(tgt)) {
          // dottedEdgeSet already uses resolved IDs
          for (const key of [...dottedEdgeSet]) {
            const [src, t] = key.split('->')
            if (t === tgt) {
              lines.push(`${getVar(src)} >> ${getVar(t)}`)
              dottedEdgeSet.delete(key)
            }
          }
        }
      }
    }
  }

  // Safety net: emit any normal edges that weren't covered by chains
  // Use resolved IDs so TaskGroup members map to the group variable
  for (const e of normalEdges) {
    const src = resolveId(e.source)
    const tgt = resolveId(e.target)
    if (src === tgt) continue // skip intra-group
    if (!emittedEdges.has(`${src}->${tgt}`)) {
      lines.push(`${getVar(src)} >> ${getVar(tgt)}`)
      emittedEdges.add(`${src}->${tgt}`)
    }
  }

  // Emit any remaining dotted edges not already placed after their target chain
  for (const key of dottedEdgeSet) {
    const [src, tgt] = key.split('->')
    lines.push(`${getVar(src)} >> ${getVar(tgt)}`)
  }

  lines.push('')

  // Download
  const code = lines.join('\n')
  const blob = new Blob([code], { type: 'text/x-python' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName.replace(/\s+/g, '_')}.py`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Generate SQL from the canvas graph as a string (pure function, no side effects).
 *
 * Strategy:
 *  1. Topological sort of the graph.
 *  2. Classify nodes: source (no upstream edges) vs derived (has upstream).
 *  3. For each derived node, build a SELECT using edge-level join metadata,
 *     selectedColumns, expressions, WHERE, GROUP BY.
 *  4. exportMode 'create' wraps each derived node in CREATE OR REPLACE {objectType}.
 *     exportMode 'select' emits bare SELECT queries.
 *  5. Source table nodes with columns get a CREATE TABLE stub in 'create' mode.
 *
 * @returns {string} The generated SQL string, or empty string if no nodes.
 */
export function generateSql(nodes, edges, exportMode = 'create', boardType = 'snowflake') {
  if (!nodes.length) return ''

  const dialectConfig = getDialectConfig(boardType)
  const quoteChar = dialectConfig.validation.quoteChar // '"' for Snowflake/PG, '`' for MySQL/BQ
  const ddlTemplates = dialectConfig.ddlTemplates

  const nodeMap = new Map(nodes.map((n) => [n.id, n]))

  // ── Edge lookup: targetId -> [{ sourceId, edge }] (incoming edges per node) ──
  const incomingEdges = new Map()
  // ── Adjacency for topo sort ──
  const childrenMap = new Map()
  const parentSet = new Map()

  for (const e of edges) {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) continue
    if (!childrenMap.has(e.source)) childrenMap.set(e.source, new Set())
    childrenMap.get(e.source).add(e.target)
    if (!parentSet.has(e.target)) parentSet.set(e.target, new Set())
    parentSet.get(e.target).add(e.source)
    if (!incomingEdges.has(e.target)) incomingEdges.set(e.target, [])
    incomingEdges.get(e.target).push({ sourceId: e.source, edge: e })
  }

  // ── Kahn's topological sort ──
  const inDeg = new Map()
  for (const n of nodes) inDeg.set(n.id, parentSet.has(n.id) ? parentSet.get(n.id).size : 0)
  const queue = nodes.filter((n) => inDeg.get(n.id) === 0).map((n) => n.id)
  const topo = []
  while (queue.length) {
    const cur = queue.shift()
    topo.push(cur)
    if (childrenMap.has(cur)) {
      for (const ch of childrenMap.get(cur)) {
        inDeg.set(ch, inDeg.get(ch) - 1)
        if (inDeg.get(ch) === 0) queue.push(ch)
      }
    }
  }
  // Include disconnected nodes
  for (const n of nodes) {
    if (!topo.includes(n.id)) topo.push(n.id)
  }

  // ── Helpers ──
  // Short alias for column qualification: alias > last segment of dotted label > full label
  const _columnAlias = (n) => {
    const d = n.data || {}
    if (d.alias) return d.alias.split('\n')[0].replace(/\s+/g, '_')
    const raw = (d.label || d.cteName || n.id).split('\n')[0].replace(/\s+/g, '_')
    // If label is SF-style qualified (DB.SCHEMA.TABLE = 3+ segments), use last segment
    const parts = raw.split('.').filter(Boolean)
    if (parts.length >= 3) return parts[parts.length - 1]
    return raw
  }

  const _label = (n) => {
    const d = n.data || {}
    return (d.alias || d.label || d.cteName || n.id).split('\n')[0].replace(/\s+/g, '_')
  }

  // Full table name for FROM/JOIN clauses — emits "full_name AS alias" when alias differs from full name
  const _fromRef = (n) => {
    const d = n.data || {}
    const fullName = (d.label || d.cteName || n.id).split('\n')[0].replace(/\s+/g, '_')
    const alias = _columnAlias(n)
    // If alias differs from the full name (either explicit alias or auto-derived from dotted name)
    if (alias !== fullName) return `${fullName} AS ${alias}`
    return fullName
  }

  const _qualifiedName = (n) => {
    const d = n.data || {}
    const parts = []
    if (d.database) parts.push(d.database)
    if (d.schema) parts.push(d.schema)
    parts.push(_label(n))
    return parts.join('.')
  }

  // Build ON clause string from edge data (supports joinConditions array and legacy joinCondition string)
  const _buildOnClause = (edgeData) => {
    // New format: array of { left, right, operator, compOp }
    if (Array.isArray(edgeData.joinConditions) && edgeData.joinConditions.length > 0) {
      const filled = edgeData.joinConditions.filter((c) => c.left && c.right)
      if (filled.length === 0) return ''
      return filled.map((c, i) => {
        const expr = `${c.left} ${c.compOp || '='} ${c.right}`
        if (i === 0) return expr
        return `${c.operator || 'AND'} ${expr}`
      }).join(' ')
    }
    // Legacy format: single string
    if (edgeData.joinCondition) return edgeData.joinCondition
    return ''
  }

  const _objectTypeSql = (objectType) => {
    // Check if the dialect supports this object type
    const supported = dialectConfig.objectTypes.some((t) => t.key === objectType)
    switch (objectType) {
      case 'VIEW': return 'VIEW'
      case 'MATERIALIZED_VIEW': return 'MATERIALIZED VIEW'
      case 'ICEBERG': return supported ? 'ICEBERG TABLE' : 'TABLE'
      case 'EXTERNAL_TABLE': return supported ? 'EXTERNAL TABLE' : 'TABLE'
      case 'DYNAMIC_TABLE': return supported ? 'DYNAMIC TABLE' : 'TABLE'
      case 'FOREIGN_TABLE': return supported ? 'FOREIGN TABLE' : 'TABLE'
      case 'MERGE': return 'MERGE'
      case 'TRUNCATE': return 'TRUNCATE'
      default: return 'TABLE'
    }
  }

  // Append dialect-specific DDL trailing clauses (CLUSTER BY, COMMENT, etc.)
  const _appendDdlClauses = (d, out) => {
    if (boardType === 'snowflake') {
      if (d.cluster_by) out.push(`CLUSTER BY (${d.cluster_by})`)
      if (d.tags) out.push(`WITH TAG (${d.tags})`)
      if (d.comment) out.push(`COMMENT = '${d.comment.replace(/'/g, "''")}'`)
    } else if (boardType === 'postgresql') {
      if (d.tablespace) out.push(`TABLESPACE ${d.tablespace}`)
      if (d.inherits) out.push(`INHERITS (${d.inherits})`)
      if (d.comment) out.push(`;\nCOMMENT ON TABLE ${_qualifiedName({ data: d })} IS '${d.comment.replace(/'/g, "''")}'`)
    } else if (boardType === 'mysql') {
      // MySQL engine/charset handled in ddlTemplate; comment as inline option
      if (d.comment) out.push(`COMMENT = '${d.comment.replace(/'/g, "''")}'`)
    } else if (boardType === 'bigquery') {
      if (d.partition_by) out.push(`PARTITION BY ${d.partition_by}`)
      if (d.cluster_by) out.push(`CLUSTER BY ${d.cluster_by}`)
      if (d.options) out.push(`OPTIONS (${d.options})`)
    }
  }

  // Build the SELECT column list for a node
  // When incoming has multiple edges (JOINs), qualify columns with source table names
  const _selectList = (d, incoming = []) => {
    const parts = []
    const hasJoins = incoming.length > 1

    // Build a map: column name → source table label (for qualification)
    let colSourceMap = null
    if (hasJoins) {
      colSourceMap = new Map()
      for (const inc of incoming) {
        const srcNode = nodeMap.get(inc.sourceId)
        if (!srcNode) continue
        const srcLabel = _columnAlias(srcNode)
        const sd = srcNode.data || {}
        const srcSelected = sd.selectedColumns || []
        let srcCols
        if (srcSelected.includes('*')) {
          srcCols = sd.availableColumns || sd.columns || []
        } else if (srcSelected.length > 0) {
          srcCols = srcSelected
        } else {
          srcCols = sd.columns || []
        }
        // Also add expression aliases
        const srcExprs = (sd.expressions || []).map((expr) => {
          const asMatch = expr.match(/\bAS\s+(\w+)\s*$/i)
          return asMatch ? asMatch[1] : expr
        })
        for (const col of [...srcCols, ...srcExprs]) {
          // First table wins for ambiguous columns
          if (!colSourceMap.has(col)) colSourceMap.set(col, srcLabel)
        }
      }
    }

    const qualify = (col) => {
      if (!hasJoins || !colSourceMap) return col
      // Already qualified (contains a dot)
      if (col.includes('.')) return col
      const src = colSourceMap.get(col)
      return src ? `${src}.${col}` : col
    }

    // Node's own manually-defined columns first (not inherited from upstream)
    const ownCols = d.columns || []
    const available = new Set(d.availableColumns || [])
    for (const col of ownCols) {
      if (!available.has(col)) {
        parts.push(col)
      }
    }
    // Selected columns from upstream
    const sel = d.selectedColumns || []
    if (sel.length === 1 && sel[0] === '*') {
      parts.push('*')
    } else if (sel.length > 0) {
      parts.push(...sel.map(qualify))
    }
    // Expressions (computed columns)
    const exprs = d.expressions || []
    if (exprs.length > 0) {
      parts.push(...exprs)
    }
    return parts.length > 0 ? parts.join(',\n       ') : '*'
  }

  const lines = []
  lines.push(`-- SQL exported from Lineage Pro (${dialectConfig.label})`)
  lines.push(`-- Generated: ${new Date().toISOString()}`)
  lines.push(`-- Mode: ${exportMode === 'create' ? 'CREATE statements' : 'SELECT queries'}`)
  lines.push('')

  // ── Collect CTE nodes ──
  const cteNodeIds = new Set()
  for (const id of topo) {
    const n = nodeMap.get(id)
    if (n.data?.subtype === 'cte' || n.data?.objectType === 'CTE') cteNodeIds.add(id)
  }

  // ── Collect subquery nodes (rendered inline, skipped from top-level emission) ──
  const subqueryNodeIds = new Set()
  const subqueriesByParent = new Map() // parentId -> [nodeId, ...]
  for (const id of topo) {
    const n = nodeMap.get(id)
    const parentId = n.data?.subqueryOf
    if (parentId && nodeMap.has(parentId)) {
      subqueryNodeIds.add(id)
      if (!subqueriesByParent.has(parentId)) subqueriesByParent.set(parentId, [])
      subqueriesByParent.get(parentId).push(id)
    }
  }

  // Helper: render a subquery node as an inline SELECT string
  const _renderSubquery = (subId) => {
    const sn = nodeMap.get(subId)
    const sd = sn.data || {}
    const subIncoming = incomingEdges.get(subId) || []
    const subJoinEdges = subIncoming.filter((inc) => !(inc.edge.data || {}).setOperation)
    const subFirst = subJoinEdges[0] || subIncoming[0]
    const subFrom = subFirst ? _fromRef(nodeMap.get(subFirst.sourceId)) : (sd.sourceTable || '...')
    const subSelect = _selectList(sd, subIncoming)
    const parts = [`SELECT ${sd.distinct ? 'DISTINCT ' : ''}${subSelect}`, `FROM ${subFrom}`]
    if (sd.where) parts.push(`WHERE ${sd.where}`)
    if (sd.groupBy?.length > 0) parts.push(`GROUP BY ${sd.groupBy.join(', ')}`)
    if (sd.having) parts.push(`HAVING ${sd.having}`)
    if (sd.orderBy?.length > 0) parts.push(`ORDER BY ${sd.orderBy.map((r) => `${r.column} ${r.direction || 'ASC'}`).join(', ')}`)
    if (sd.limit != null) parts.push(`LIMIT ${sd.limit}`)
    return `(\n    ${parts.join('\n    ')}\n  )`
  }

  // ── Process nodes in topo order ──
  let statementCount = 0
  for (const id of topo) {
    const n = nodeMap.get(id)
    const d = n.data || {}
    const hasParents = parentSet.has(id) && parentSet.get(id).size > 0
    const isSource = !hasParents
    const incoming = incomingEdges.get(id) || []

    // ── Source nodes (no upstream) ──
    if (isSource) {
      if (exportMode === 'create' && d.nodeType === 'table' && d.columns?.length > 0) {
        if (statementCount > 0) lines.push('')
        if (d.aiDescription) {
          for (const line of d.aiDescription.split('\n')) lines.push(`-- ${line}`)
        }
        const objType = _objectTypeSql(d.objectType)
        const name = _qualifiedName(n)
        const defaultType = dialectConfig.dataTypes[0] || 'VARCHAR'
        const types = d.columnTypes || {}
        const constraints = d.columnConstraints || {}
        const fkRefs = d.fkReferences || {}

        // Build FK constraint lines to append after columns
        const fkLines = []
        d.columns.forEach((col) => {
          const cc = constraints[col] || []
          if (cc.includes('FK') && fkRefs[col]) {
            const ref = fkRefs[col]
            const dotIdx = ref.lastIndexOf('.')
            if (dotIdx > 0) {
              const refTable = ref.substring(0, dotIdx)
              const refCol = ref.substring(dotIdx + 1)
              fkLines.push(`  FOREIGN KEY (${col}) REFERENCES ${refTable}(${refCol})`)
            }
          }
        })

        const colLines = d.columns.map((col, i) => {
          const colType = types[col] || defaultType
          const cc = constraints[col] || []
          const inlineParts = []
          if (cc.includes('PK')) inlineParts.push('PRIMARY KEY')
          if (cc.includes('NOT_NULL')) inlineParts.push('NOT NULL')
          if (cc.includes('UNIQUE')) inlineParts.push('UNIQUE')
          const suffix = inlineParts.length > 0 ? ' ' + inlineParts.join(' ') : ''
          const isLast = i === d.columns.length - 1 && fkLines.length === 0
          const comma = isLast ? '' : ','
          return `  ${col} ${colType}${suffix}${comma}`
        }).join('\n')

        // Append FK lines (if any)
        const allColLines = fkLines.length > 0
          ? colLines + '\n' + fkLines.map((fk, i) => fk + (i < fkLines.length - 1 ? ',' : '')).join('\n')
          : colLines

        // Use DDL template if available for this object type
        if (ddlTemplates[d.objectType]) {
          const ddl = ddlTemplates[d.objectType](name, allColLines, d)
          lines.push(ddl)
        } else {
          // Fallback: generic CREATE
          const copyGrants = (boardType === 'snowflake' && d.copy_grants) ? ' COPY GRANTS' : ''
          lines.push(`CREATE OR REPLACE ${objType} ${name}${copyGrants} (`)
          lines.push(allColLines)
          lines.push(')')
          _appendDdlClauses(d, lines)
          lines[lines.length - 1] += ';'
        }
        statementCount++
      }
      continue
    }

    // ── CTE nodes: will be emitted as part of a WITH block ──
    // Skip standalone emission; they'll be collected below
    if (cteNodeIds.has(id)) continue

    // ── Subquery nodes: rendered inline within their parent, skip top-level emission ──
    if (subqueryNodeIds.has(id)) continue

    // ── Derived nodes (have upstream parents) ──
    if (statementCount > 0) {
      lines.push('')
    }

    // Node description as SQL comment
    if (d.aiDescription) {
      for (const line of d.aiDescription.split('\n')) lines.push(`-- ${line}`)
    }

    // ── MERGE statement (special path) ──
    if (d.objectType === 'MERGE') {
      const mc = d.mergeConfig || {}
      const targetName = _qualifiedName(n)
      const sourceNode = incoming[0] ? nodeMap.get(incoming[0].sourceId) : null
      const sourceName = sourceNode ? _fromRef(sourceNode) : '...'
      const matchCond = mc.matchCondition || '...'

      lines.push(`MERGE INTO ${targetName}`)
      lines.push(`USING ${sourceName}`)
      lines.push(`  ON ${matchCond}`)

      if (mc.whenMatched) {
        lines.push(`WHEN MATCHED THEN`)
        // Indent each line of the user-supplied clause
        for (const wl of mc.whenMatched.split('\n')) {
          lines.push(`  ${wl}`)
        }
      }
      if (mc.whenNotMatched) {
        lines.push(`WHEN NOT MATCHED THEN`)
        for (const wl of mc.whenNotMatched.split('\n')) {
          lines.push(`  ${wl}`)
        }
      }
      if (!mc.whenMatched && !mc.whenNotMatched) {
        lines.push(`WHEN MATCHED THEN`)
        lines.push(`  UPDATE SET ... -- TODO: define matched action`)
        lines.push(`WHEN NOT MATCHED THEN`)
        lines.push(`  INSERT (...) VALUES (...) -- TODO: define not-matched action`)
      }

      lines[lines.length - 1] += ';'
      statementCount++
      continue
    }

    // ── TRUNCATE statement (special path) ──────────────────────────
    if (d.objectType === 'TRUNCATE') {
      const targetName = _qualifiedName(n)
      const ifExists = d.truncateConfig?.ifExists ? ' IF EXISTS' : ''
      lines.push(`TRUNCATE TABLE${ifExists} ${targetName};`)
      statementCount++
      continue
    }

    // Collect CTEs that feed into this node's subgraph
    const relatedCtes = []
    const visited = new Set()
    const collectCtes = (nodeId) => {
      if (visited.has(nodeId)) return
      visited.add(nodeId)
      if (cteNodeIds.has(nodeId)) relatedCtes.push(nodeId)
      const pars = parentSet.get(nodeId)
      if (pars) for (const pid of pars) collectCtes(pid)
    }
    collectCtes(id)

    // Emit WITH block if CTEs are referenced
    if (relatedCtes.length > 0) {
      // Order CTEs by topo order
      const orderedCtes = topo.filter((tid) => relatedCtes.includes(tid))
      lines.push('WITH')
      orderedCtes.forEach((cteId, idx) => {
        const cn = nodeMap.get(cteId)
        const cd = cn.data || {}
        const cteName = cd.cteName || _label(cn)
        const cteIncoming = incomingEdges.get(cteId) || []
        const cteSrc = cteIncoming.length > 0 ? _fromRef(nodeMap.get(cteIncoming[0].sourceId)) : (cd.sourceTable || '...')
        const comma = idx < orderedCtes.length - 1 ? ',' : ''

        lines.push(`  ${cteName} AS (`)
        lines.push(`    SELECT ${_selectList(cd, cteIncoming)}`)
        lines.push(`    FROM ${cteSrc}`)
        if (cd.where) lines.push(`    WHERE ${cd.where}`)
        if (cd.groupBy?.length > 0) lines.push(`    GROUP BY ${cd.groupBy.join(', ')}`)
        lines.push(`  )${comma}`)
      })
      lines.push('')
    }

    // Determine FROM and JOINs from incoming edges
    // Separate join edges from set-operation edges
    const joinEdges = incoming.filter((inc) => !(inc.edge.data || {}).setOperation)
    const setOpEdges = incoming.filter((inc) => (inc.edge.data || {}).setOperation)

    // First join edge = FROM, rest = JOINs
    const selectList = _selectList(d, incoming)
    const firstIncoming = joinEdges[0] || incoming[0]
    const fromSource = firstIncoming
      ? _fromRef(nodeMap.get(firstIncoming.sourceId))
      : (d.sourceTable || '...')

    // CREATE wrapper
    if (exportMode === 'create') {
      const objType = _objectTypeSql(d.objectType)
      const name = _qualifiedName(n)
      const copyGrants = (boardType === 'snowflake' && d.copy_grants) ? ' COPY GRANTS' : ''
      if (d.objectType === 'DYNAMIC_TABLE' && boardType === 'snowflake') {
        lines.push(`CREATE OR REPLACE ${objType} ${name}${copyGrants}`)
        lines.push(`  TARGET_LAG = '${d.targetLag || 'DOWNSTREAM'}'`)
        lines.push(`  WAREHOUSE = ${d.warehouse || '...'}`)
        lines.push('AS')
      } else if (boardType === 'postgresql' && d.objectType === 'MATERIALIZED_VIEW') {
        lines.push(`CREATE MATERIALIZED VIEW ${name} AS`)
      } else if (boardType === 'postgresql' && d.objectType === 'TABLE') {
        lines.push(`CREATE TABLE ${name} AS`)
      } else {
        lines.push(`CREATE OR REPLACE ${objType} ${name}${copyGrants} AS`)
      }
    }

    lines.push(`SELECT ${d.distinct ? 'DISTINCT ' : ''}${selectList}`)
    lines.push(`FROM ${fromSource}`)

    // JOINs from additional join edges (skip first which is FROM, and skip set-op edges)
    for (let i = 1; i < joinEdges.length; i++) {
      const inc = joinEdges[i]
      const ed = inc.edge.data || {}
      const joinType = ed.joinType || 'JOIN'
      const joinTable = _fromRef(nodeMap.get(inc.sourceId))
      const onClause = _buildOnClause(ed)
      if (onClause) {
        lines.push(`${joinType} ${joinTable} ON ${onClause}`)
      } else {
        lines.push(`${joinType} ${joinTable}`)
      }
    }

    // Also apply join from first edge if it has joinType/joinConditions
    if (firstIncoming && joinEdges.length === 1 && !firstIncoming.edge.data?.setOperation) {
      const ed = firstIncoming.edge.data || {}
      const onClause = _buildOnClause(ed)
      if (ed.joinType && onClause) {
        lines.push(`-- Edge annotation: ${ed.joinType} ON ${onClause}`)
      }
    }

    if (d.where) lines.push(`WHERE ${d.where}`)
    if (d.groupBy?.length > 0) lines.push(`GROUP BY ${d.groupBy.join(', ')}`)
    if (d.having) lines.push(`HAVING ${d.having}`)
    if (d.orderBy?.length > 0) lines.push(`ORDER BY ${d.orderBy.map((r) => `${r.column} ${r.direction || 'ASC'}`).join(', ')}`)
    if (d.limit != null) lines.push(`LIMIT ${d.limit}`)

    // Inline subqueries: render child subquery nodes as comments showing the SQL they produce
    // Users reference these in WHERE clauses (e.g. WHERE col IN (SELECT ...))
    const childSubs = subqueriesByParent.get(id)
    if (childSubs && childSubs.length > 0) {
      lines.push(`-- Subqueries available for ${_label(n)}:`)
      for (const subId of childSubs) {
        const subNode = nodeMap.get(subId)
        const subLabel = _label(subNode)
        lines.push(`-- ${subLabel}: ${_renderSubquery(subId).replace(/\n/g, '\n--   ')}`)
      }
    }

    // Set operation edges: each generates UNION ALL / UNION / INTERSECT / EXCEPT + SELECT from that source
    for (const setInc of setOpEdges) {
      const sed = setInc.edge.data || {}
      const setOp = sed.setOperation || 'UNION ALL'
      const setSource = nodeMap.get(setInc.sourceId)
      const setSourceData = setSource?.data || {}
      const setSourceRef = _fromRef(setSource)
      const setSourceSelectList = _selectList(setSourceData, incomingEdges.get(setInc.sourceId) || [])
      lines.push(`${setOp}`)
      lines.push(`SELECT ${setSourceSelectList}`)
      lines.push(`FROM ${setSourceRef}`)
      if (setSourceData.where) lines.push(`WHERE ${setSourceData.where}`)
      if (setSourceData.groupBy?.length > 0) lines.push(`GROUP BY ${setSourceData.groupBy.join(', ')}`)
    }

    // DDL clauses (only in create mode)
    if (exportMode === 'create') {
      _appendDdlClauses(d, lines)
    }

    // Append semicolon to last line
    lines[lines.length - 1] += ';'
    statementCount++
  }

  // ── Fallback: if nothing was emitted ──
  if (statementCount === 0) {
    lines.push('-- No SQL could be generated from this graph.')
    lines.push('-- Ensure nodes have columns, expressions, or WHERE/GROUP BY clauses.')
  }

  return lines.join('\n')
}

/**
 * Export the SQL canvas graph as a .sql file download.
 * Thin wrapper around generateSql that triggers a browser download.
 */
export function exportAsSql(nodes, edges, fileName = 'query', exportMode = 'create', boardType = 'snowflake') {
  const sql = generateSql(nodes, edges, exportMode, boardType)
  if (!sql) return
  const blob = new Blob([sql], { type: 'text/sql' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName.replace(/\s+/g, '_')}.sql`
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

/**
 * Helper: generate SQL content for a single workspace file.
 * If the file is modified, regenerates SQL from current nodes/edges.
 * If unmodified, returns the original stored content.
 */
function getFileSQL(filePath, fileMeta, allNodes, allEdges, boardType) {
  if (!fileMeta.modified && fileMeta.content) {
    return fileMeta.content
  }
  return regenerateFileSQL(fileMeta, allNodes, allEdges, boardType)
}

/**
 * Always regenerate SQL for a workspace file from current graph state.
 * Used by diff viewer to get the "current" version regardless of modified flag.
 */
export function regenerateFileSQL(fileMeta, allNodes, allEdges, boardType) {
  const fileNodeIds = new Set(fileMeta.nodeIds || [])
  if (fileNodeIds.size === 0) return ''
  const fileNodes = allNodes.filter((n) => fileNodeIds.has(n.id))
  const fileEdges = allEdges.filter(
    (e) => fileNodeIds.has(e.source) && fileNodeIds.has(e.target)
  )
  return generateSql(fileNodes, fileEdges, 'create', boardType)
}

/**
 * Export the entire workspace as a ZIP file.
 * Each file is placed at its original relative path with regenerated or original SQL.
 */
export async function exportWorkspaceAsZip(
  files,
  nodes,
  edges,
  boardType,
  boardName = 'workspace'
) {
  const zip = new JSZip()

  for (const [filePath, fileMeta] of Object.entries(files)) {
    const sql = getFileSQL(filePath, fileMeta, nodes, edges, boardType)
    if (sql) {
      zip.file(filePath, sql)
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' })
  const safeName = boardName.replace(/[^a-zA-Z0-9_-]/g, '_')
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${safeName}_workspace.zip`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Export a single workspace file as a .sql download.
 */
export function exportWorkspaceFile(
  filePath,
  files,
  nodes,
  edges,
  boardType
) {
  const fileMeta = files[filePath]
  if (!fileMeta) return

  const sql = getFileSQL(filePath, fileMeta, nodes, edges, boardType)
  if (!sql) return

  const fileName = filePath.split('/').pop().replace(/\.[^.]+$/, '') || 'export'
  const blob = new Blob([sql], { type: 'text/sql;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${fileName}.sql`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
