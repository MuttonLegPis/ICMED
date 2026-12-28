export type ClinicId = 'vasna' | 'vadodara'
export type Notice = 'password_changed' | 'recovery_session'
export type SessionState =
  | { kind: 'setup_required' }
  | { kind: 'locked'; clinicId: ClinicId }
  | { kind: 'unlocked'; clinicId: ClinicId; notice: Notice | null }
  | { kind: 'startup_error'; path: string; code: string }

export const UNIT_NAMES: Record<ClinicId, string> = { vasna: 'Vasna', vadodara: 'Vadodara' }
