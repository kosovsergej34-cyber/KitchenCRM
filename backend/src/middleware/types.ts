export type UserRole =
  | 'OWNER'
  | 'MANAGER'
  | 'DESIGNER'
  | 'MEASURER'
  | 'INSTALLER'
  | 'ACCOUNTANT'
  | 'PRODUCTION';

export interface UserPayload {
  userId: string;
  email: string;
  role: UserRole;
}
