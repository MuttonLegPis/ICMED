// jsdom has none of these. A test that needs a callback to run replaces the stub itself.
class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}
globalThis.ResizeObserver = Observer
globalThis.IntersectionObserver = Observer as unknown as typeof IntersectionObserver
Element.prototype.scrollIntoView = () => {}
window.scrollTo = () => {}
document.execCommand = () => false
document.queryCommandState = () => false
Selection.prototype.modify = () => {}
