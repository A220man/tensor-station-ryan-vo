import { describe, it, expect } from 'vitest'
import { clampZoom, clampViewport, MIN_ZOOM, MAX_ZOOM, screenToFlow } from './viewport'

describe('clampZoom', () => {
  it('keeps in-range zoom unchanged', () => {
    expect(clampZoom(1)).toBe(1)
    expect(clampZoom(MIN_ZOOM)).toBe(MIN_ZOOM)
    expect(clampZoom(MAX_ZOOM)).toBe(MAX_ZOOM)
  })

  it('clamps zoom below the minimum up to MIN_ZOOM', () => {
    expect(clampZoom(0.1)).toBe(MIN_ZOOM)
    expect(clampZoom(-5)).toBe(MIN_ZOOM)
  })

  it('clamps zoom above the maximum down to MAX_ZOOM', () => {
    expect(clampZoom(9)).toBe(MAX_ZOOM)
  })

  it('falls back to MIN_ZOOM for NaN', () => {
    expect(clampZoom(NaN)).toBe(MIN_ZOOM)
  })
})

describe('clampViewport', () => {
  const bounds = { width: 1000, height: 800 }

  it('leaves a valid viewport unchanged', () => {
    const vp = { x: 100, y: -50, zoom: 1.2 }
    expect(clampViewport(vp, bounds)).toEqual(vp)
  })

  it('clamps zoom while preserving finite pan', () => {
    const out = clampViewport({ x: 10, y: 20, zoom: 99 }, bounds)
    expect(out.zoom).toBe(MAX_ZOOM)
    expect(out.x).toBe(10)
    expect(out.y).toBe(20)
  })

  it('clamps pan offsets to +/- bounds', () => {
    const out = clampViewport({ x: 5000, y: -5000, zoom: 1 }, bounds)
    expect(out.x).toBe(1000)
    expect(out.y).toBe(-800)
  })

  it('falls back to safe defaults for non-finite input', () => {
    const out = clampViewport({ x: NaN, y: Infinity, zoom: NaN }, bounds)
    expect(out).toEqual({ x: 0, y: 0, zoom: MIN_ZOOM })
  })
})

describe('screenToFlow', () => {
  it('converts screen coordinates to flow coordinates with given viewport', () => {
    const viewport = { x: 100, y: 50, zoom: 2 }
    const { x, y } = screenToFlow(300, 250, viewport)
    expect(x).toBe(100)
    expect(y).toBe(100)
  })

  it('handles zero zoom gracefully (avoids division by zero)', () => {
    const viewport = { x: 0, y: 0, zoom: 0 }
    const { x, y } = screenToFlow(100, 100, viewport)
    expect(x).toBe(0)
    expect(y).toBe(0)
  })

  it('passes through when viewport is at origin with zoom 1', () => {
    const viewport = { x: 0, y: 0, zoom: 1 }
    const { x, y } = screenToFlow(50, 75, viewport)
    expect(x).toBe(50)
    expect(y).toBe(75)
  })

  it('converts screen coordinates to flow coordinates with zoom at MIN_ZOOM', () => {
    const viewport = { x: 0, y: 0, zoom: MIN_ZOOM }
    const { x, y } = screenToFlow(100, 100, viewport)
    expect(x).toBe(100 / MIN_ZOOM)
    expect(y).toBe(100 / MIN_ZOOM)
  })

  it('converts screen coordinates to flow coordinates with zoom at MAX_ZOOM', () => {
    const viewport = { x: 0, y: 0, zoom: MAX_ZOOM }
    const { x, y } = screenToFlow(100, 100, viewport)
    expect(x).toBe(100 / MAX_ZOOM)
    expect(y).toBe(100 / MAX_ZOOM)
  })

  it('converts screen coordinates with negative x', () => {
    const viewport = { x: 100, y: 50, zoom: 2 }
    const { x, y } = screenToFlow(-50, 250, viewport)
    expect(x).toBe(-75)
    expect(y).toBe(100)
  })

  it('converts screen coordinates with negative y', () => {
    const viewport = { x: 100, y: 50, zoom: 2 }
    const { x, y } = screenToFlow(300, -50, viewport)
    expect(x).toBe(100)
    expect(y).toBe(-50)
  })
})
