import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  ModulePermissionsEnum,
  UserRoleEnum,
} from '../../src/domain/enums/module-permissions.enum.js';
import { UserModel } from '../../src/domain/model/user/user.model.js';
import { AuthLoginUseCases } from '../../src/use-cases/auth/auth-login.use-cases.js';

function createUser(overrides?: Partial<UserModel>): UserModel {
  const u = new UserModel();
  u.id = '00000000-0000-4000-8000-000000000017';
  u.username = 'manager.s017';
  u.name = 'Yohana Wanggai';
  u.email = 'manager.s017@nusamart.co.id';
  u.password = '$2b$10$hashed';
  u.phone = null;
  u.role = UserRoleEnum.STORE_MANAGER;
  u.storeId = 'S017';
  u.isActive = true;
  Object.assign(u, overrides);
  return u;
}

describe('AuthLoginUseCases', () => {
  it('rejects empty credentials without querying repositories', async () => {
    const userRepo = { findByUsernameOrEmail: vi.fn() } as any;
    const storeRepo = { findByStoreId: vi.fn() } as any;
    const bcryptSvc = { compare: vi.fn(), hash: vi.fn() };
    const authSvc = { generateToken: vi.fn(), verifyToken: vi.fn() };

    const uc = new AuthLoginUseCases(userRepo, storeRepo, bcryptSvc, authSvc);
    await expect(
      uc.execute({ getIdentifier: () => '', getPassword: () => '' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(userRepo.findByUsernameOrEmail).not.toHaveBeenCalled();
  });

  it('rejects unknown users, inactive users, and wrong passwords uniformly', async () => {
    const storeRepo = { findByStoreId: vi.fn() } as any;
    const authSvc = { generateToken: vi.fn(), verifyToken: vi.fn() };

    // Unknown user
    const ucUnknown = new AuthLoginUseCases(
      { findByUsernameOrEmail: vi.fn().mockResolvedValue(null) } as any,
      storeRepo,
      { compare: vi.fn(), hash: vi.fn() },
      authSvc,
    );
    await expect(
      ucUnknown.execute({
        getIdentifier: () => 'ghost',
        getPassword: () => 'P@ssw0rd',
      }),
    ).rejects.toThrow('Invalid username or password');

    // Inactive user
    const ucInactive = new AuthLoginUseCases(
      {
        findByUsernameOrEmail: vi
          .fn()
          .mockResolvedValue(createUser({ isActive: false })),
      } as any,
      storeRepo,
      { compare: vi.fn(), hash: vi.fn() },
      authSvc,
    );
    await expect(
      ucInactive.execute({
        getIdentifier: () => 'manager.s017',
        getPassword: () => 'P@ssw0rd',
      }),
    ).rejects.toThrow('Invalid username or password');

    // Wrong password
    const ucWrongPw = new AuthLoginUseCases(
      { findByUsernameOrEmail: vi.fn().mockResolvedValue(createUser()) } as any,
      storeRepo,
      { compare: vi.fn().mockResolvedValue(false), hash: vi.fn() },
      authSvc,
    );
    await expect(
      ucWrongPw.execute({
        getIdentifier: () => 'manager.s017',
        getPassword: () => 'wrong',
      }),
    ).rejects.toThrow('Invalid username or password');
  });

  it('issues PASETO token with store metadata and role permissions on valid login', async () => {
    const userRepo = {
      findByUsernameOrEmail: vi.fn().mockResolvedValue(createUser()),
    } as any;
    const storeRepo = {
      findByStoreId: vi.fn().mockResolvedValue({
        storeId: 'S017',
        storeName: 'NusaMart Manokwari',
        city: 'Manokwari',
        timezone: 'WIT',
        status: 'active',
        openedDate: '2023-11-01',
      }),
    } as any;
    const bcryptSvc = {
      compare: vi.fn().mockResolvedValue(true),
      hash: vi.fn(),
    };
    const authSvc = {
      generateToken: vi.fn().mockResolvedValue('v3.local.mock-token'),
      verifyToken: vi.fn(),
    };

    const uc = new AuthLoginUseCases(userRepo, storeRepo, bcryptSvc, authSvc);
    const result = await uc.execute({
      getIdentifier: () => 'manager.s017',
      getPassword: () => 'P@ssw0rd',
    });

    expect(result.accessToken).toBe('v3.local.mock-token');
    expect(result.user).toEqual({
      id: '00000000-0000-4000-8000-000000000017',
      username: 'manager.s017',
      fullName: 'Yohana Wanggai',
      role: UserRoleEnum.STORE_MANAGER,
      storeId: 'S017',
      storeName: 'NusaMart Manokwari',
      timezone: 'WIT',
    });
    expect(authSvc.generateToken).toHaveBeenCalledWith(
      expect.objectContaining({
        role: UserRoleEnum.STORE_MANAGER,
        storeId: 'S017',
        permissions: [
          ModulePermissionsEnum.DAILY_SALES_READ,
          ModulePermissionsEnum.DAILY_SALES_EXPORT,
        ],
      }),
    );
  });
});
