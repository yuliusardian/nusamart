import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MODULE_PERMISSIONS_KEY } from '../decorators/rbac/module-permissions.decorator.js';
import { ModulePermissionsEnum } from '../../domain/enums/module-permissions.enum.js';
import { ErrorEnum } from '../../domain/enums/error.enum.js';

@Injectable()
export class ModulePermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<
      ModulePermissionsEnum[]
    >(MODULE_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as
      | { roles?: string[]; permissions?: string[] }
      | undefined;

    if (!user || !Array.isArray(user.roles)) {
      throw new ForbiddenException(ErrorEnum.AUTH_ROLES_NOT_FOUND);
    }

    if (user.roles.includes('ROOT')) {
      return true;
    }

    if (!Array.isArray(user.permissions)) {
      throw new ForbiddenException(ErrorEnum.AUTH_PERMISSIONS_NOT_FOUND);
    }

    const hasAllPermissions = requiredPermissions.every((permission) =>
      user.permissions!.includes(permission),
    );

    if (!hasAllPermissions) {
      const missingPermissions = requiredPermissions.filter(
        (permission) => !user.permissions!.includes(permission),
      );
      throw new ForbiddenException(
        `Access denied. Missing permissions: ${missingPermissions.join(', ')}`,
      );
    }

    return true;
  }
}
