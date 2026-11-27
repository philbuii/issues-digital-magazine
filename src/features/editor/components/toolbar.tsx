import {
  ArrowDownToLine,
  ArrowUpToLine,
  Circle,
  Copy,
  ImagePlus,
  Minus,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Button } from '~/components/ui/button'
import { useEditorStore } from '../store'
import { uploadImage } from '../upload'
import { useEditorController } from './editor-context'

function Tool({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  )
}

export function Toolbar() {
  const controller = useEditorController()
  const canUndo = useEditorStore((s) => s.history.past.length > 0)
  const canRedo = useEditorStore((s) => s.history.future.length > 0)
  const hasSelection = useEditorStore((s) => s.selection !== null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  async function onFile(file: File | undefined) {
    if (!file || !controller) return
    setUploading(true)
    setUploadError(null)
    try {
      const assetId = await uploadImage(file)
      await controller.addImage(assetId)
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed.')
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <div className="flex flex-col items-center gap-1 border-r p-1">
      <Tool label="Text" onClick={() => void controller?.addText()} disabled={!controller}>
        <Type />
      </Tool>
      <Tool
        label={uploading ? 'Uploading…' : 'Image'}
        onClick={() => fileInput.current?.click()}
        disabled={!controller || uploading}
      >
        <ImagePlus />
      </Tool>
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      <Tool label="Rectangle" onClick={() => controller?.addRect()} disabled={!controller}>
        <Square />
      </Tool>
      <Tool label="Circle" onClick={() => controller?.addCircle()} disabled={!controller}>
        <Circle />
      </Tool>
      <Tool label="Line" onClick={() => controller?.addLine()} disabled={!controller}>
        <Minus />
      </Tool>
      <div className="bg-border my-1 h-px w-6" />
      <Tool label="Undo (⌘Z)" onClick={() => void controller?.undo()} disabled={!canUndo}>
        <Undo2 />
      </Tool>
      <Tool label="Redo (⌘⇧Z)" onClick={() => void controller?.redo()} disabled={!canRedo}>
        <Redo2 />
      </Tool>
      <div className="bg-border my-1 h-px w-6" />
      <Tool
        label="Duplicate (⌘D)"
        onClick={() => void controller?.duplicateSelection()}
        disabled={!hasSelection}
      >
        <Copy />
      </Tool>
      <Tool
        label="Bring to front"
        onClick={() => controller?.arrange('front')}
        disabled={!hasSelection}
      >
        <ArrowUpToLine />
      </Tool>
      <Tool
        label="Send to back"
        onClick={() => controller?.arrange('back')}
        disabled={!hasSelection}
      >
        <ArrowDownToLine />
      </Tool>
      <Tool
        label="Delete (Del)"
        onClick={() => controller?.deleteSelection()}
        disabled={!hasSelection}
      >
        <Trash2 />
      </Tool>
      {uploadError && (
        <p role="alert" className="text-destructive w-24 text-center text-[10px] leading-tight">
          {uploadError}
        </p>
      )}
    </div>
  )
}
