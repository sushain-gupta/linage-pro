import { createPortal } from 'react-dom'
import {
  Pencil,
  Download,
  FileDiff,
  Trash2,
} from 'lucide-react'

export function ContextMenuPortal({ contextMenu, contextMenuRef, isAirflow, onExportFile, onViewDiff, onCtxRename, onCtxExport, onCtxViewDiff, onCtxDelete }) {
  if (!contextMenu) return null
  return createPortal(
    <div
      ref={contextMenuRef}
      className="fixed z-[100] min-w-[140px] py-1 rounded-md shadow-xl
        bg-slate-800 border border-slate-700/60"
      style={{
        left: contextMenu.x,
        top: contextMenu.y,
      }}
    >
      <button
        onClick={onCtxRename}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-slate-300
          hover:bg-slate-700/60 transition-colors text-left cursor-pointer"
      >
        <Pencil className="w-3 h-3" />
        Rename
      </button>
      {!isAirflow && contextMenu.type === 'file' && onExportFile && (
        <button
          onClick={onCtxExport}
          className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-slate-300
            hover:bg-slate-700/60 transition-colors text-left cursor-pointer"
        >
          <Download className="w-3 h-3" />
          Export SQL
        </button>
      )}
      {!isAirflow && contextMenu.type === 'file' && contextMenu.modified && onViewDiff && (
        <button
          onClick={onCtxViewDiff}
          className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-slate-300
            hover:bg-slate-700/60 transition-colors text-left cursor-pointer"
        >
          <FileDiff className="w-3 h-3" />
          View Diff
        </button>
      )}
      <div className="my-1 border-t border-slate-700/40" />
      <button
        onClick={onCtxDelete}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-[11px] text-red-400
          hover:bg-red-500/10 transition-colors text-left cursor-pointer"
      >
        <Trash2 className="w-3 h-3" />
        {contextMenu.type === 'folder' ? 'Delete Folder' : 'Delete'}
      </button>
    </div>,
    document.body
  )
}

export function RenameErrorPortal({ renameError, renamingPath }) {
  if (!renameError || !renamingPath) return null
  return createPortal(
    <div className="fixed z-[101] px-2 py-1 rounded text-[10px] text-red-300 bg-red-900/80 border border-red-700/50 shadow-lg"
      style={{ left: 48, top: window.innerHeight / 2 }}
    >
      {renameError}
    </div>,
    document.body
  )
}

export function DuplicateMoveDialog({ duplicateMove, onReplace, onCancel }) {
  if (!duplicateMove) return null
  return createPortal(
    <div className="fixed inset-0 z-[102] flex items-center justify-center bg-black/40">
      <div className="bg-slate-800 border border-slate-700/60 rounded-lg p-4 mx-4 shadow-xl max-w-[240px]">
        <p className="text-xs text-slate-200 font-medium mb-1">File already exists</p>
        <p className="text-[10px] text-slate-400 mb-3">
          <span className="text-slate-300 font-medium">{duplicateMove.newPath.split('/').pop()}</span> already exists in this location. Replace it?
        </p>
        <div className="flex gap-2">
          <button
            onClick={onReplace}
            className="flex-1 px-2 py-1.5 rounded-md text-[11px] font-medium
              bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 transition-colors cursor-pointer"
          >
            Replace
          </button>
          <button
            onClick={onCancel}
            className="flex-1 px-2 py-1.5 rounded-md text-[11px] font-medium
              bg-slate-700/50 text-slate-300 hover:bg-slate-700/70 transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
