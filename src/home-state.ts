// What Home remembers until the app closes: ids and view settings, never patient details.
import type { CaseFileSort } from './adapters/DataAdapter'
import type { ClinicId } from './types/session'

export interface HomeState {
  tab: 'today' | 'files'
  unit?: ClinicId | 'all' // none until another than the logged-in unit was chosen
  sort: CaseFileSort
  descending: boolean
  scrollY: number
  count: number // rows loaded
  openedId?: string // the row opened last
  openedInView: boolean // it was on the screen when Home was left
}

const initial = (): HomeState => ({
  tab: 'today',
  unit: undefined,
  sort: 'lastVisit',
  descending: true,
  scrollY: 0,
  count: 0,
  openedId: undefined,
  openedInView: false,
})

export const homeState = initial()

/** The next visit to Home starts at the top, with nothing highlighted. Filter and sort stay. */
export function homeAtTop() {
  Object.assign(homeState, { scrollY: 0, count: 0, openedId: undefined, openedInView: false })
}

/** Everything, for tests. */
export function resetHomeState() {
  Object.assign(homeState, initial())
}
