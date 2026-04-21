import { SQL_NODE_TYPES } from '../constants/inspectorConstants'

export function isSqlNode(data) {
  return SQL_NODE_TYPES.has(data?.nodeType)
}

export function getSqlPanelTitle(data) {
  const sub = data?.subtype
  if (data?.nodeType === 'table') return 'Table Properties'
  if (sub === 'cte') return 'CTE Properties'
  if (sub === 'join') return 'Join Properties'
  if (sub === 'aggregate') return 'Aggregation Properties'
  if (sub === 'contribution') return 'Contribution Properties'
  return 'Query Properties'
}

export function parseCaseExpression(expr) {
  if (!expr) return null
  const trimmed = expr.trim()
  if (!/^CASE\b/i.test(trimmed)) return null

  let body = trimmed
  let alias = ''
  const endAsMatch = body.match(/\bEND\s+(?:AS\s+|→\s*)(\S+)\s*$/i)
  if (endAsMatch) {
    alias = endAsMatch[1]
    body = body.slice(0, endAsMatch.index + 3)
  }

  let elseVal = ''
  const elseMatch = body.match(/\bELSE\s+([\s\S]+?)\s*END\s*$/i)
  if (elseMatch) {
    elseVal = elseMatch[1].trim()
  }

  const whenClauses = []
  const whenRegex = /\bWHEN\s+([\s\S]+?)\s+THEN\s+([\s\S]+?)(?=\s+WHEN\b|\s+ELSE\b|\s+END\b)/gi
  let m
  while ((m = whenRegex.exec(body)) !== null) {
    whenClauses.push({ when: m[1].trim(), then: m[2].trim() })
  }

  if (whenClauses.length === 0) return null
  return { whenClauses, elseVal, alias }
}

export function getParentOutputColumns(parentNode) {
  if (!parentNode) return []
  const d = parentNode.data || {}
  const cols = d.columns || []
  const exprAliases = (d.expressions || []).map((expr) => {
    const m = expr.match(/\bAS\s+(\w+)\s*$/i)
    return m ? m[1] : expr
  })
  const selected = d.selectedColumns || []
  const all = [...cols, ...exprAliases]
  if (selected.length > 0 && !selected.includes('*')) {
    for (const s of selected) {
      if (!all.includes(s)) all.push(s)
    }
  }
  return all
}

// Short alias for column qualification: alias > last segment of dotted label > raw label
export function colAlias(nodeData, fallback) {
  const d = nodeData || {}
  if (d.alias) return d.alias
  const raw = d.label || d.cteName || fallback || '?'
  const parts = raw.split('.').filter(Boolean)
  if (parts.length >= 3) return parts[parts.length - 1]
  return raw
}
