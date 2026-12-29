// All note text here is invented.
import { describe, expect, test, vi } from 'vitest'
import { append, BOX_LIMIT, bullet, plainText, sanitize } from './rich-text'

const ALLOWED = ['B', 'I', 'U', 'UL', 'LI', 'DIV', 'BR']

/** The output has only the allowed elements, without attributes, and a second pass keeps it. */
function expectClean(out: string) {
  const elements = [...new DOMParser().parseFromString(out, 'text/html').body.querySelectorAll('*')]
  expect(elements.filter((e) => !ALLOWED.includes(e.tagName) || e.attributes.length).map((e) => e.outerHTML)).toEqual([])
  expect(sanitize(out)).toBe(out)
}

function check(input: string, output: string) {
  const out = sanitize(input)
  expect(out).toBe(output)
  expectClean(out)
}

describe('what a paste becomes', () => {
  test.each([
    ['<strong>x</strong>', '<b>x</b>'],
    ['<span style="font-weight:bold">x</span>', '<b>x</b>'],
    ['<span style="font-weight:bolder">x</span>', '<b>x</b>'],
    ['<span style="font-weight:700">x</span>', '<b>x</b>'],
    ['<b style="font-weight:normal">x</b>', 'x'],
    ['<strong style="font-weight:400">x</strong>', 'x'],
    ['<em>x</em>', '<i>x</i>'],
    ['<span style="font-style:italic">x</span>', '<i>x</i>'],
    ['<i style="font-style:normal">x</i>', 'x'],
    ['<u>x</u>', '<u>x</u>'],
    ['<span style="text-decoration:underline">x</span>', '<u>x</u>'],
    ['<span style="text-decoration-line:underline">x</span>', '<u>x</u>'],
    ['<span style="font-weight:600;font-style:italic;text-decoration:underline">x</span>', '<b><i><u>x</u></i></b>'],
    ['<p>a</p><p>b</p>', '<div>a</div><div>b</div>'],
    ['<h1>a</h1><h2>b</h2><h3>c</h3><h4>d</h4><h5>e</h5><h6>f</h6>', '<div>a</div><div>b</div><div>c</div><div>d</div><div>e</div><div>f</div>'],
    ['<table><tbody><tr><td>a</td><th>b</th></tr><tr><td>c</td></tr></tbody></table>', '<div>a b </div><div>c </div>'],
    ['<ol start="3"><li>a</li><li>b</li></ol>', '<ul><li>a</li><li>b</li></ul>'],
    ['<a href="https://example.com" title="t">a link</a>', 'a link'],
    ['<span class="c" style="color:red">a</span> <font face="Arial" color="red" size="5">b</font>', 'a b'],
    ['a<img src="x.png" alt="picture">b', 'ab'],
    ['a<script>alert(1)</script><style>p{color:red}</style>b', 'ab'],
    ['a<object data="x">o</object><embed src="x"><video src="x">v</video><audio src="x">s</audio>b', 'ab'],
  ])('%s becomes %s', check)

  const item = (text: string) =>
    `<p class="MsoListParagraph" style='mso-list:l0 level1 lfo1'><![if !supportLists]>` +
    `<span style='font-family:Symbol;mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span>` +
    `<![endif]>${text}<o:p></o:p></p>`

  test('Word list paragraphs become one list without the typed bullet', () => {
    check(item('rest') + item('<b>fluids</b>'), '<ul><li>rest</li><li><b>fluids</b></li></ul>')
    check(`${item('rest')}\n\n${item('fluids')}`, '<ul><li>rest</li><li>fluids</li></ul>\n\n')
  })

  test.each([
    ['<li>a</li><li>b</li>', '<ul><li>a</li><li>b</li></ul>'],
    ['<div><li>a</li></div>', '<div><ul><li>a</li></ul></div>'],
  ])('%s gets a list', check)
})

describe('hostile input', () => {
  test.each([
    ['<div onclick="alert(1)" style="x" id="i" class="c" data-x="1">a</div>', '<div>a</div>'],
    ['<a href="javascript:alert(1)">a</a>', 'a'],
    ['<img src="x" onerror="alert(1)">', ''],
    ['<svg onload="alert(1)"><script>alert(1)</script><text>s</text></svg>', ''],
    ['<math><mtext><img src="x" onerror="alert(1)"></mtext></math>', ''],
    ['<iframe src="https://example.com">f</iframe>', ''],
    ['<style>@import "x";</style>', ''],
    ['<template><img src="x" onerror="alert(1)"></template>', ''],
    ['<meta http-equiv="refresh" content="0"><link rel="stylesheet" href="x"><title>t</title>', ''],
    ['<noscript><img src="x"></noscript>', ''],
    ['a<!-- hidden -->b', 'ab'],
    ['<custom-tag onfocus="alert(1)">a</custom-tag><button onclick="alert(1)">b</button><input value="c" autofocus onfocus="alert(1)">', 'ab'],
    ['<body onload="alert(1)">a</body>', 'a'],
  ])('%s leaves %s', check)

  test('nothing in the input runs', () => {
    const ran = '<script>window.ran = 1</script><img src="x" onerror="window.ran = 1"><svg onload="window.ran = 1"></svg>'
    sanitize(ran)
    plainText(sanitize(ran))
    expect('ran' in window).toBe(false)
  })
})

