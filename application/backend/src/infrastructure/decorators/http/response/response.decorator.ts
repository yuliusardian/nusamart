import { applyDecorators, UseInterceptors } from '@nestjs/common';
import { ResponsePaginationInterceptor } from '../../../interceptors/http/response/response-pagination.interceptor.js';
import { ResponseObjectInterceptor } from '../../../interceptors/http/response/response-object.interceptor.js';

export const UseObjectInterceptor = () =>
  applyDecorators(UseInterceptors(ResponseObjectInterceptor));

export const UsePaginationInterceptor = () =>
  applyDecorators(UseInterceptors(ResponsePaginationInterceptor));
