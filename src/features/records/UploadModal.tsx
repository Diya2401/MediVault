import { useMemo, useRef, useState } from 'react'
import { FileText, FileUp, Sparkles } from 'lucide-react'
import { toLocalDay } from '../../domain/dates'
import { listExistingCategories } from '../../domain/selectors'
import {
  deriveTitleFromFilename,
  validateDocumentDraft,
  validateUploadedFile,
  type DocumentDraft,
  type ValidationErrors,
} from '../../domain/validation'
import { createSampleDraft } from '../../data/fixtures'
import { useClock } from '../../app/ClockContext'
import { useSession, type UploadModalConfig } from '../../app/SessionContext'
import { Button, Modal } from '../../ui/primitives'
import { RecordReviewForm } from './RecordReviewForm'

export function UploadModal() {
  const { uploadModal } = useSession()
  if (!uploadModal.open) return null
  const key = `${uploadModal.preselectedRegions?.join(',') ?? ''}|${uploadModal.preselectedCategory ?? ''}|${uploadModal.useSampleOnOpen ? 'sample' : 'pick'}`
  return <UploadModalInner key={key} uploadModal={uploadModal} />
}

function UploadModalInner({ uploadModal }: { uploadModal: UploadModalConfig }) {
  const { nowMs } = useClock()
  const { session, fileStore, closeUploadModal, saveDocument, pushToast } = useSession()

  const existingCategories = useMemo(
    () => listExistingCategories(session.documents),
    [session.documents],
  )

  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrlRef = useRef<string | undefined>(undefined)

  const [initialState] = useState(() => {
    const today = toLocalDay(nowMs)
    const preRegions = uploadModal.preselectedRegions ?? []
    if (uploadModal.useSampleOnOpen) {
      const sample = createSampleDraft(preRegions, today)
      return {
        step: 'review' as const,
        draft: {
          ...sample,
          categoryName: uploadModal.preselectedCategory ?? sample.categoryName,
          source: 'fixture' as const,
        },
      }
    }
    return {
      step: 'pick' as const,
      draft: {
        title: '',
        documentDate: today,
        type: 'report' as const,
        regionIds: [...preRegions],
        categoryName: uploadModal.preselectedCategory ?? '',
        provider: '',
        summary: '',
        review: 'verified' as const,
        source: 'local-file' as const,
      },
    }
  })

  const [step, setStep] = useState<'pick' | 'review'>(initialState.step)
  const [selectedFile, setSelectedFile] = useState<File | undefined>(undefined)
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(undefined)
  const [fileError, setFileError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [draft, setDraft] = useState<DocumentDraft>(initialState.draft)
  const [errors, setErrors] = useState<ValidationErrors>({})

  const revokeTransientPreview = () => {
    if (previewUrlRef.current) {
      fileStore.revokeTransientUrl(previewUrlRef.current)
      previewUrlRef.current = undefined
    }
    setPreviewUrl(undefined)
  }

  const handleCancel = () => {
    revokeTransientPreview()
    closeUploadModal()
  }

  const handleIncomingFile = (file: File | undefined) => {
    if (!file) return
    const err = validateUploadedFile(file)
    if (err) {
      setFileError(err)
      return
    }
    revokeTransientPreview()
    const nextUrl = fileStore.createTransientUrl(file)
    previewUrlRef.current = nextUrl
    setPreviewUrl(nextUrl)
    setSelectedFile(file)
    setFileError(null)
    setErrors({})

    // Never pretend a local file was analysed or OCR'd — derive draft title from filename only
    setDraft((prev) => ({
      ...prev,
      title: deriveTitleFromFilename(file.name),
      documentDate: toLocalDay(nowMs),
      summary: '',
      provider: '',
      source: 'local-file',
      review: 'needs-review',
    }))
    setStep('review')
  }

  const handleUseSample = () => {
    revokeTransientPreview()
    setSelectedFile(undefined)
    setFileError(null)
    setErrors({})
    const sample = createSampleDraft(uploadModal.preselectedRegions, toLocalDay(nowMs))
    setDraft({
      ...sample,
      categoryName: uploadModal.preselectedCategory ?? sample.categoryName,
      source: 'fixture',
    })
    setStep('review')
  }

  const handleSave = () => {
    const fieldErrors = validateDocumentDraft(draft)
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors)
      return
    }
    const res = saveDocument(draft, selectedFile)
    if (!res.ok) {
      setErrors(res.errors)
      return
    }
    revokeTransientPreview()
    const saved = res.data
    const primaryRegion = saved.regionIds[0]
    pushToast({
      message: `Saved “${saved.title}”.`,
      tone: 'success',
      actionLabel: 'View folder',
      actionTo: `/records/${primaryRegion}/${saved.categoryId}`,
    })
    closeUploadModal()
  }

  return (
    <Modal
      open={true}
      title={step === 'pick' ? 'Upload report' : 'Check report details'}
      description="Upload a PDF, PNG, or JPG up to 10 MB."
      onClose={handleCancel}
      maxWidth="lg"
      footer={
        step === 'pick' ? (
          <Button variant="secondary" onClick={handleCancel}>
            Cancel
          </Button>
        ) : (
          <>
            <Button
              variant="ghost"
              onClick={() => {
                revokeTransientPreview()
                setSelectedFile(undefined)
                setStep('pick')
              }}
            >
              Change file
            </Button>
            <div className="flex-1" />
            <Button variant="secondary" onClick={handleCancel}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSave}>
              Save report
            </Button>
          </>
        )
      }
    >
      {step === 'pick' ? (
        <div className="flex flex-col gap-4">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDragging(false)
              handleIncomingFile(e.dataTransfer.files?.[0])
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              isDragging
                ? 'border-[#205EB5] bg-[#EAF3FF]'
                : 'border-[#CBD6E2] bg-[#F8FAFD] hover:border-[#9EB3C9]'
            }`}
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#205EB5]">
              <FileUp className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#15263F]">
              Drop a PDF, PNG or JPEG here
            </p>
            <p className="mt-1 text-xs text-[#52657A]">
              Maximum size 10 MiB.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              aria-label="Choose PDF, PNG or JPEG file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              onChange={(e) => {
                handleIncomingFile(e.target.files?.[0])
                e.target.value = ''
              }}
              className="sr-only"
            />
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <Button variant="primary" onClick={() => fileInputRef.current?.click()}>
                Choose file
              </Button>
              <Button variant="secondary" onClick={handleUseSample}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Use example report
              </Button>
            </div>
          </div>

          {fileError && (
            <div
              role="alert"
              className="rounded-xl border border-[#F5C5CE] bg-[#FEECEF] px-3.5 py-2.5 text-sm font-medium text-[#9A2237]"
            >
              {fileError}
            </div>
          )}

          <p className="text-xs text-[#52657A]">
            Supported formats: PDF, PNG, and JPEG.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-5">
          <div className="md:col-span-2">
            <div className="rounded-2xl border border-[#DBE4EE] bg-[#F8FAFD] p-3">
              <p className="mb-2 text-xs font-semibold text-[#52657A]">
                {selectedFile ? 'File preview' : 'Report preview'}
              </p>
              {selectedFile && previewUrl && selectedFile.type.startsWith('image/') ? (
                <img
                  src={previewUrl}
                  alt={selectedFile.name}
                  className="max-h-64 w-full rounded-xl border border-[#DBE4EE] bg-white object-contain"
                />
              ) : selectedFile && previewUrl && selectedFile.type === 'application/pdf' ? (
                <iframe
                  src={previewUrl}
                  title={`Preview of ${selectedFile.name}`}
                  className="h-64 w-full rounded-xl border border-[#DBE4EE] bg-white"
                />
              ) : (
                <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-[#DBE4EE] bg-white p-4 text-center">
                  <FileText className="h-8 w-8 text-[#205EB5]" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-[#15263F]">
                    {selectedFile ? selectedFile.name : draft.title || 'New report'}
                  </p>
                  <p className="mt-1 text-xs text-[#52657A]">
                    {selectedFile
                      ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KiB`
                      : 'Details ready for review.'}
                  </p>
                </div>
              )}
              {selectedFile && (
                <p className="mt-2 truncate text-[11px] text-[#52657A]">
                  Filename: {selectedFile.name}
                </p>
              )}
            </div>
          </div>

          <div className="md:col-span-3">
            <RecordReviewForm
              draft={draft}
              errors={errors}
              existingCategories={existingCategories}
              onChange={(next) => {
                setDraft(next)
                if (Object.keys(errors).length > 0) setErrors({})
              }}
              onSubmit={handleSave}
              idPrefix="upload-doc"
            />
          </div>
        </div>
      )}
    </Modal>
  )
}
