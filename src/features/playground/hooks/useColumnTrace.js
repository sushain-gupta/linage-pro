import { useMemo, useCallback, useRef } from 'react'
import { useDispatch } from 'react-redux'
import { setActiveColumnTrace } from '../../../store/playgroundSlice'

/**
 * Column lineage tracing: compute which nodes and edges carry a traced column,
 * resolving renames through expressions and selectedColumns AS aliases.
 * Returns trace sets + an onColumnClick toggle handler.
 */
export function useColumnTrace({ showColumnLineage, activeColumnTrace, nodeMap, outgoing, incoming }) {
  const dispatch = useDispatch()
  const activeColumnTraceRef = useRef(null)
  activeColumnTraceRef.current = activeColumnTrace

  const { columnTraceNodeIds, columnTraceEdgeIds, columnTraceColumns } = useMemo(() => {
    if (!showColumnLineage || !activeColumnTrace) {
      return { columnTraceNodeIds: new Set(), columnTraceEdgeIds: new Set(), columnTraceColumns: new Map() }
    }
    const { nodeId: startNodeId, column: tracedCol } = activeColumnTrace
    const traceNodes = new Set([startNodeId])
    const traceEdges = new Set()
    const traceCols = new Map()

    // If user clicked "*", expand to all concrete columns from this node
    let startCols
    if (tracedCol === '*') {
      const startNode = nodeMap.get(startNodeId)
      const sd = startNode?.data
      const concreteColumns = [
        ...(sd?.columns || []),
        ...(sd?.availableColumns || []),
      ].filter((c) => c !== '*')
      if (sd?.expressions) {
        for (const expr of sd.expressions) {
          const m = expr.match(/\bAS\s+(\w+)\s*$/i)
          if (m) concreteColumns.push(m[1])
        }
      }
      const seen = new Set()
      startCols = []
      for (const c of concreteColumns) {
        const lower = c.toLowerCase()
        if (!seen.has(lower)) {
          seen.add(lower)
          startCols.push(c)
        }
      }
      if (startCols.length === 0) startCols = ['*']
    } else {
      startCols = [tracedCol]
    }
    traceCols.set(startNodeId, new Set(startCols))

    // Helper: check if a node has a column directly
    const nodeHasColumnDirect = (node, col) => {
      const d = node?.data
      if (!d) return false
      const colLower = col.toLowerCase()
      if (d.columns?.some((c) => c.toLowerCase() === colLower)) return true
      if (d.availableColumns?.some((c) => c.toLowerCase() === colLower)) return true
      if (d.selectedColumns?.includes('*')) return true
      if (d.selectedColumns?.some((c) => c.toLowerCase() === colLower)) return true
      return false
    }

    // Helper: find columns that flow from parent to child through expressions/renames
    const resolveDownstreamColumns = (childNode, parentCols) => {
      const d = childNode?.data
      if (!d) return new Set()
      const result = new Set()
      const childHasStar = d.columns?.includes('*') || d.selectedColumns?.includes('*')
      for (const col of parentCols) {
        const colLower = col.toLowerCase()
        if (nodeHasColumnDirect(childNode, col)) {
          result.add(col)
          continue
        }
        if (d.expressions) {
          for (const expr of d.expressions) {
            const aliasMatch = expr.match(/\bAS\s+(\w+)\s*$/i)
            if (!aliasMatch) continue
            const alias = aliasMatch[1]
            const body = expr.slice(0, aliasMatch.index).toLowerCase()
            if (body.includes(colLower)) {
              result.add(alias)
              result.add(col)
            }
          }
        }
        if (d.selectedColumns) {
          for (const sc of d.selectedColumns) {
            const renameMatch = sc.match(/^(.+)\s+AS\s+(\w+)\s*$/i)
            if (renameMatch) {
              const src = renameMatch[1].trim().toLowerCase()
              const alias = renameMatch[2]
              if (src === colLower || src.includes(colLower)) {
                result.add(alias)
                result.add(col)
              }
            }
          }
        }
      }
      if (childHasStar && result.size > 0) {
        result.add('*')
      }
      return result
    }

    // Helper: find columns that flow from child back to parent (upstream resolution)
    const resolveUpstreamColumns = (currNode, parentNode, currCols) => {
      const d = currNode?.data
      const result = new Set()
      for (const col of currCols) {
        const colLower = col.toLowerCase()
        if (nodeHasColumnDirect(parentNode, col)) {
          result.add(col)
          continue
        }
        if (d?.expressions) {
          for (const expr of d.expressions) {
            const aliasMatch = expr.match(/\bAS\s+(\w+)\s*$/i)
            if (!aliasMatch) continue
            if (aliasMatch[1].toLowerCase() !== colLower) continue
            const body = expr.slice(0, aliasMatch.index).toLowerCase()
            const pd = parentNode?.data
            const parentColList = [...(pd?.columns || []), ...(pd?.availableColumns || [])]
            for (const pc of parentColList) {
              if (body.includes(pc.toLowerCase())) {
                result.add(pc)
              }
            }
          }
        }
        if (d?.selectedColumns) {
          for (const sc of d.selectedColumns) {
            const renameMatch = sc.match(/^(.+)\s+AS\s+(\w+)\s*$/i)
            if (renameMatch && renameMatch[2].toLowerCase() === colLower) {
              const src = renameMatch[1].trim()
              if (nodeHasColumnDirect(parentNode, src)) {
                result.add(src)
              }
            }
          }
        }
      }
      return result
    }

    // BFS downstream
    const downQueue = [startNodeId]
    const downVisited = new Set([startNodeId])
    while (downQueue.length > 0) {
      const curr = downQueue.shift()
      const currCols = traceCols.get(curr) || new Set()
      const neighbors = outgoing.get(curr) || []
      for (const { nodeId: childId, edgeId } of neighbors) {
        const childNode = nodeMap.get(childId)
        if (!childNode) continue
        const flowingCols = resolveDownstreamColumns(childNode, currCols)
        if (flowingCols.size > 0) {
          traceNodes.add(childId)
          traceEdges.add(edgeId)
          const existing = traceCols.get(childId) || new Set()
          for (const c of flowingCols) existing.add(c)
          traceCols.set(childId, existing)
          if (!downVisited.has(childId)) {
            downVisited.add(childId)
            downQueue.push(childId)
          }
        }
      }
    }

    // BFS upstream
    const upQueue = [startNodeId]
    const upVisited = new Set([startNodeId])
    while (upQueue.length > 0) {
      const curr = upQueue.shift()
      const currCols = traceCols.get(curr) || new Set()
      const currNode = nodeMap.get(curr)
      const neighbors = incoming.get(curr) || []
      for (const { nodeId: parentId, edgeId } of neighbors) {
        const parentNode = nodeMap.get(parentId)
        if (!parentNode) continue
        const flowingCols = resolveUpstreamColumns(currNode, parentNode, currCols)
        if (flowingCols.size > 0) {
          traceNodes.add(parentId)
          traceEdges.add(edgeId)
          const existing = traceCols.get(parentId) || new Set()
          for (const c of flowingCols) existing.add(c)
          traceCols.set(parentId, existing)
          if (!upVisited.has(parentId)) {
            upVisited.add(parentId)
            upQueue.push(parentId)
          }
        }
      }
    }

    return { columnTraceNodeIds: traceNodes, columnTraceEdgeIds: traceEdges, columnTraceColumns: traceCols }
  }, [showColumnLineage, activeColumnTrace, nodeMap, outgoing, incoming])

  // Toggle handler — clicking same column clears the trace
  const onColumnClick = useCallback((nodeId, column) => {
    const act = activeColumnTraceRef.current
    if (act?.nodeId === nodeId && act?.column === column) {
      dispatch(setActiveColumnTrace(null))
    } else {
      dispatch(setActiveColumnTrace({ nodeId, column }))
    }
  }, [dispatch])

  return { columnTraceNodeIds, columnTraceEdgeIds, columnTraceColumns, onColumnClick }
}
