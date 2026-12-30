// Where Home was when a case file was opened from its recent list. Never patient details.
export interface ReturnPoint {
  count: number // rows loaded
  scrollY: number
  focusId: string
}

let point: ReturnPoint | undefined

export function setReturnPoint(next: ReturnPoint) {
  point = next
}

/** Also forgets it, so it is used once. */
export function takeReturnPoint(): ReturnPoint | undefined {
  const taken = point
  point = undefined
  return taken
}

// Stub for the tests of 05-04; Home does not use it yet.
export const homeState = {}
export function homeAtTop() {}
export function resetHomeState() {
  takeReturnPoint()
}
