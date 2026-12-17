import { Post, Put, Delete, Patch, Get } from '@nestjs/common';

const isRestrictiveEnv = () => process.env.APP_RESTRICT_HTTP_METHODS === 'true';

export function DynamicPost(
  restPath: string,
  fallbackPath: string = '/create',
) {
  return isRestrictiveEnv() ? Post([restPath, fallbackPath]) : Post(restPath);
}

export function DynamicGet(restPath: string, fallbackPath: string = '/read') {
  return isRestrictiveEnv() ? Get(fallbackPath) : Get(restPath);
}

export function DynamicPut(
  restPath: string,
  fallbackPath: string = '/detail/:id/update',
) {
  return isRestrictiveEnv() ? Post(fallbackPath) : Put(restPath);
}

export function DynamicDelete(
  restPath: string,
  fallbackPath: string = '/detail/:id/delete',
) {
  return isRestrictiveEnv() ? Post(fallbackPath) : Delete(restPath);
}

export function DynamicPatch(
  restPath: string,
  fallbackPath: string = '/detail/:id/patch',
) {
  return isRestrictiveEnv() ? Post(fallbackPath) : Patch(restPath);
}
