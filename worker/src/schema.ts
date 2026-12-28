// What /sync accepts. These keys are also the only table and column names put into SQL.
import { z } from 'zod'

// Lowered from 100: deployed pushes of 100 and 50 rows went over the free plan's 10 ms of CPU.
export const PUSH_MAX_ROWS = 25
export const PUSH_MAX_BYTES = 1024 * 1024
// shortcut: pages are limited by rows, not bytes; add a byte limit if long notes make pulls fail.
export const PULL_MAX_ROWS = 500

const id = z.uuid()
// One fixed format: the newest edit is decided by comparing these as strings.
const timestamp = z.iso.datetime({ precision: 3 })
const date = z.iso.date()
const text = (max: number) => z.string().max(max)
const short = text(64)
const richText = text(100_000).nullable()

// Every column is required: a missing one would be blanked by an update.
const common = {
  id,
  clinic_id: z.enum(['vasna', 'vadodara']),
  updated_at: timestamp,
  deleted_at: timestamp.nullable(),
  trash_group_id: id.nullable(),
}

export const rowSchemas = {
  patients: z.strictObject({
    ...common,
    patient_code: short.nullable(),
    full_name: text(200),
    phone: short.nullable(),
    age: z.int().nullable(),
    age_recorded_on: date.nullable(),
    gender: short,
    address: text(1000).nullable(),
  }),
  case_files: z.strictObject({ ...common, patient_id: id, opened_date: date.nullable() }),
  visits: z.strictObject({
    ...common,
    case_file_id: id,
    visit_date: timestamp,
    complain: richText,
    treatment: richText,
    footnote: richText,
  }),
}

export type Table = keyof typeof rowSchemas
export const TABLES = Object.keys(rowSchemas) as Table[]
export const columns = (table: Table) => Object.keys(rowSchemas[table].shape)

const change = <T extends Table>(table: T) => z.strictObject({ table: z.literal(table), row: rowSchemas[table] })

export const pushSchema = z.strictObject({
  changes: z
    .array(z.discriminatedUnion('table', [change('patients'), change('case_files'), change('visits')]))
    .max(PUSH_MAX_ROWS)
    .refine((changes) => new Set(changes.map((c) => `${c.table} ${c.row.id}`)).size === changes.length),
})
