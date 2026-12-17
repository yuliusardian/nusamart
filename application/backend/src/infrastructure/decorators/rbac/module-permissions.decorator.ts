import { SetMetadata } from '@nestjs/common';
import { ModulePermissionsEnum } from '../../../domain/enums/module-permissions.enum.js';

export const MODULE_PERMISSIONS_KEY = 'module_permissions';
export const RequireModulePermissions = (
  ...permissions: (ModulePermissionsEnum | undefined)[]
) =>
  SetMetadata(
    MODULE_PERMISSIONS_KEY,
    permissions.filter((p): p is ModulePermissionsEnum => p !== undefined),
  );
