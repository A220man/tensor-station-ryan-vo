// Pure helpers for adding nodes to the workflow canvas via drag-and-drop.
// Kept free of React/ReactFlow so the mapping is unit-testable in isolation.

import type { Node } from 'reactflow'

/** Human-readable labels for the node types exposed in the palette. */
export const NODE_LABELS: Record<string, string> = {
  checkpoint_loader: 'Checkpoint Loader',
  clip_encode: 'CLIP Text Encode',
  ksampler: 'KSampler',
  vae_decode: 'VAE Decode',
  save_image: 'Save Image',
  lora_loader: 'LoRA Loader',
  controlnet: 'ControlNet',
}

export interface Point {
  x: number
  y: number
}

/**
 * Build a new canvas node for a dropped palette type at the given position.
 * Returns null for unknown/empty types so callers can ignore stray drops.
 * Ids are namespaced with `node-` and a monotonic-ish unique suffix to avoid
 * clashing with the built-in numeric ids.
 */
export function createNodeFromDrop(type: string, position: Point, idSuffix: string | number): Node | null {
  const label = NODE_LABELS[type]
  if (!label) return null
  const x = Number.isFinite(position.x) ? position.x : 0
  const y = Number.isFinite(position.y) ? position.y : 0
  return {
    id: `node-${type}-${idSuffix}`,
    type,
    position: { x, y },
    data: { label },
  }
}
