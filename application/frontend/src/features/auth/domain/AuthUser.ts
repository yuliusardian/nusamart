export type UserRole = 'store_manager' | 'finance'

export interface AuthUser {
  id: string
  username: string
  fullName?: string
  role: UserRole
  storeId: string | null
  storeName?: string | null
  timezone?: string | null
}

export interface LoginCredentials {
  username: string
  password: string
}

export interface LoginResult {
  accessToken: string
  user: AuthUser
}
