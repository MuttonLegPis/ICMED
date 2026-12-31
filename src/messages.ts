// Error copy from the UI contract, word for word.
import { AdapterError, type AdapterErrorCode } from './adapters/DataAdapter'

export const EMPTY_UNIT_ID = 'Enter the unit ID.'
export const EMPTY_PASSWORD = 'Enter the password.'
export const EMPTY_NAME = 'Enter the name.'
export const NO_GENDER = 'Choose a gender.'
export const INVALID_AGE = 'Enter age in whole years, from 0 to 120, or leave it empty.'
export const PATIENT_NOT_SAVED = 'The patient was not saved. Try again.'
export const VISIT_NOT_SAVED = 'The visit was not saved. Your text is still on screen. Try again.'
export const TEXT_NOT_ADDED = 'That text is too long for this box, so it was not added.'
export const SETTINGS_NOT_LOADED = 'Could not load settings.'
export const SETTINGS_NOT_SAVED = 'The settings were not saved. Try again.'
export const BAD_VISIT_DATE = 'Choose a date that is not after today.'
export const boxTooLong = (box: string) => `${box} is too long to save. Shorten it to save this visit.`

export const changes = (n: number) => `${n} ${n === 1 ? 'change' : 'changes'}`
export const sendingTitle = (n: number) => `Sending ${changes(n)}…`
export const notSentTitle = (n: number) => `${changes(n)} not sent. Close anyway?`

// The Record type makes a new code without a message fail the type check.
const MESSAGES: Record<AdapterErrorCode, string> = {
  invalid_credentials: 'The unit ID or password is wrong. Check both and try again.',
  server_unreachable: 'Cannot reach the server. Check the internet connection and try again.',
  server_error: 'The server had a problem. Try again in a few minutes.',
  locked_out: 'Too many wrong attempts. Wait 15 minutes, then try again.',
  download_failed: 'The download stopped, so setup is not complete. Check the internet connection and set up again.',
  wrong_password: 'Wrong password. Try again.',
  wrong_password_offline: 'Wrong password. If it was changed recently, connect to the internet and try again.',
  password_changed_offline:
    'This password was changed. Connect to the internet and use the new password, or use the recovery code.',
  wrong_recovery_code: 'That code is not correct. Check each character and try again.',
  wrong_secret: 'Wrong password or recovery code.',
  wrong_confirmation: 'Type RESET to confirm.',
  pending_changes:
    'Cannot reset. {n} changes on this PC have not been uploaded yet. Connect to the internet and log in with the password first. If the number does not go down, contact the developer.',
  in_trash: 'This case file is in Trash.',
  internal: 'The app had a problem. Close it and open it again.',
}

export function errorMessage(error: unknown): string {
  if (!(error instanceof AdapterError)) return MESSAGES.internal
  const text = MESSAGES[error.code].replace('{n}', String(error.count ?? 0))
  return error.count === 1 ? text.replace('changes on this PC have', 'change on this PC has') : text
}
