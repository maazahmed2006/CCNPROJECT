export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

export function center(rect: Rect): Point {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
}

/** Point where the line from `rect`'s centre toward `toward` leaves the rectangle. */
export function borderPoint(rect: Rect, toward: Point): Point {
  const c = center(rect)
  const dx = toward.x - c.x
  const dy = toward.y - c.y
  if (dx === 0 && dy === 0) return c
  const halfW = rect.width / 2
  const halfH = rect.height / 2
  const scale = 1 / Math.max(Math.abs(dx) / halfW || 0, Math.abs(dy) / halfH || 0)
  return { x: c.x + dx * scale, y: c.y + dy * scale }
}

/** Moves `from` toward `to` by `distance` pixels (clamped to the segment). */
export function along(from: Point, to: Point, distance: number): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length === 0) return from
  const t = Math.min(distance / length, 0.5)
  return { x: from.x + dx * t, y: from.y + dy * t }
}

/** Offsets a segment sideways so parallel links between the same two devices do not overlap. */
export function offsetSegment(a: Point, b: Point, offset: number): [Point, Point] {
  if (offset === 0) return [a, b]
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = Math.hypot(dx, dy) || 1
  const nx = (-dy / length) * offset
  const ny = (dx / length) * offset
  return [
    { x: a.x + nx, y: a.y + ny },
    { x: b.x + nx, y: b.y + ny },
  ]
}
