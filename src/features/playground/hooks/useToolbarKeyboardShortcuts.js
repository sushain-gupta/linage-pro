import { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import toast from 'react-hot-toast'
import {
  deleteSelected,
  duplicateNode,
  undo,
  redo,
  selectAll,
  selectAllLineage,
  selectDownstream,
  selectUpstream,
  togglePreviewMode,
  setPreviewNode,
} from '../../../store/playgroundSlice'
import { isMac as isMacPlatform } from '../../../utils/platform'
import { getCursorPosition } from '../utils/cursorPosition'

export default function useToolbarKeyboardShortcuts({
  handleAddNode,
  previewMode,
  previewNodeId,
  previewEdgeId,
}) {
  const dispatch = useDispatch()

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Skip if typing in an input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

      if (e.key === 'Escape' && previewMode) {
        e.preventDefault()
        if (previewNodeId || previewEdgeId) {
          dispatch(setPreviewNode(null))
        } else {
          dispatch(togglePreviewMode())
        }
        return
      }

      const isMod = e.metaKey || e.ctrlKey
      const isEditShortcut =
        (e.key === 'a') ||
        (e.key === 'A' && e.shiftKey && !isMod) ||
        (e.key === 'Delete' || e.key === 'Backspace') ||
        (e.key === 'z' && isMod) ||
        (e.key === 'y' && isMod) ||
        (e.key === 'R' && isMod && e.shiftKey && !isMacPlatform) ||
        (e.key === 'd' && isMod) ||
        (e.key === 'D' && e.shiftKey && !isMod) ||
        (e.key === 'U' && e.shiftKey && !isMod)

      if (previewMode && isEditShortcut) {
        e.preventDefault()
        toast('Editing disabled in preview mode', { id: 'preview-mode', icon: '👁️' })
        return
      }

      if (e.key === 'A' && e.shiftKey && !isMod) {
        e.preventDefault()
        dispatch(selectAllLineage())
      } else if (e.key === 'a' && isMod) {
        e.preventDefault()
        dispatch(selectAll())
      } else if (e.key === 'a' && !isMod && !e.shiftKey) {
        e.preventDefault()
        handleAddNode()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!isMod) {
          e.preventDefault()
          dispatch(deleteSelected())
        }
      } else if (e.key === 'z' && isMod && !e.shiftKey) {
        e.preventDefault()
        dispatch(undo())
      } else if ((e.key === 'z' && isMod && e.shiftKey) || (e.key === 'y' && isMod) || (e.key === 'R' && isMod && e.shiftKey && !isMacPlatform)) {
        e.preventDefault()
        dispatch(redo())
      } else if (e.key === 'd' && isMod) {
        e.preventDefault()
        dispatch(duplicateNode(getCursorPosition()))
      } else if (e.key === 'D' && e.shiftKey && !isMod) {
        e.preventDefault()
        dispatch(selectDownstream())
      } else if (e.key === 'U' && e.shiftKey && !isMod) {
        e.preventDefault()
        dispatch(selectUpstream())
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleAddNode, dispatch, previewMode, previewNodeId, previewEdgeId])
}
