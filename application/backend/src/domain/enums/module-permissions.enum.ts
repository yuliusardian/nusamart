export enum UserRoleEnum {
  FINANCE = 'finance',
  STORE_MANAGER = 'store_manager',
}

export enum ModulePermissionsEnum {
  STORES_LIST = 'STORES:LIST',
  DAILY_SALES_READ = 'DAILY_SALES:READ',
  DAILY_SALES_EXPORT = 'DAILY_SALES:EXPORT',
}

export const ROLE_PERMISSIONS: Record<UserRoleEnum, ModulePermissionsEnum[]> = {
  [UserRoleEnum.FINANCE]: [
    ModulePermissionsEnum.STORES_LIST,
    ModulePermissionsEnum.DAILY_SALES_READ,
    ModulePermissionsEnum.DAILY_SALES_EXPORT,
  ],
  [UserRoleEnum.STORE_MANAGER]: [
    ModulePermissionsEnum.DAILY_SALES_READ,
    ModulePermissionsEnum.DAILY_SALES_EXPORT,
  ],
};
