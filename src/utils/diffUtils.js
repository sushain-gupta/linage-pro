import { regenerateFileSQL } from './exportUtils'

/**
 * Compute a line-level diff between two arrays of strings.
 * Uses a simple LCS (Longest Common Subsequence) approach.
 * Returns an array of { type: 'same' | 'add' | 'remove', line, lineNumOld?, lineNumNew? }
 */
export function computeLineDiff(oldLines, newLines) {
  const m = oldLines.length
  const n = newLines.length

  // Build LCS table
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])
      }
    }
  }

  // Backtrack to produce diff
  const result = []
  let i = m
  let j = n
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      result.push({
        type: 'same',
        line: oldLines[i - 1],
        lineNumOld: i,
        lineNumNew: j,
      })
      i--
      j--
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      result.push({
        type: 'add',
        line: newLines[j - 1],
        lineNumNew: j,
      })
      j--
    } else {
      result.push({
        type: 'remove',
        line: oldLines[i - 1],
        lineNumOld: i,
      })
      i--
    }
  }

  return result.reverse()
}

/**
 * Generate the diff for a single workspace file.
 * Returns { oldSql, newSql, diff, added, removed } or null if no content.
 */
export function generateFileDiff(
  filePath,
  fileMeta,
  nodes,
  edges,
  boardType
) {
  if (!fileMeta) return null

  const oldSql = fileMeta.content || ''
  const newSql = regenerateFileSQL(fileMeta, nodes, edges, boardType)

  if (!oldSql && !newSql) return null

  const oldLines = oldSql.split('\n')
  const newLines = newSql.split('\n')
  const diff = computeLineDiff(oldLines, newLines)

  const added = diff.filter((d) => d.type === 'add').length
  const removed = diff.filter((d) => d.type === 'remove').length

  return { oldSql, newSql, diff, added, removed }
}

/**
 * Quick change summary for a file (added/removed line counts).
 * Lighter than full diff — still uses LCS but only returns counts.
 */
export function getFileChangeSummary(fileMeta, nodes, edges, boardType) {
  if (!fileMeta || !fileMeta.modified) return null

  const oldSql = fileMeta.content || ''
  const newSql = regenerateFileSQL(fileMeta, nodes, edges, boardType)

  if (oldSql === newSql) return null

  const oldLines = oldSql.split('\n')
  const newLines = newSql.split('\n')
  const diff = computeLineDiff(oldLines, newLines)

  const added = diff.filter((d) => d.type === 'add').length
  const removed = diff.filter((d) => d.type === 'remove').length

  return { added, removed }
}
