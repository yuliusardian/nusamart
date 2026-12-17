import type { AuthUser, LoginCredentials, LoginResult } from './AuthUser'

export interface AuthRepository {
  login(credentials: LoginCredentials): Promise<LoginResult>
  me(): Promise<AuthUser>
}
