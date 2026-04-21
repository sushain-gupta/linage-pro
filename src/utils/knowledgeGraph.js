/**
 * Knowledge Graph Context Builder
 *
 * Pure utility that extracts structured relational facts from task board
 * nodes and edges. The output is sent alongside raw lineage data to give
 * the AI chatbot a pre-digested understanding of blocking chains, workload,
 * risks, and entity relationships — enabling detailed, manager-level answers.
 */

/* ── Adjacency helpers (pure — mirrors useGraphMaps pattern) ── */

function buildAdjacencyMaps(nodes, edges) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]))
  const incoming = new Map() // nodeId → [{ nodeId, edgeId }]
  const outgoing = new Map() // nodeId → [{ nodeId, edgeId }]

  for (const e of edges) {
    if (!outgoing.has(e.source)) outgoing.set(e.source, [])
    outgoing.get(e.source).push({ nodeId: e.target, edgeId: e.id })
    if (!incoming.has(e.target)) incoming.set(e.target, [])
    incoming.get(e.target).push({ nodeId: e.source, edgeId: e.id })
  }

  return { nodeMap, incoming, outgoing }
}

/* ── Entity profiles ── */

function extractEntityProfiles(nodes, nodeMap, incoming, outgoing) {
  const now = new Date()
  return nodes.map((n) => {
    const d = n.data || {}
    const role = d.taskRole || 'task'
    const isOverdue = !!(d.dueDate && d.status !== 'completed' && new Date(d.dueDate) < now)

    let daysSinceStatusChange = null
    if (d.statusUpdatedAt) {
      daysSinceStatusChange = Math.floor((now - new Date(d.statusUpdatedAt)) / 86400000)
    }

    const upstreamIds = (incoming.get(n.id) || []).map((x) => x.nodeId)
    const downstreamIds = (outgoing.get(n.id) || []).map((x) => x.nodeId)

    const profile = {
      id: n.id,
      label: d.label || n.id,
      role,
      status: d.status || 'not_started',
      priority: d.priority || 'medium',
      dueDate: d.dueDate || null,
      isOverdue,
      daysSinceStatusChange,
      description: d.description || '',
      tags: d.tags || [],
      linkCount: (d.links || []).length,
      attachmentCount: (d.attachments || []).length,
      upstreamCount: upstreamIds.length,
      downstreamCount: downstreamIds.length,
    }

    if (role === 'person') {
      // Person node — gather assigned tasks (downstream task nodes)
      const tasks = downstreamIds
        .map((id) => nodeMap.get(id))
        .filter((nd) => nd && (!nd.data?.taskRole || nd.data.taskRole === 'task'))
        .map((nd) => ({
          id: nd.id,
          label: nd.data?.label || nd.id,
          status: nd.data?.status || 'not_started',
          priority: nd.data?.priority || 'medium',
          isOverdue: !!(nd.data?.dueDate && nd.data.status !== 'completed' && new Date(nd.data.dueDate) < now),
        }))
      profile.assignedTasks = tasks
      profile.taskSummary = summarizeTaskList(tasks)
    } else {
      // Task node — find assigned persons (upstream person nodes)
      const assignees = upstreamIds
        .map((id) => nodeMap.get(id))
        .filter((nd) => nd && nd.data?.taskRole === 'person')
        .map((nd) => nd.data?.label || nd.id)
      profile.assignees = assignees

      // Find upstream blockers — tasks this depends on that aren't completed
      const blockers = upstreamIds
        .map((id) => nodeMap.get(id))
        .filter((nd) => nd && nd.data?.taskRole !== 'person' && nd.data?.status !== 'completed')
        .map((nd) => ({
          id: nd.id,
          label: nd.data?.label || nd.id,
          status: nd.data?.status || 'not_started',
        }))
      profile.blockedBy = blockers
    }

    return profile
  })
}

