/** Instances created but not shown yet, so the grid can play the drop
 * animation once on their first mount and not on tab switches or reloads.
 * Never persisted, and no component needs to re-render on it, so a plain Set
 * is enough. */
const newInstanceIds = new Set<string>()

export function markWidgetNew(instanceId: string) {
  newInstanceIds.add(instanceId)
}

export function isWidgetNew(instanceId: string): boolean {
  return newInstanceIds.has(instanceId)
}

export function markWidgetSeen(instanceId: string) {
  newInstanceIds.delete(instanceId)
}
