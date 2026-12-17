import { apiRequest } from '@/core/http/apiClient'
import type { AuthRepository } from '../domain/AuthRepository'
import type { AuthUser, LoginCredentials, LoginResult } from '../domain/AuthUser'

export class AuthApiRepository implements AuthRepository {
  async login(credentials: LoginCredentials): Promise<LoginResult> {
    return apiRequest<LoginResult>('/auth/login', {
      method: 'POST',
      body: credentials,
    })
  }

  async me(): Promise<AuthUser> {
    return apiRequest<AuthUser>('/auth/me')
  }
}

export const authRepository: AuthRepository = new AuthApiRepository()