function summarizeTaskList(tasks) {
  if (!tasks.length) return 'No tasks assigned'
  const counts = {}
  for (const t of tasks) counts[t.status] = (counts[t.status] || 0) + 1
  const parts = Object.entries(counts).map(([s, c]) => `${c} ${s.replace('_', ' ')}`)
  const overdue = tasks.filter((t) => t.isOverdue).length
  let summary = `${tasks.length} task(s): ${parts.join(', ')}`
  if (overdue) summary += ` (${overdue} overdue)`
  return summary
}

/* ── Relationships ── */

function extractRelationships(edges, nodeMap) {
  return edges.map((e) => {
    const src = nodeMap.get(e.source)
    const tgt = nodeMap.get(e.target)
    const srcLabel = src?.data?.label || e.source
    const tgtLabel = tgt?.data?.label || e.target
    const srcRole = src?.data?.taskRole || 'task'
    const tgtRole = tgt?.data?.taskRole || 'task'
    const srcStatus = src?.data?.status || 'not_started'
    const tgtStatus = tgt?.data?.status || 'not_started'

    let description
    if (srcRole === 'person' && tgtRole === 'task') {
      description = `${srcLabel} is assigned to "${tgtLabel}" (${tgtStatus.replace('_', ' ')})`
    } else if (srcRole === 'task' && tgtRole === 'person') {
      description = `"${srcLabel}" (${srcStatus.replace('_', ' ')}) feeds into ${tgtLabel}`
    } else {
      description = `"${srcLabel}" (${srcStatus.replace('_', ' ')}) → "${tgtLabel}" (${tgtStatus.replace('_', ' ')})`
    }

    return { source: srcLabel, target: tgtLabel, sourceStatus: srcStatus, targetStatus: tgtStatus, description }
  })
}

/* ── Blocking chains ── */

function computeBlockingChains(nodeMap, incoming, outgoing) {
  const chains = []

  for (const [id, node] of nodeMap) {
    const status = node.data?.status
    if (status !== 'blocked' && status !== 'not_started') continue

    // Walk upstream to find the root cause
    const chain = []
    const visited = new Set([id])
    const queue = [id]

    while (queue.length > 0) {
      const cur = queue.shift()
      const ups = incoming.get(cur) || []
      for (const { nodeId: upId } of ups) {
        if (visited.has(upId)) continue
        visited.add(upId)
        const upNode = nodeMap.get(upId)
        if (!upNode) continue
        const upStatus = upNode.data?.status || 'not_started'
        const upRole = upNode.data?.taskRole || 'task'
        chain.push({
          id: upId,
          label: upNode.data?.label || upId,
          role: upRole,
          status: upStatus,
          description: upNode.data?.description || '',
        })
        // Continue tracing upstream if the dependency is also not completed
        if (upStatus !== 'completed') {
          queue.push(upId)
        }
      }
    }

    if (chain.length > 0) {
      const nodeLabel = node.data?.label || id
      const nodeRole = node.data?.taskRole || 'task'

      // Build a natural language description of the chain
      const reasons = chain
        .filter((c) => c.status !== 'completed')
        .map((c) => {
          let detail = `"${c.label}" (${c.role}, ${c.status.replace('_', ' ')})`
          if (c.description) detail += ` — note: "${c.description.slice(0, 120)}"`
          return detail
        })

      let text
      if (nodeRole === 'person') {
        text = `${nodeLabel} is blocked because their dependencies are not resolved: ${reasons.join('; ')}`
      } else {
        text = `"${nodeLabel}" (${status.replace('_', ' ')}) is waiting on: ${reasons.join('; ')}`
      }

      chains.push({ nodeId: id, nodeLabel, status, chain, text })
    }
  }

  return chains
}

/* ── Workload facts (per person) ── */

