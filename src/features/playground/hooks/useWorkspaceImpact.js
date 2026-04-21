import { useMemo } from 'react'
import { useSelector } from 'react-redux'
import {
  selectWorkspaceActive,
  selectWorkspaceFiles,
  selectWorkspaceDependencies,
  selectImpactSourceFile,
  selectSelectedFile,
  computeImpactedFiles,
} from '../../../store/workspaceSlice'

/**
 * Compute node ID sets for workspace impact analysis and file selection highlighting.
 */
export function useWorkspaceImpact() {
  const workspaceActive = useSelector(selectWorkspaceActive)
  const workspaceFiles = useSelector(selectWorkspaceFiles)
  const workspaceDeps = useSelector(selectWorkspaceDependencies)
  const impactSource = useSelector(selectImpactSourceFile)
  const wsSelectedFile = useSelector(selectSelectedFile)

  const { impactSourceNodeIds, impactedNodeIds, wsSelectedFileNodeIds } = useMemo(() => {
    if (!workspaceActive) return { impactSourceNodeIds: new Set(), impactedNodeIds: new Set(), wsSelectedFileNodeIds: new Set() }

    let srcIds = new Set()
    let impIds = new Set()
    if (impactSource) {
      const { impactedFiles } = computeImpactedFiles(impactSource, workspaceDeps)
      const srcFile = workspaceFiles[impactSource]
      if (srcFile) for (const nid of srcFile.nodeIds || []) srcIds.add(nid)
      for (const path of impactedFiles) {
        const f = workspaceFiles[path]
        if (f) for (const nid of f.nodeIds || []) impIds.add(nid)
      }
    }

    let selIds = new Set()
    if (wsSelectedFile && workspaceFiles[wsSelectedFile]) {
      for (const nid of workspaceFiles[wsSelectedFile].nodeIds || []) selIds.add(nid)
    }

    return { impactSourceNodeIds: srcIds, impactedNodeIds: impIds, wsSelectedFileNodeIds: selIds }
  }, [workspaceActive, impactSource, workspaceDeps, workspaceFiles, wsSelectedFile])

  const hasImpactAnalysis = impactSource && (impactSourceNodeIds.size > 0 || impactedNodeIds.size > 0)
  const hasFileSelection = workspaceActive && wsSelectedFile && wsSelectedFileNodeIds.size > 0

  return { impactSourceNodeIds, impactedNodeIds, wsSelectedFileNodeIds, hasImpactAnalysis, hasFileSelection, workspaceActive }
}
