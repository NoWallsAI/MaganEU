import { useState, useRef, useEffect } from 'react'
import { cn } from '../../lib/utils'

export default function Tooltip({ content, children, maxWidth = 280, className }) {
  const [visible, setVisible] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const triggerRef = useRef(null)
  const tooltipRef = useRef(null)

  function show() {
    if (!content) return
    setVisible(true)
  }

  function hide() {
    setVisible(false)
  }

  useEffect(() => {
    if (!visible || !triggerRef.current || !tooltipRef.current) return
    const trigger = triggerRef.current.getBoundingClientRect()
    const tooltip = tooltipRef.current.getBoundingClientRect()
    const scrollY = window.scrollY

    let top = trigger.top + scrollY - tooltip.height - 8
    let left = trigger.left + trigger.width / 2 - tooltip.width / 2

    if (left < 8) left = 8
    if (left + tooltip.width > window.innerWidth - 8) {
      left = window.innerWidth - tooltip.width - 8
    }

    setPos({ top, left })
  }, [visible, content])

  if (!content) return children

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={show}
        onMouseLeave={hide}
        className="cursor-default"
      >
        {children}
      </span>
      {visible && (
        <div
          ref={tooltipRef}
          className={cn('fixed z-[9999] pointer-events-none', className)}
          style={{
            top: pos.top,
            left: pos.left,
            maxWidth,
            padding: '18px 22px',
            borderRadius: 16,
            fontSize: 13,
            lineHeight: 1.85,
            letterSpacing: '0.01em',
            color: 'var(--text-primary)',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-default)',
            boxShadow: '0 16px 48px rgba(0,0,0,0.25)',
            whiteSpace: 'pre-line',
            wordBreak: 'break-word',
          }}
        >
          {content}
        </div>
      )}
    </>
  )
}
