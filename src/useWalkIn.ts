import { useCallback, useEffect, useRef, useState } from 'react'
import { useWalkSource } from './walkSource'

/**
 * Walk-in mode for a page: only offered when a 3D file named `name` is in
 * public/models. While open, page scroll is locked; on close it is restored.
 * `ctaTarget` is the id of the section the walk-in's call-to-action jumps to.
 */
export function useWalkIn(name: string, ctaTarget: string) {
  const source = useWalkSource(name)
  const [walking, setWalking] = useState(false)
  const scrollY = useRef(0)

  const enter = useCallback(() => {
    scrollY.current = window.scrollY
    setWalking(true)
  }, [])
  const exit = useCallback(() => setWalking(false), [])
  const cta = useCallback(() => {
    setWalking(false)
    requestAnimationFrame(() => document.getElementById(ctaTarget)?.scrollIntoView())
  }, [ctaTarget])

  useEffect(() => {
    if (!walking) return
    const html = document.documentElement
    html.classList.add('is-walking')
    const y = scrollY.current
    return () => {
      html.classList.remove('is-walking')
      window.scrollTo(0, y)
    }
  }, [walking])

  return { source, walking, enter, exit, cta }
}
