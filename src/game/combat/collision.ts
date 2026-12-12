/** Earliest segment/circle intersection, preventing fast projectiles tunneling. */
export function segmentCircleHit(x1: number, y1: number, x2: number, y2: number, cx: number, cy: number, radius: number): number | null {
  const fx = x1 - cx;
  const fy = y1 - cy;
  const c = fx * fx + fy * fy - radius * radius;
  if (c <= 0) return 0;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const a = dx * dx + dy * dy;
  if (a === 0) return null;
  const b = 2 * (fx * dx + fy * dy);
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;
  const t = (-b - Math.sqrt(discriminant)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

export interface CircleObstacle {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface MotionBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

/** Sweep the moving circle and slide along the closest contact, including when several obstacles meet. */
export function slideCircle(
  position: { x: number; y: number }, targetX: number, targetY: number, radius: number,
  obstacles: readonly CircleObstacle[], bounds: MotionBounds,
): void {
  let { x, y } = position;
  for (let step = 0; step <= obstacles.length; step++) {
    const dx = targetX - x, dy = targetY - y;
    if (dx * dx + dy * dy < 1e-8) break;
    let fraction = 1;
    let contact: CircleObstacle | undefined;
    for (const obstacle of obstacles) {
      const ox = x - obstacle.x, oy = y - obstacle.y;
      const reach = radius + obstacle.radius;
      // A touching circle can slide tangentially or leave. A residual overlap may also escape.
      if (ox * ox + oy * oy <= reach * reach + 1e-6 && ox * dx + oy * dy >= -1e-6) continue;
      const hit = segmentCircleHit(x, y, targetX, targetY, obstacle.x, obstacle.y, reach);
      if (hit === null || hit >= fraction) continue;
      fraction = hit;
      contact = obstacle;
    }
    x += dx * fraction;
    y += dy * fraction;
    if (!contact) break;
    const nx = x - contact.x, ny = y - contact.y;
    const normalLengthSquared = nx * nx + ny * ny;
    if (normalLengthSquared === 0) break;
    const inward = Math.min(0, (dx * nx + dy * ny) / normalLengthSquared);
    const remaining = 1 - fraction;
    targetX = Math.max(bounds.minX, Math.min(bounds.maxX, x + (dx - nx * inward) * remaining));
    targetY = Math.max(bounds.minY, Math.min(bounds.maxY, y + (dy - ny * inward) * remaining));
  }
  position.x = x;
  position.y = y;
}
