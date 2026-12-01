export type UserRole =
  | 'ADMIN'
  | 'MANAGER'
  | 'DESIGNER'
  | 'MEASURER'
  | 'INSTALLER'
  | 'ACCOUNTANT';

export interface UserPayload {
  userId: string;
  email: string;
  role: UserRole;
}
