import { useMemo, useCallback, useRef } from 'react'
import { useDispatch } from 'react-redux'
import { setActiveTagTrace } from '../../../store/playgroundSlice'

/**
 * Tag lineage tracing: compute which nodes and edges carry a traced tag.
 * Three modes: regular tag trace, status-aware trace, and edge-based trace.
 * Returns trace sets + an onTagClick toggle handler.
 */
export function useTagTrace({ activeTagTrace, nodes, edges, outgoing, incoming, nodeMap }) {
  const dispatch = useDispatch()
  const activeTagTraceRef = useRef(null)
  activeTagTraceRef.current = activeTagTrace

  const { tagTraceNodeIds, tagTraceEdgeIds } = useMemo(() => {
    if (!activeTagTrace) {
      return { tagTraceNodeIds: new Set(), tagTraceEdgeIds: new Set() }
    }
    const { tag, nodeId: originId, status: traceStatus, mode: traceMode } = activeTagTrace
    const traceNodes = new Set()
    const traceEdges = new Set()
    traceNodes.add(originId)

    if (traceMode === 'edge') {
      // Edge-based trace: follow outgoing edges from origin to leaf nodes,
      // filtering by status. Direct children with hasTagChildren get their
      // derived status from tag-children (matching useStyledNodes logic) so
      // that task nodes are filtered by their own responsibility, not by
      // all graph-reachable leaves through merge points.

      // Helper: compute derived status for a node using tag-children logic
      // (same as useStyledNodes lines 89-128)
      const deriveStatus = (nid) => {
        const nd = nodeMap.get(nid)
        if (!nd || nd.data?.nodeType) return null
        const myLabel = nd.data?.label
        if (!myLabel || nd.data?.taskRole === 'person') return null
        const tagChildStatuses = []
        for (const [cid, cnd] of nodeMap) {
          if (cid === nid) continue
          if (!cnd.data?.nodeType && cnd.data?.tags?.includes(myLabel)) {
            const cOut = outgoing.get(cid)
            const isLeaf = !cOut || cOut.filter(({ nodeId: gid }) => {
              const gn = nodeMap.get(gid)
              return gn && !gn.data?.nodeType
            }).length === 0
            if (isLeaf) tagChildStatuses.push(cnd.data?.status || 'not_started')
          }
        }
        if (tagChildStatuses.length === 0) return null // no tag-children
        if (tagChildStatuses.every((s) => s === 'completed')) return 'completed'
        if (tagChildStatuses.some((s) => s === 'blocked')) return 'blocked'
        if (tagChildStatuses.some((s) => s === 'in_progress')) return 'in_progress'
        if (tagChildStatuses.some((s) => s === 'completed')) return 'in_progress'
        if (tagChildStatuses.some((s) => s === 'review')) return 'review'
        return 'not_started'
      }

      // Step 1: BFS from origin, skipping direct children whose tag-derived
      // status doesn't match the traced status.
      const visited = new Set([originId])
      const queue = [originId]
      const skippedChildren = new Set()
      while (queue.length > 0) {
        const current = queue.shift()
        const neighbors = outgoing.get(current) || []
        for (const { nodeId: neighborId } of neighbors) {
          if (visited.has(neighborId)) continue
          const cn = nodeMap.get(neighborId)
          if (!cn || cn.data?.nodeType) continue
          // For direct children of origin, check tag-derived status
          if (current === originId && traceStatus) {
            const derived = deriveStatus(neighborId)
            if (derived !== null && derived !== traceStatus) {
              skippedChildren.add(neighborId)
              continue
            }
          }
          visited.add(neighborId)
          queue.push(neighborId)
        }
      }

      // Step 2: Compute reachable leaf statuses for each visited node
      const leafStatuses = new Map()
      const computeLeafStatuses = (nid) => {
        if (leafStatuses.has(nid)) return leafStatuses.get(nid)
        const childOut = (outgoing.get(nid) || []).filter(({ nodeId: cid }) => {
          const cn = nodeMap.get(cid)
          return cn && !cn.data?.nodeType && visited.has(cid)
        })
        if (childOut.length === 0) {
          const nd = nodeMap.get(nid)
          const s = new Set([nd?.data?.status || 'not_started'])
          leafStatuses.set(nid, s)
          return s
        }
        const combined = new Set()
        for (const { nodeId: cid } of childOut) {
          for (const s of computeLeafStatuses(cid)) combined.add(s)
        }
        leafStatuses.set(nid, combined)
        return combined
      }
      for (const nid of visited) computeLeafStatuses(nid)

      // Step 3: Find target leaf nodes matching status
      const targetIds = new Set()
      for (const nid of visited) {
        if (nid === originId) continue
        const nd = nodeMap.get(nid)
        if (!nd?.data?.nodeType) {
          const childOut = outgoing.get(nid)
          const isLeaf = !childOut || childOut.filter(({ nodeId: cid }) => {
            const cn = nodeMap.get(cid)
            return cn && !cn.data?.nodeType
          }).length === 0
          if (isLeaf) {
            if (traceStatus) {
              const nodeStatus = nd.data?.status || 'not_started'
              if (nodeStatus === traceStatus) targetIds.add(nid)
            } else {
              targetIds.add(nid)
            }
          }
        }
      }

      // Step 4: Forward BFS collecting all valid incoming edges per node
      const incomingEdges = new Map()
      const prunedVisited = new Set([originId])
      const pQueue = [originId]
      while (pQueue.length > 0) {
        const current = pQueue.shift()
        const neighbors = outgoing.get(current) || []
        for (const { nodeId: neighborId, edgeId } of neighbors) {
          if (!visited.has(neighborId)) continue
          if (traceStatus) {
            const nLeafStatuses = leafStatuses.get(neighborId)
            if (!nLeafStatuses || !nLeafStatuses.has(traceStatus)) continue
          }
          if (!incomingEdges.has(neighborId)) incomingEdges.set(neighborId, [])
          incomingEdges.get(neighborId).push({ fromId: current, edgeId })
          if (prunedVisited.has(neighborId)) continue
          prunedVisited.add(neighborId)
          pQueue.push(neighborId)
        }
      }

      // Step 5: Backward pass from targets to origin
      const backQueue = [...targetIds].filter((t) => incomingEdges.has(t) || t === originId)
      const backVisited = new Set(backQueue)
      while (backQueue.length > 0) {
        const cur = backQueue.shift()
        traceNodes.add(cur)
        if (cur === originId) continue
        for (const { fromId, edgeId } of incomingEdges.get(cur) || []) {
          traceEdges.add(edgeId)
          if (!backVisited.has(fromId)) {
            backVisited.add(fromId)
            backQueue.push(fromId)
          }
        }
      }
      traceNodes.add(originId)
    } else if (traceStatus) {
      // Status-aware trace: find all tagged nodes matching the status,
      // then trace the full edge path from origin to each target

      const targetIds = new Set()
      for (const [nid, nd] of nodeMap) {
        if (nid === originId) continue
        if (!nd.data?.nodeType && nd.data?.tags?.includes(tag)) {
          const nodeStatus = nd.data?.status || 'not_started'
          if (nodeStatus === traceStatus) {
            targetIds.add(nid)
          }
        }
      }

      const allIncoming = new Map() // nodeId → [{ fromId, edgeId }]
      const visited = new Set([originId])
      const queue = [originId]
      while (queue.length > 0) {
        const current = queue.shift()
        const neighbors = outgoing.get(current) || []
        for (const { nodeId: neighborId, edgeId } of neighbors) {
          if (!allIncoming.has(neighborId)) allIncoming.set(neighborId, [])
          if (!visited.has(neighborId)) {
            allIncoming.get(neighborId).push({ fromId: current, edgeId })
            visited.add(neighborId)
            queue.push(neighborId)
          } else if (neighborId !== originId) {
            allIncoming.get(neighborId).push({ fromId: current, edgeId })
          }
        }
      }

      const backQueue = [...targetIds].filter((t) => allIncoming.has(t) || t === originId)
      const backVisited = new Set(backQueue)
      while (backQueue.length > 0) {
        const cur = backQueue.shift()
        traceNodes.add(cur)
        if (cur === originId) continue
        for (const { fromId, edgeId } of allIncoming.get(cur) || []) {
          traceEdges.add(edgeId)
          if (!backVisited.has(fromId)) {
            backVisited.add(fromId)
            backQueue.push(fromId)
          }
        }
      }
      traceNodes.add(originId)
    } else {
      // Regular tag trace (no status filter)

      // Find the task node whose label matches the tag
      let tagNodeId = null
      for (const [nid, nd] of nodeMap) {
        if (nid === originId) continue
        if (nd.data?.label === tag) {
          tagNodeId = nid
          break
        }
      }

      // Find all nodes that have this tag in their tags array
      const targetIds = new Set()
      for (const [nid, nd] of nodeMap) {
        if (nid === originId) continue
        if (!nd.data?.nodeType && nd.data?.tags?.includes(tag)) {
          targetIds.add(nid)
        }
      }
      if (tagNodeId) targetIds.add(tagNodeId)

      // Step 1: Find the edge from origin to the tag node (direct connection)
      const originToTagEdge = edges.find(
        (e) => (e.source === originId && e.target === tagNodeId) ||
               (e.source === tagNodeId && e.target === originId)
      )

      // Step 2: BFS downstream from the tag node only to find paths to targets
      const allIncoming = new Map() // nodeId → [{ fromId, edgeId }]
      const visited = new Set(tagNodeId ? [tagNodeId] : [originId])
      const queue = tagNodeId ? [tagNodeId] : [originId]
      while (queue.length > 0) {
        const current = queue.shift()
        const neighbors = outgoing.get(current) || []
        for (const { nodeId: neighborId, edgeId } of neighbors) {
          if (!allIncoming.has(neighborId)) allIncoming.set(neighborId, [])
          if (!visited.has(neighborId)) {
            allIncoming.get(neighborId).push({ fromId: current, edgeId })
            visited.add(neighborId)
            queue.push(neighborId)
          } else if (neighborId !== originId && neighborId !== tagNodeId) {
            allIncoming.get(neighborId).push({ fromId: current, edgeId })
          }
        }
      }

      // Step 3: Backward pass from targets to tag node
      const backQueue = [...targetIds].filter((t) => allIncoming.has(t) || t === tagNodeId)
      const backVisited = new Set(backQueue)
      while (backQueue.length > 0) {
        const cur = backQueue.shift()
        traceNodes.add(cur)
        if (cur === tagNodeId) continue
        for (const { fromId, edgeId } of allIncoming.get(cur) || []) {
          traceEdges.add(edgeId)
          if (!backVisited.has(fromId)) {
            backVisited.add(fromId)
            backQueue.push(fromId)
          }
        }
      }

      // Step 4: Include origin and the edge connecting origin to tag node
      traceNodes.add(originId)
      if (tagNodeId) {
        traceNodes.add(tagNodeId)
        if (originToTagEdge) traceEdges.add(originToTagEdge.id)
      }
    }

    return { tagTraceNodeIds: traceNodes, tagTraceEdgeIds: traceEdges }
  }, [activeTagTrace, nodes, edges, outgoing, incoming, nodeMap])

  // Toggle handler — clicking same tag on same node clears the trace
  const onTagClick = useCallback((tag, nodeId, status, mode) => {
    const act = activeTagTraceRef.current
    if (act?.tag === tag && act?.nodeId === nodeId && act?.status === status && act?.mode === mode) {
      dispatch(setActiveTagTrace(null))
    } else {
      const payload = { tag, nodeId }
      if (status) payload.status = status
      if (mode) payload.mode = mode
      dispatch(setActiveTagTrace(payload))
    }
  }, [dispatch])

  return { tagTraceNodeIds, tagTraceEdgeIds, onTagClick }
}
