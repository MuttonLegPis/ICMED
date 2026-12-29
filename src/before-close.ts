// The one question App.vue asks before the window closes. Only the card being written answers it.
type Hook = () => Promise<boolean>

let hook: Hook | undefined

export function setBeforeClose(next: Hook | undefined) {
  hook = next
}

export function mayClose(): Promise<boolean> {
  return hook ? hook() : Promise.resolve(true)
}
