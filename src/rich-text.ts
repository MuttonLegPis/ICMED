// The one allowlist for note text. It builds new elements from a parsed copy, so no attribute,
// script or unknown element can come through. Used on everything that is saved or shown.

const DROP = 'script,style,img,svg,math,iframe,object,embed,video,audio,template,noscript,meta,link,title'
const TAGS: Record<string, string> = {
  DIV: 'div', P: 'div', H1: 'div', H2: 'div', H3: 'div', H4: 'div', H5: 'div', H6: 'div', TR: 'div',
  UL: 'ul', OL: 'ul', LI: 'li',
}

function marks(el: HTMLElement) {
  const css = el.style
  const weight = css.fontWeight
  const found: string[] = []
  if (weight ? weight === 'bold' || weight === 'bolder' || Number(weight) >= 600 : el.matches('b,strong')) found.push('b')
  if (css.fontStyle ? css.fontStyle === 'italic' : el.matches('i,em')) found.push('i')
  if (el.matches('u') || (css.textDecorationLine || css.textDecoration || '').includes('underline')) found.push('u')
  return found
}

// The list a stray item belongs to: the one just before it, or a new one.
function listIn(parent: Element) {
  let last = parent.lastChild
  while (last?.nodeType === 3 && !last.textContent!.trim()) last = last.previousSibling
  return last?.nodeName === 'UL' ? (last as Element) : parent.appendChild(parent.ownerDocument.createElement('ul'))
}

function copy(from: Node, to: Element) {
  const doc = to.ownerDocument
  for (const child of from.childNodes) {
    if (child.nodeType === 3) to.append(doc.createTextNode(child.textContent!))
    const node = child as HTMLElement
    if (node.nodeType !== 1 || node.matches(DROP)) continue
    const style = node.getAttribute('style') ?? ''
    // Word sends a list as paragraphs, with the bullet glyph typed into an ignored span.
    if (/mso-list:\s*ignore/i.test(style)) continue
    if (node.tagName === 'BR') {
      to.append(doc.createElement('br'))
      continue
    }
    const tag = /mso-list:/i.test(style) ? 'li' : TAGS[node.tagName]
    let target = to
    if (tag) {
      if (tag === 'li' && target.nodeName !== 'UL') target = listIn(target)
      target = target.appendChild(doc.createElement(tag))
    }
    for (const mark of marks(node)) target = target.appendChild(doc.createElement(mark))
    copy(node, target)
    if (node.matches('td,th')) target.append(' ')
  }
}

/** Only b, i, u, ul, li, div and br, without attributes. */
export function sanitize(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html') // inert: nothing runs or loads
  const out = parsed.createElement('div')
  copy(parsed.body, out)
  return out.innerHTML
}

/** The text on one line. The input must be sanitized. */
export function plainText(html: string): string {
  // A space at each block edge, or textContent joins the words of neighbouring blocks.
  const spaced = html.replace(/<\/?(div|ul|li)>|<br>/g, ' ')
  return new DOMParser().parseFromString(spaced, 'text/html').body.textContent!.replace(/\s+/g, ' ').trim()
}