describe('text', () => {
  test.each([
    ['x &lt; 3 &amp; y &gt; 2', 'x &lt; 3 &amp; y &gt; 2', 'x < 3 & y > 2'],
    ['x < 3 & y', 'x &lt; 3 &amp; y', 'x < 3 & y'],
    ['&lt;script&gt;', '&lt;script&gt;', '<script>'],
    ['<b>ઉધરસ</b> અને તાવ 😀', '<b>ઉધરસ</b> અને તાવ 😀', 'ઉધરસ અને તાવ 😀'],
    [
      '<h1>one</h1><ul><li>two</li><li>three</li></ul>four<br>five<p>six</p>',
      '<div>one</div><ul><li>two</li><li>three</li></ul>four<br>five<div>six</div>',
      'one two three four five six',
    ],
    ['<table><tr><td>a</td><td>b</td></tr><tr><td>c</td></tr></table>', '<div>a b </div><div>c </div>', 'a b c'],
    [
      '<blockquote>one</blockquote><section>two</section><article>three</article><pre>four</pre>',
      '<div>one</div><div>two</div><div>three</div><div>four</div>',
      'one two three four',
    ],
    [
      '<dl><dt>one</dt><dd>two</dd></dl><figure>three<figcaption>four</figcaption></figure><center>five</center>',
      '<div><div>one</div><div>two</div></div><div>three<div>four</div></div><div>five</div>',
      'one two three four five',
    ],
    ['<header>one</header><main>two</main><footer>three</footer>', '<div>one</div><div>two</div><div>three</div>', 'one two three'],
    ['one<hr>two', 'one<br>two', 'one two'],
    ['co<b>ug</b>h', 'co<b>ug</b>h', 'cough'],
  ])('%s is kept in order', (input, output, plain) => {
    check(input, output)
    expect(plainText(output)).toBe(plain)
  })

  test.each([
    '',
    '<br>',
    '<div></div><div><br></div>',
    '<b></b><i><u></u></i>',
    '<ul><li><br></li></ul>',
    '<div>&nbsp; &nbsp;</div>',
    '<p> </p>\n',
  ])('%j has no text', (input) => {
    expect(plainText(sanitize(input))).toBe('')
  })

  test('empty input gives empty output', () => {
    expect(sanitize('')).toBe('')
    expect(plainText('')).toBe('')
  })

  test('a box holds what the Worker takes', () => {
    expect(BOX_LIMIT).toBe(100_000)
  })
})

const views = import.meta.glob<string>('/src/**/*.vue', { query: '?raw', import: 'default', eager: true })

const showsUnsanitized = (source: string) =>
  (source.match(/v-html\b/g)?.length ?? 0) !== (source.match(/v-html="sanitize\(/g)?.length ?? 0)

describe('every v-html value is sanitized', () => {
  test('fails on a sample that is not', () => {
    expect(showsUnsanitized('<div v-html="visit.complain" />')).toBe(true)
    expect(showsUnsanitized('<p v-html="sanitize(a)" /><p v-html=\'b\' />')).toBe(true)
  })

  test('passes on the real tree', () => {
    expect(views['/src/components/VisitCard.vue']).toContain('v-html="sanitize(')
    expect(Object.entries(views).filter(([, source]) => showsUnsanitized(source)).map(([path]) => path)).toEqual([])
  })
})

// What the commands do is checked in the real window (scripts/app-smoke.mjs); jsdom has no editor.
test('a bullet counts the caret from the paragraph start, so wrapping cannot move it', () => {
  const box = document.body.appendChild(document.createElement('div'))
  box.textContent = 'item'
  getSelection()!.collapse(box.firstChild, 4)
  const moved = vi.spyOn(Selection.prototype, 'modify')
  bullet()
  expect(moved.mock.calls).toEqual([
    ['extend', 'backward', 'paragraphboundary'],
    ['move', 'backward', 'paragraphboundary'],
  ])
  moved.mockRestore()
  box.remove()
})

// Where the caret is, and what the box holds, when the browser is asked to insert.
function appendTo(content: string) {
  const box = document.body.appendChild(document.createElement('div'))
  box.innerHTML = content
  let found: unknown
  const run = vi.spyOn(document, 'execCommand').mockImplementation((command, _, value) => {
    const range = getSelection()!.getRangeAt(0)
    const at = range.startContainer as Element
    found = { command, value, box: box.innerHTML, at: at === box ? 'box' : at.outerHTML, selected: range.toString() }
    return true
  })
  append(box, '<b>old</b>')
  run.mockRestore()
  box.remove()
  return found
}

test.each([
  ['text', 'first', 'first<div><br></div>'],
  ['a list at the end', 'a<ul><li>b</li></ul>', 'a<ul><li>b</li></ul><div><br></div>'],
  ['an empty line at the end', 'a<div><br></div>', 'a<div><br></div>'],
])('append puts the earlier text on its own line after %s', (_, content, box) => {
  expect(appendTo(content)).toEqual({ command: 'insertHTML', value: '<b>old</b>', box, at: '<div><br></div>', selected: '' })
})

test.each(['', '<div><br></div>'])('append replaces the content of a box without text, %j', (content) => {
  expect(appendTo(content)).toMatchObject({ box: content, at: 'box' })
})

test.each(['<pre>a\nb</pre>', '<div style="white-space: pre-wrap"><span>a\r\nb</span></div>'])(
  'preformatted lines stay separate lines, %j',
  (input) => {
    expect(sanitize(input)).toBe('<div>a<br>b</div>')
  },
)
