import { useSelector, useDispatch } from 'react-redux'
import {
  Minus,
  Ellipsis,
  Spline,
  CornerDownRight,
} from 'lucide-react'
import {
  selectEdges,
  selectSelectedEdgeIds,
  selectNewEdgeDotted,
  selectNewEdgeType,
  setNewEdgeDotted,
  setNewEdgeType,
  setSelectedEdgesDotted,
  setSelectedEdgesType,
} from '../../../../store/playgroundSlice'

export default function EdgeStyleButtons({ previewMode, ToolbarButton }) {
  const dispatch = useDispatch()
  const edges = useSelector(selectEdges)
  const selectedEdgeIds = useSelector(selectSelectedEdgeIds)
  const newEdgeDottedVal = useSelector(selectNewEdgeDotted)
  const newEdgeTypeVal = useSelector(selectNewEdgeType)
  const hasEdgeSelection = selectedEdgeIds.length > 0

  const selectedEdges = hasEdgeSelection
    ? edges.filter((e) => selectedEdgeIds.includes(e.id))
    : []

  let isDotted, isDottedMixed, currentType, isTypeMixed
  if (hasEdgeSelection) {
    const allDotted = selectedEdges.every((e) => e.data?.dotted)
    const noneDotted = selectedEdges.every((e) => !e.data?.dotted)
    isDotted = allDotted
    isDottedMixed = !allDotted && !noneDotted

    const types = selectedEdges.map((e) => e.data?.type || 'default')
    const allSameType = types.every((t) => t === types[0])
    currentType = allSameType ? types[0] : null
    isTypeMixed = !allSameType
  } else {
    isDotted = newEdgeDottedVal
    isDottedMixed = false
    currentType = newEdgeTypeVal
    isTypeMixed = false
  }

  return (
    <div data-tour="edge-styles" className="flex items-center gap-0.5">
      <ToolbarButton
        icon={Minus}
        label="Solid Line"
        onClick={() => hasEdgeSelection ? dispatch(setSelectedEdgesDotted(false)) : dispatch(setNewEdgeDotted(false))}
        active={!isDotted && !isDottedMixed}
        disabled={previewMode}
      />
      <ToolbarButton
        icon={Ellipsis}
        label="Dotted Line"
        onClick={() => hasEdgeSelection ? dispatch(setSelectedEdgesDotted(true)) : dispatch(setNewEdgeDotted(true))}
        active={isDotted && !isDottedMixed}
        disabled={previewMode}
      />
      <ToolbarButton
        icon={Spline}
        label="Curved Line"
        onClick={() => hasEdgeSelection ? dispatch(setSelectedEdgesType('default')) : dispatch(setNewEdgeType('default'))}
        active={currentType === 'default' && !isTypeMixed}
        disabled={previewMode}
      />
      <ToolbarButton
        icon={CornerDownRight}
        label="Angled Line"
        onClick={() => hasEdgeSelection ? dispatch(setSelectedEdgesType('smoothstep')) : dispatch(setNewEdgeType('smoothstep'))}
        active={currentType === 'smoothstep' && !isTypeMixed}
        disabled={previewMode}
      />
    </div>
  )
}