function computeWorkloadFacts(nodes, nodeMap, outgoing) {
  const facts = []
  const now = new Date()

  for (const n of nodes) {
    if (n.data?.taskRole !== 'person') continue
    const label = n.data?.label || n.id
    const downstream = (outgoing.get(n.id) || []).map((x) => nodeMap.get(x.nodeId)).filter(Boolean)
    const tasks = downstream.filter((nd) => !nd.data?.taskRole || nd.data.taskRole === 'task')

    if (!tasks.length) {
      facts.push(`${label} has no tasks assigned.`)
      continue
    }

    const byStatus = {}
    let overdueCount = 0
    for (const t of tasks) {
      const s = t.data?.status || 'not_started'
      byStatus[s] = (byStatus[s] || 0) + 1
      if (t.data?.dueDate && s !== 'completed' && new Date(t.data.dueDate) < now) overdueCount++
    }
    const parts = Object.entries(byStatus).map(([s, c]) => `${c} ${s.replace('_', ' ')}`)
    let fact = `${label} has ${tasks.length} task(s): ${parts.join(', ')}.`
    if (overdueCount) fact += ` ${overdueCount} task(s) overdue.`
    if (byStatus.blocked) fact += ` ${byStatus.blocked} task(s) blocked — needs attention.`
    facts.push(fact)
  }

  return facts
}

/* ── Risk facts (board-level) ── */

function computeRiskFacts(nodes, nodeMap, incoming) {
  const facts = []
  const now = new Date()

  for (const n of nodes) {
    const d = n.data || {}
    if (d.taskRole === 'person') continue

    // Overdue + high/critical priority
    if (d.dueDate && d.status !== 'completed' && new Date(d.dueDate) < now) {
      if (d.priority === 'critical' || d.priority === 'high') {
        facts.push(`"${d.label}" is overdue with ${d.priority} priority — critical risk.`)
      }
    }

    // Blocked with no description (unclear why)
    if (d.status === 'blocked' && !d.description) {
      facts.push(`"${d.label}" is marked blocked but has no description explaining why.`)
    }

    // Task with no assignee (no upstream person node)
    const upPersons = (incoming.get(n.id) || [])
      .map((x) => nodeMap.get(x.nodeId))
      .filter((nd) => nd && nd.data?.taskRole === 'person')
    if (upPersons.length === 0 && d.status !== 'completed') {
      facts.push(`"${d.label}" (${(d.status || 'not_started').replace('_', ' ')}) has no assignee.`)
    }

    // Stale — status unchanged for 7+ days and not completed
    if (d.statusUpdatedAt && d.status !== 'completed') {
      const days = Math.floor((now - new Date(d.statusUpdatedAt)) / 86400000)
      if (days >= 7) {
        facts.push(`"${d.label}" has been "${d.status.replace('_', ' ')}" for ${days} days with no update.`)
      }
    }
  }

  return facts
}

/* ── Board summary ── */

function generateBoardSummary(entities, blockingChains, workloadFacts, riskFacts) {
  const tasks = entities.filter((e) => e.role !== 'person')
  const persons = entities.filter((e) => e.role === 'person')
  const total = tasks.length
  const completed = tasks.filter((t) => t.status === 'completed').length
  const blocked = tasks.filter((t) => t.status === 'blocked').length
  const overdue = tasks.filter((t) => t.isOverdue).length
  const inProgress = tasks.filter((t) => t.status === 'in_progress').length

  const parts = [`${total} tasks total: ${completed} completed, ${inProgress} in progress, ${blocked} blocked, ${overdue} overdue.`]
  if (persons.length) parts.push(`${persons.length} team member(s).`)
  if (blockingChains.length) parts.push(`${blockingChains.length} blocking chain(s) detected.`)
  if (riskFacts.length) parts.push(`${riskFacts.length} risk signal(s).`)
  return parts.join(' ')
}

/* ── Main entry point ── */

export function buildKnowledgeContext(nodes, edges) {
  const { nodeMap, incoming, outgoing } = buildAdjacencyMaps(nodes, edges)
  const entities = extractEntityProfiles(nodes, nodeMap, incoming, outgoing)
  const relationships = extractRelationships(edges, nodeMap)
  const blockingChains = computeBlockingChains(nodeMap, incoming, outgoing)
  const workloadFacts = computeWorkloadFacts(nodes, nodeMap, outgoing)
  const riskFacts = computeRiskFacts(nodes, nodeMap, incoming)
  const summary = generateBoardSummary(entities, blockingChains, workloadFacts, riskFacts)

  return {
    entities,
    relationships,
    blockingChains,
    workloadFacts,
    riskFacts,
    summary,
  }
}
