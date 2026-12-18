import { useEffect } from 'react'

export default function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[rgb(2_6_14/0.72)] p-5 backdrop-blur-[4px] max-md:p-3 print:static print:bg-transparent print:backdrop-blur-none"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={`${wide ? 'w-[min(720px,100%)]' : 'w-[min(460px,100%)]'} rounded-[18px] border border-line-2 bg-panel-solid p-[22px] shadow-[0_30px_80px_rgb(0_0_0/0.6)] max-md:rounded-2xl max-md:p-[18px]`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[1.15rem]">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}
