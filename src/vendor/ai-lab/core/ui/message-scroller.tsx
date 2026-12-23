import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react'
import type { ComponentPropsWithoutRef, ReactNode, RefObject } from 'react'
import { cn } from '../utils'
import { Button } from './button'

type ScrollState = {
  viewport: RefObject<HTMLDivElement>
  atEnd: boolean
  update: () => void
}
const Scroll = createContext<ScrollState | null>(null)

function useScroll() {
  const state = useContext(Scroll)
  if (!state) throw new Error('Missing MessageScrollerProvider')
  return state
}

export function MessageScrollerProvider({ children, autoScroll, defaultScrollPosition }: {
  children: ReactNode
  autoScroll: boolean
  defaultScrollPosition: 'start' | 'end'
}) {
  const viewport = useRef<HTMLDivElement>(null)
  const follow = useRef(defaultScrollPosition === 'end')
  const [atEnd, setAtEnd] = useState(true)
  function update() {
    const el = viewport.current
    if (!el) return
    follow.current = el.scrollHeight - el.clientHeight - el.scrollTop <= 8
    setAtEnd(follow.current)
  }
  useLayoutEffect(() => {
    const el = viewport.current
    if (!el) return
    function resize() {
      if (el && autoScroll && follow.current) el.scrollTop = el.scrollHeight
      update()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    if (el.firstElementChild) observer.observe(el.firstElementChild)
    return () => observer.disconnect()
  }, [autoScroll])
  return <Scroll.Provider value={{ viewport, atEnd, update }}>{children}</Scroll.Provider>
}

type DivProps = ComponentPropsWithoutRef<'div'>

export function MessageScroller({ className, ...props }: DivProps) {
  return <div className={cn('relative flex min-h-0 flex-col overflow-hidden', className)} {...props} />
}

export function MessageScrollerViewport({ className, ...props }: DivProps) {
  const { viewport, update } = useScroll()
  return <div ref={viewport} onScroll={update} role="region" tabIndex={0}
    className={cn('size-full min-h-0 overflow-y-auto overscroll-contain', className)} {...props} />
}

export function MessageScrollerContent({ className, ...props }: DivProps) {
  return <div className={cn('flex h-max min-h-full flex-col gap-6', className)} {...props} />
}

export function MessageScrollerItem({ className, messageId, ...props }: DivProps & { messageId: string }) {
  return <div className={cn('min-w-0 shrink-0', className)} data-message-id={messageId} {...props} />
}

export function MessageScrollerButton({ className, ...props }: ComponentPropsWithoutRef<'button'>) {
  const { viewport, atEnd } = useScroll()
  if (atEnd) return null
  return <Button type="button" size="icon" variant="secondary"
    className={cn('absolute bottom-4 -translate-x-1/2', className)}
    onClick={() => {
      const el = viewport.current
      if (el) el.scrollTop = el.scrollHeight
    }} {...props} />
}
