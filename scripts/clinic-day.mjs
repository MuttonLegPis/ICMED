// Says from the two backups of one day whether both PCs hold the same records.
// node scripts/clinic-day.mjs FILE FILE YYYY-MM-DD
// The files are real records: it prints numbers only, never a name, a text or a code.
import { DatabaseSync } from 'node:sqlite'
import { isDeepStrictEqual } from 'node:util'

const [first, second, day] = process.argv.slice(2)
if (!second || !/^\d{4}-\d{2}-\d{2}$/.test(day ?? '')) {
  console.error('usage: node scripts/clinic-day.mjs FILE FILE YYYY-MM-DD')
  process.exit(2)
}

const TABLES = ['patients', 'case_files', 'visits']
const UNITS = { vasna: 'Vasna', vadodara: 'Vadodara' }
const indiaDay = (instant) => new Date(Date.parse(instant) + 5.5 * 3_600_000).toISOString().slice(0, 10)

function rowsIn(path) {
  const db = new DatabaseSync(path, { readOnly: true })
  try {
    const rows = Object.fromEntries(TABLES.map((table) => [table, db.prepare(`SELECT * FROM ${table}`).all()]))
    return { ...rows, unit: db.prepare(`SELECT value FROM app_meta WHERE key = 'clinic_id'`).get()?.value }
  } finally {
    db.close()
  }
}

const files = [first, second].map(rowsIn)
let pass = true

files.forEach((rows, i) => {
  const today = rows.visits.filter((visit) => indiaDay(visit.visit_date) === day)
  const units = Object.entries(UNITS).map(([id, name]) => {
    const mine = today.filter((visit) => visit.clinic_id === id)
    if (mine.every((visit) => visit.deleted_at)) pass = false
    return `${name} ${mine.length} (${mine.filter((visit) => visit.deleted_at).length} in Trash)`
  })
  const unsent = TABLES.flatMap((table) => rows[table]).filter((row) => row.sync_status !== 'synced').length
  if (unsent) pass = false
  console.log(`File ${i + 1}: from ${UNITS[rows.unit] ?? 'an unknown unit'}; visits on ${day}: ${units.join(', ')}; not sent: ${unsent}`)
})

// One PC's file given twice would always be the same records.
if (files[0].unit === files[1].unit) {
  pass = false
  console.log('both files are from the same unit: take one from each PC')
}

let same = true
for (const table of TABLES) {
  // sync_status is each PC's own, so it is not compared.
  const [a, b] = files.map((rows) => new Map(rows[table].map(({ sync_status, ...row }) => [row.id, row])))
  const missing = [...a.keys()].filter((id) => !b.has(id)).length + [...b.keys()].filter((id) => !a.has(id)).length
  const different = [...a].filter(([id, row]) => b.has(id) && !isDeepStrictEqual(row, b.get(id))).length
  if (missing || different) {
    same = false
    console.log(`${table}: ${missing} missing from one file, ${different} different`)
  }
}
console.log(same ? 'same records' : 'the records differ')
console.log(`Result: ${pass && same ? 'pass' : 'fail'}`)
process.exitCode = pass && same ? 0 : 1
