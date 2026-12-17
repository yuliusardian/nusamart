export interface AuthUserRoleDtoInterface {
  id: string;
  name: string;
}

export interface AuthUserOrganizationItemInterface {
  id: string;
  name: string;
}

export interface AuthUserOrganizationAliasInterface {
  id: string;
  name: string;
  description?: string | null;
  division?: AuthUserOrganizationItemInterface | null;
  department?: AuthUserOrganizationItemInterface | null;
  section?: AuthUserOrganizationItemInterface | null;
  line?: AuthUserOrganizationItemInterface | null;
  group?: AuthUserOrganizationItemInterface | null;
}

export interface AuthUserProfileDtoInterface {
  id: string;
  name: string;
  registrationNumber: string;
  glRegistrationNumber?: string | null;
  role: AuthUserRoleDtoInterface;
  division?: AuthUserOrganizationItemInterface | null;
  department?: AuthUserOrganizationItemInterface | null;
  section?: AuthUserOrganizationItemInterface | null;
  line?: AuthUserOrganizationItemInterface | null;
  group?: AuthUserOrganizationItemInterface | null;
  shift?: AuthUserOrganizationItemInterface | null;
  organizationAlias?: AuthUserOrganizationAliasInterface | null;
  organizationAliases: AuthUserOrganizationAliasInterface[];
}

export interface AuthLoginDtoInterface {
  accessToken: string;
  token?: {
    jwt: string;
  };
  user: AuthUserProfileDtoInterface;
  manPower?: any;
  roles: string[];
  permissions: string[];
}
