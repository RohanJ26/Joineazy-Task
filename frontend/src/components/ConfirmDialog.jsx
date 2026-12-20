import { useState } from 'react'
import { Alert, Button } from './ui'

export function ConfirmDialog({ title, subject, onClose, onConfirm }) {
  const personal = subject === 'you'
  const [step, setStep] = useState(1)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function confirm() {
    setPending(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (err) {
      setError(err.message)
      setPending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-ink/40 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-md rounded-2xl border border-line bg-card p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="confirm-title" className="font-serif text-2xl">
          {step === 1 ? 'Have you submitted?' : 'Confirm submission'}
        </h2>
        {step === 1 ? (
          <p className="mt-3 text-sm leading-6 text-muted">
            {personal
              ? <>Upload <span className="font-medium text-ink">{title}</span> to OneDrive, then confirm your own submission.</>
              : <>Upload <span className="font-medium text-ink">{title}</span> to OneDrive, then confirm it for <span className="font-medium text-ink">{subject}</span>.</>}
          </p>
        ) : (
          <p className="mt-3 text-sm leading-6 text-muted">
            {personal
              ? <>You will be marked as submitted for <span className="font-medium text-ink">{title}</span>. This cannot be undone.</>
              : <><span className="font-medium text-ink">{subject}</span> will be marked as submitted for <span className="font-medium text-ink">{title}</span>. This cannot be undone.</>}
          </p>
        )}
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          {step === 1 ? (
            <>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={() => setStep(2)}>Yes, I have submitted</Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setStep(1)} disabled={pending}>
                Back
              </Button>
              <Button onClick={confirm} disabled={pending}>
                {pending ? 'Confirming…' : 'Confirm'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
