import { useRef, useState, type DragEvent } from 'react'
import { Camera, FileText, ImageUp, ScanLine, Sparkles, X } from 'lucide-react'
import { Button } from '../../ui/primitives'

interface PrescriptionScannerCardProps {
  scanning: boolean
  scanProgress: number
  scanError: string
  onFileSelected: (file: File) => void
  onTrySample: () => void
  onClose: () => void
}

export function PrescriptionScannerCard({
  scanning,
  scanProgress,
  scanError,
  onFileSelected,
  onTrySample,
  onClose,
}: PrescriptionScannerCardProps) {
  const [dragging, setDragging] = useState(false)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    if (scanning) return
    const file = e.dataTransfer.files?.[0]
    if (file) onFileSelected(file)
  }

  return (
    <section
      aria-label="Add prescription"
      className="mv-card overflow-hidden p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#132238]">Add prescription</h2>
          <p className="mt-0.5 text-sm text-[#52657A]">
            Upload a photo or PDF and we will fill in your medicine list for review.
          </p>
        </div>
        <button
          type="button"
          aria-label="Close prescription upload"
          onClick={onClose}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#52657A] hover:bg-[#EEF2F6] hover:text-[#132238]"
        >
          <X className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </div>

      {/* Drag-and-drop zone — only mounted when Add prescription is open */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          if (!scanning) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`mt-4 rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging ? 'border-[#205EB5] bg-[#EAF3FF]' : 'border-[#CBD8E6] bg-[#F7FAFD]'
        }`}
      >
        {scanning ? (
          <div className="mx-auto max-w-sm space-y-3 py-2" role="status" aria-live="polite">
            <ScanLine className="mx-auto h-7 w-7 animate-pulse text-[#205EB5]" aria-hidden="true" />
            <p className="text-base font-bold text-[#132238]">
              Detecting medicines and timings...
            </p>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#DCE6F2]">
              <div
                className="h-full rounded-full bg-[#205EB5] transition-all duration-200"
                style={{ width: `${Math.min(100, Math.max(8, scanProgress))}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <FileText className="h-7 w-7 text-[#205EB5]" aria-hidden="true" />
            <div className="flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
              <Button
                variant="primary"
                className="min-h-11 px-5 text-sm font-semibold"
                onClick={() => cameraInputRef.current?.click()}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Take Photo
              </Button>
              <Button
                variant="secondary"
                className="min-h-11 px-5 text-sm font-semibold"
                onClick={() => galleryInputRef.current?.click()}
              >
                <ImageUp className="h-4 w-4" aria-hidden="true" />
                Upload Image / PDF
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#52657A]">
              <span>Or drag and drop a JPG, PNG, or PDF here (max 10 MB)</span>
              <button
                type="button"
                onClick={onTrySample}
                className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#205EB5] hover:underline"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Try example
              </button>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onFileSelected(file)
                e.currentTarget.value = ''
              }}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/png,image/jpeg,application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) onFileSelected(file)
                e.currentTarget.value = ''
              }}
            />
          </div>
        )}
      </div>

      {scanError && (
        <p role="alert" className="mt-3 text-sm font-medium text-[#B42318]">
          {scanError}
        </p>
      )}
    </section>
  )
}
