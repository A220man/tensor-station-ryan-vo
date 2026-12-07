import { describe, it, expect } from 'vitest'
import { createNodeFromDrop, NODE_LABELS } from './nodes'

describe('createNodeFromDrop', () => {
  it('creates a node with label and position for a known type', () => {
    const node = createNodeFromDrop('ksampler', { x: 120, y: 340 }, 7)
    expect(node).not.toBeNull()
    expect(node!.id).toBe('node-ksampler-7')
    expect(node!.type).toBe('ksampler')
    expect(node!.position).toEqual({ x: 120, y: 340 })
    expect(node!.data).toEqual({ label: NODE_LABELS.ksampler })
  })

  it('returns null for an unknown type', () => {
    expect(createNodeFromDrop('does_not_exist', { x: 0, y: 0 }, 1)).toBeNull()
  })

  it('returns null for an empty type', () => {
    expect(createNodeFromDrop('', { x: 0, y: 0 }, 1)).toBeNull()
  })

  it('falls back to origin for non-finite positions', () => {
    const node = createNodeFromDrop('controlnet', { x: NaN, y: Infinity }, 2)
    expect(node!.position).toEqual({ x: 0, y: 0 })
  })
})
