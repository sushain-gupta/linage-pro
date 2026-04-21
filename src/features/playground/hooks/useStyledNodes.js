import { useMemo } from 'react'
import { STATUS_COLOR_MAP } from '../../../constants/statusConfig'

/**
 * Style nodes with upstream tags, status derivation, dim/highlight state,
 * column trace columns, tag trace info, and workspace impact indicators.
 */
export function useStyledNodes({
  nodes,
  hasPreviewSelection,
  highlightedNodeIds,
  selectedNodeSet,
  previewMode,
  previewNodeId,
  showColumnLineage,
  activeColumnTrace,
  columnTraceNodeIds,
  columnTraceColumns,
  activeTagTrace,
  tagTraceNodeIds,
  hasImpactAnalysis,
  impactSourceNodeIds,
  impactedNodeIds,
  hasFileSelection,
  wsSelectedFileNodeIds,
  incoming,
  outgoing,
  nodeMap,
  onColumnClick,
  onTagClick,
}) {
  return useMemo(() => {
    const hasColumnTrace = showColumnLineage && activeColumnTrace
    const hasTagTrace = !!activeTagTrace
    return nodes.map((n) => {
      // Upstream tags -- only for generic nodes (no nodeType)
      const isGenericNode = !n.data?.nodeType
      let upTags = null
      let allUpLabels = null
      let autoManagedTags = false
      if (isGenericNode) {
        const parents = incoming.get(n.id) || []
        const isPersonNode = n.data?.taskRole === 'person'

        // Person nodes with direct task connections have auto-managed tags
        if (isPersonNode) {
          const allNeighborIds = [
            ...(outgoing.get(n.id) || []).map(({ nodeId: nid }) => nid),
            ...(parents.map(({ nodeId: pid }) => pid)),
          ]
          const hasDirectTask = allNeighborIds.some((nid) => {
            const nd = nodeMap.get(nid)
            return nd && !nd.data?.nodeType && nd.data?.taskRole !== 'person'
          })
          autoManagedTags = hasDirectTask
        }

        const isFirstChild = !isPersonNode && parents.length > 0 && parents.every(({ nodeId: pid }) => !incoming.has(pid) || incoming.get(pid).length === 0)
        if (!isFirstChild && parents.length > 0) {
          const rootLabels = new Set()
          const visited = new Set([n.id])
          const queue = parents.map(({ nodeId: pid }) => pid)
          for (const pid of queue) visited.add(pid)
          while (queue.length > 0) {
            const cur = queue.shift()
            const curNode = nodeMap.get(cur)
            const curParents = incoming.get(cur) || []
            if (isPersonNode) {
              const label = curNode?.data?.label
              if (label && curNode?.data?.taskRole !== 'person') rootLabels.add(label)
              for (const { nodeId: gpid } of curParents) {
                if (!visited.has(gpid)) {
                  visited.add(gpid)
                  queue.push(gpid)
                }
              }
            } else {
              if (curParents.length === 0) {
                const label = curNode?.data?.label
                if (label && curNode?.data?.taskRole !== 'person') rootLabels.add(label)
              } else {
                for (const { nodeId: gpid } of curParents) {
                  if (!visited.has(gpid)) {
                    visited.add(gpid)
                    queue.push(gpid)
                  }
                }
              }
            }
          }
          const ownTags = new Set(n.data?.tags || [])
          const availableRoots = new Set([...rootLabels].filter((l) => !ownTags.has(l)))
          upTags = availableRoots.size > 0 ? [...availableRoots] : null
          allUpLabels = rootLabels.size > 0 ? [...rootLabels] : null
        }
      }

      // Status derivation
      let isEndNode = false
      let derivedStatus = null
      let statusColor = null
      let statusGroups = null
      let hasTagChildren = false
      if (isGenericNode) {
        const hasOutgoing = outgoing.has(n.id) && outgoing.get(n.id).some(({ nodeId: nid }) => {
          const nd = nodeMap.get(nid)
          return nd && !nd.data?.nodeType && nd.data?.taskRole !== 'person'
        })

        const myLabel = n.data?.label
        const tagChildStatuses = []
        if (myLabel && n.data?.taskRole !== 'person') {
          for (const [nid, nd] of nodeMap) {
            if (nid === n.id) continue
            if (!nd.data?.nodeType && nd.data?.tags?.includes(myLabel)) {
              const childOut = outgoing.get(nid)
              const isLeaf = !childOut || childOut.length === 0
              if (isLeaf) {
                tagChildStatuses.push(nd.data?.status || 'not_started')
              }
            }
          }
        }
        hasTagChildren = tagChildStatuses.length > 0

        const deriveFromStatuses = (statuses) => {
          const counts = {}
          for (const s of statuses) counts[s] = (counts[s] || 0) + 1
          const groups = Object.entries(counts).map(([status, count]) => ({ status, count }))
          let derived
          if (statuses.every((s) => s === 'completed')) derived = 'completed'
          else if (statuses.some((s) => s === 'blocked')) derived = 'blocked'
          else if (statuses.some((s) => s === 'in_progress')) derived = 'in_progress'
          else if (statuses.some((s) => s === 'completed')) derived = 'in_progress'
          else if (statuses.some((s) => s === 'review')) derived = 'review'
          else derived = 'not_started'
          return { derived, groups }
        }

        isEndNode = !hasOutgoing && !hasTagChildren
        if (isEndNode) {
          derivedStatus = n.data?.status || 'not_started'
        } else if (hasTagChildren) {
          const result = deriveFromStatuses(tagChildStatuses)
          derivedStatus = result.derived
          if (result.groups.length > 1) statusGroups = result.groups
        } else {
          const leafStatuses = []
          const vis = new Set([n.id])
          const q = [n.id]
          while (q.length > 0) {
            const cur = q.shift()
            const neighbors = outgoing.get(cur) || []
            for (const { nodeId: nid } of neighbors) {
              if (vis.has(nid)) continue
              vis.add(nid)
              const nd = nodeMap.get(nid)
              if (!nd?.data?.nodeType && nd?.data?.taskRole !== 'person') {
                const childOut = outgoing.get(nid)
                if (!childOut || childOut.length === 0) {
                  leafStatuses.push(nd.data?.status || 'not_started')
                } else {
                  q.push(nid)
                }
              }
            }
          }
          if (leafStatuses.length > 0) {
            const result = deriveFromStatuses(leafStatuses)
            derivedStatus = result.derived
            if (result.groups.length > 1) statusGroups = result.groups
          }
        }
        if (derivedStatus) statusColor = STATUS_COLOR_MAP[derivedStatus] || null
      }

      // Overdue: has dueDate in the past and status is not completed
      const isOverdue = !!(isGenericNode && n.data.dueDate && n.data.status !== 'completed' && new Date(n.data.dueDate) < new Date())

      return {
        ...n,
        selected: selectedNodeSet.has(n.id),
        data: {
          ...n.data,
          color: statusColor || n.data.color,
          isSelected: selectedNodeSet.has(n.id),
          dimmed:
            (hasPreviewSelection && !highlightedNodeIds.has(n.id)) ||
            (hasColumnTrace && !columnTraceNodeIds.has(n.id)) ||
            (hasTagTrace && !tagTraceNodeIds.has(n.id)) ||
            (hasImpactAnalysis && !impactSourceNodeIds.has(n.id) && !impactedNodeIds.has(n.id)) ||
            (hasFileSelection && !hasImpactAnalysis && !wsSelectedFileNodeIds.has(n.id)),
          highlighted: (hasPreviewSelection && highlightedNodeIds.has(n.id)) || (hasImpactAnalysis && impactedNodeIds.has(n.id)),
          previewSelected: previewMode && previewNodeId === n.id,
          impactSource: hasImpactAnalysis && impactSourceNodeIds.has(n.id),
          impactHighlighted: hasImpactAnalysis && impactedNodeIds.has(n.id),
          fileHighlighted: hasFileSelection && !hasImpactAnalysis && wsSelectedFileNodeIds.has(n.id),
          showColumnLineage,
          columnTraceColumns: columnTraceColumns.get(n.id) || null,
          onColumnClick,
          activeTagTrace,
          onTagClick,
          upstreamTags: upTags,
          allUpstreamLabels: allUpLabels,
          autoManagedTags,
          isEndNode,
          derivedStatus,
          statusGroups,
          hasTagChildren,
          isOverdue,
        },
      }
    })
  }, [nodes, hasPreviewSelection, highlightedNodeIds, selectedNodeSet, previewMode, previewNodeId, showColumnLineage, activeColumnTrace, columnTraceNodeIds, columnTraceColumns, activeTagTrace, tagTraceNodeIds, hasImpactAnalysis, impactSourceNodeIds, impactedNodeIds, hasFileSelection, wsSelectedFileNodeIds, incoming, outgoing, nodeMap])
}
