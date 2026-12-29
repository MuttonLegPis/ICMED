// The one allowlist for note text. It builds new elements from a parsed copy, so no attribute,
// script or unknown element can come through. Used on everything that is saved or shown.

/** UTF-16 units of sanitized HTML in one box. The Worker's limit, in worker/src/schema.ts. */
export const BOX_LIMIT = 100_000

const DROP = 'script,style,img,svg,math,iframe,object,embed,video,audio,template,noscript,meta,link,title'
// Every block element starts a line, or the words of neighbouring blocks run together.
const BLOCKS =
  'DIV P H1 H2 H3 H4 H5 H6 TR CAPTION BLOCKQUOTE PRE CENTER ADDRESS SECTION ARTICLE ASIDE HEADER FOOTER NAV MAIN ' +
  'FIGURE FIGCAPTION DL DT DD FORM FIELDSET'
const TAGS: Record<string, string> = {
  ...Object.fromEntries(BLOCKS.split(' ').map((tag) => [tag, 'div'])),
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

// pre: the text is preformatted, so its newlines are line breaks.
function copy(from: Node, to: Element, pre = false) {
  const doc = to.ownerDocument
  for (const child of from.childNodes) {
    if (child.nodeType === 3) {
      const lines = pre ? child.textContent!.split(/\r?\n/) : [child.textContent!]
      lines.forEach((line, i) => to.append(...(i ? [doc.createElement('br'), line] : [line])))
    }
    const node = child as HTMLElement
    if (node.nodeType !== 1 || node.matches(DROP)) continue
    const style = node.getAttribute('style') ?? ''
    // Word sends a list as paragraphs, with the bullet glyph typed into an ignored span.
    if (/mso-list:\s*ignore/i.test(style)) continue
    if (node.tagName === 'BR' || node.tagName === 'HR') {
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
    copy(node, target, pre || node.tagName === 'PRE' || node.style.whiteSpace.startsWith('pre'))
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

/** The bullet list command. Chromium moves the caret to the paragraph start, so it is put back. Counting
 * from the visual line would not do: the indent moves where a long line wraps. */
export function bullet() {
  const selection = getSelection()!
  let at: number | undefined // characters from the paragraph start
  if (selection.isCollapsed) {
    const caret = selection.getRangeAt(0).cloneRange()
    selection.modify('extend', 'backward', 'paragraphboundary')
    at = selection.toString().length
    selection.removeAllRanges()
    selection.addRange(caret)
  }
  document.execCommand('insertUnorderedList')
  if (at === undefined) return
  selection.modify('move', 'backward', 'paragraphboundary')
  // Measured as counted, in UTF-16 units: one "character" move can cover several of them (Gujarati, emoji).
  let seen = 0
  while (seen < at) {
    selection.modify('extend', 'forward', 'character')
    const length = selection.toString().length
    if (length === seen) break // the end of the text
    seen = length
  }
  selection.collapseToEnd()
}

/** Adds sanitized HTML below the box's text. The box must have focus. */
export function append(box: HTMLElement, html: string) {
  if (box.textContent!.trim()) {
    // Without an empty line of its own the browser joins the text to the last line, or puts it in a list item.
    let line = box.lastChild as HTMLElement
    if (!(line.nodeName === 'DIV' && line.innerHTML === '<br>')) {
      line = box.appendChild(document.createElement('div'))
      line.append(document.createElement('br'))
    }
    getSelection()!.collapse(line, 0)
  } else getSelection()!.selectAllChildren(box)
  // A browser command, so that one Ctrl+Z takes it out again.
  document.execCommand('insertHTML', false, html)
}

/** The text on one line. The input must be sanitized. */
export function plainText(html: string): string {
  // A space at each block edge, or textContent joins the words of neighbouring blocks.
  const spaced = html.replace(/<\/?(div|ul|li)>|<br>/g, ' ')
  return new DOMParser().parseFromString(spaced, 'text/html').body.textContent!.replace(/\s+/g, ' ').trim()
}
