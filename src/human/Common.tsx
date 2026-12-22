import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Face } from '../Views'
import type { Person } from './stories'
import { wishes } from './sim'
export function Avatar({ p, size = 38 }: { p: Person; size?: number }) {
  return p.portrait ? (
    <Face id={p.portrait} size={size} />
  ) : (
    <span className="hmMonogram" style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {p.name[0]}
    </span>
  )
}
export function Sheet({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      className="hmSheet"
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <div className="hmRow">
          <h2>{title}</h2>
          <button onClick={close} aria-label="关闭">
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Wishes({ value, pick }: { value: number; pick: (i: number) => void }) {
  return (
    <div className="hmWishes">
      {wishes.map(([name, line], i) => (
        <button key={name} aria-pressed={value === i} onClick={() => pick(i)}>
          <b>{name}</b>
          <span>{line}</span>
        </button>
      ))}
    </div>
  )
}
