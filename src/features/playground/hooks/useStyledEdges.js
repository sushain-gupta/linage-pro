import { useMemo } from 'react'

/**
 * Style edges with highlight/dim classes, selection, column/tag trace styling,
 * workspace impact styling, and per-edge dotted/type/annotation options.
 */
export function useStyledEdges({
  edges,
  hasPreviewSelection,
  highlightedEdgeIds,
  selectedEdgeSet,
  nodeColorMap,
  previewAnimate,
  theme,
  fkEdgeIds,
  showColumnLineage,
  activeColumnTrace,
  columnTraceEdgeIds,
  activeTagTrace,
  tagTraceEdgeIds,
  hasImpactAnalysis,
  impactSourceNodeIds,
  impactedNodeIds,
  hasFileSelection,
  wsSelectedFileNodeIds,
  lineageDirection,
  nodeMap,
  navigateRef,
}) {
  return useMemo(() => {
    const hasColumnTrace = showColumnLineage && activeColumnTrace
    const hasTagTrace = !!activeTagTrace
    return edges.map((edge) => {
      const isHighlighted = hasPreviewSelection && highlightedEdgeIds.has(edge.id)
      const isDimmed = hasPreviewSelection && !isHighlighted
      const isSelected = selectedEdgeSet.has(edge.id)
      const sourceColor = nodeColorMap.get(edge.source) || '#3b82f6'
      const isDotted = edge.data?.dotted
      const edgeType = edge.data?.type || edge.type || 'default'
      const shouldAnimate = previewAnimate && (isHighlighted || !hasPreviewSelection)

      // Column trace edge styling
      const isColumnTraced = hasColumnTrace && columnTraceEdgeIds.has(edge.id)
      const isColumnDimmed = hasColumnTrace && !isColumnTraced

      // Tag trace edge styling
      const isTagTraced = hasTagTrace && tagTraceEdgeIds.has(edge.id)
      const isTagDimmed = hasTagTrace && !isTagTraced

      // Workspace impact edge styling
      const srcInImpact = impactSourceNodeIds.has(edge.source) || impactedNodeIds.has(edge.source)
      const tgtInImpact = impactSourceNodeIds.has(edge.target) || impactedNodeIds.has(edge.target)
      const isImpactEdge = hasImpactAnalysis && srcInImpact && tgtInImpact
      const isImpactDimmed = hasImpactAnalysis && !isImpactEdge

      // File selection edge styling
      const srcInFile = wsSelectedFileNodeIds.has(edge.source)
      const tgtInFile = wsSelectedFileNodeIds.has(edge.target)
      const isFileEdge = hasFileSelection && srcInFile && tgtInFile
      const isFileDimmed = hasFileSelection && !hasImpactAnalysis && !isFileEdge

      const renderedType = edgeType === 'smoothstep' ? 'animatedSmoothstep' : 'animatedDefault'

      const classNames = []
      if (isDimmed) classNames.push('dim-edge')
      if (shouldAnimate && isDotted) classNames.push('animate-dash')

      // Edge annotation label
      const hasSetOp = !!edge.data?.setOperation
      const showJoinAnnotation = edge.data?.showAnnotation && edge.data?.joinType
      const annotationLabel = hasSetOp ? edge.data.setOperation : (showJoinAnnotation ? edge.data.joinType : undefined)
      const dark = theme === 'dark'

      return {
        ...edge,
        type: renderedType,
        selected: isSelected,
        animated: false,
        className: classNames.join(' '),
        ...(annotationLabel ? {
          label: annotationLabel,
          labelStyle: {
            fontSize: 10,
            fontFamily: 'ui-monospace, monospace',
            fontWeight: 600,
            fill: hasSetOp
              ? (dark ? '#c084fc' : '#7c3aed')
              : (dark ? '#94a3b8' : '#64748b'),
          },
          labelBgStyle: {
            fill: dark ? '#1e293b' : '#ffffff',
            fillOpacity: 0.9,
          },
          labelBgPadding: [4, 6],
          labelBgBorderRadius: 4,
        } : {}),
        data: {
          ...edge.data,
          animate: shouldAnimate && !isDotted,
          sourceColor,
          isFkEdge: fkEdgeIds.has(edge.id),
          isLineageEdge: (!!lineageDirection && selectedEdgeSet.has(edge.id)) || isHighlighted,
          onNav: (() => {
            const hasNav = (!!lineageDirection && selectedEdgeSet.has(edge.id)) || isHighlighted
            if (!hasNav) return undefined
            return () => { const n = nodeMap.get(edge.target); if (n) navigateRef.current?.(n, edge.id) }
          })(),
        },
        style: {
          ...edge.style,
          strokeWidth: isColumnTraced ? 3 : isTagTraced ? 3 : isImpactEdge ? 2.5 : isHighlighted ? 2.5 : isSelected ? 2.5 : isDimmed ? 1.5 : 2,
          ...(isDotted ? { strokeDasharray: '6 4' } : { strokeDasharray: undefined }),
          ...(isColumnTraced
            ? {
                stroke: '#8b5cf6',
                opacity: 1,
                filter: 'drop-shadow(0 0 4px #8b5cf640)',
              }
            : isColumnDimmed
              ? { opacity: 0.15, filter: undefined }
              : isTagTraced
                ? {
                    stroke: '#0ea5e9',
                    opacity: 1,
                    filter: 'drop-shadow(0 0 4px #0ea5e940)',
                  }
                : isTagDimmed
                  ? { opacity: 0.15, filter: undefined }
                  : isImpactEdge
                ? {
                    stroke: '#f59e0b',
                    opacity: 1,
                    filter: 'drop-shadow(0 0 6px #f59e0b40)',
                  }
                : isImpactDimmed
                  ? { stroke: undefined, opacity: 0.08, filter: undefined }
                  : isHighlighted
                    ? {
                        stroke: sourceColor,
                        opacity: 1,
                        filter: `drop-shadow(0 0 6px ${sourceColor}40)`,
                      }
                    : isDimmed
                      ? { stroke: undefined, opacity: 0.1, filter: undefined }
                      : isFileDimmed
                        ? { stroke: undefined, opacity: 0.2, filter: undefined }
                        : {}),
        },
      }
    })
  }, [edges, hasPreviewSelection, highlightedEdgeIds, selectedEdgeSet, nodeColorMap, previewAnimate, theme, fkEdgeIds, showColumnLineage, activeColumnTrace, columnTraceEdgeIds, activeTagTrace, tagTraceEdgeIds, hasImpactAnalysis, impactSourceNodeIds, impactedNodeIds, hasFileSelection, wsSelectedFileNodeIds, lineageDirection, nodeMap])
}
