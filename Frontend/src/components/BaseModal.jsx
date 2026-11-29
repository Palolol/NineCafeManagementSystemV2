import { useEffect } from 'react'

/**
 * Reusable modal dialog supporting backdrop click and Escape key dismissal.
 */
export default function BaseModal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-dark/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
    >
      <div
        className="max-h-[90vh] w-full max-w-[460px] overflow-auto rounded-xl bg-white p-[22px] shadow-xl"
        role="dialog"
        aria-modal="true"
      >
        <h3 className="mb-1 text-lg font-bold text-heading">{title}</h3>
        {subtitle && <p className="m-0 text-secondary">{subtitle}</p>}
        {children}
      </div>
    </div>
  )
}
