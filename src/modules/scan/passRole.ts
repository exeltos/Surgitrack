import type {UserRole} from '../../store/types';

/** Who has «Το QR μου»: the two sides of a handover, a department and Sterilization. */
export const hasHandoverPass = (role: UserRole) => role === 'DEPARTMENT' || role === 'STERILIZATION';

export const isSterilizationRole = (role: UserRole) => role === 'STERILIZATION';
