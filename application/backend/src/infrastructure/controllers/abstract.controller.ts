import { Body, Get, Param, Post, Query, Req, Type } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { UseCasesProxy } from '../use-cases-proxy/use-cases-proxy.js';
import { BaseFindByIdQueryHandler } from '../../use-cases/base/query/handler/base-find-by-id-query.handler.js';
import { BaseFindByIdQuery } from '../../use-cases/base/query/impl/base-find-by-id.query.js';
import { BaseFindAllQueryHandler } from '../../use-cases/base/query/handler/base-find-all-query.handler.js';
import { BaseFindAllQuery } from '../../use-cases/base/query/impl/base-find-all.query.js';
import { BaseDeleteByIdCommandHandler } from '../../use-cases/base/command/handler/base-delete-by-id-command.handler.js';
import { BaseDeleteByIdCommand } from '../../use-cases/base/command/impl/base-delete-by-id.command.js';
import { BaseUpdateByIdCommandHandler } from '../../use-cases/base/command/handler/base-update-by-id-command.handler.js';
import { BaseUpdateByIdCommand } from '../../use-cases/base/command/impl/base-update-by-id.command.js';
import { BaseCreateCommandHandler } from '../../use-cases/base/command/handler/base-create-command.handler.js';
import { BaseCreateCommand } from '../../use-cases/base/command/impl/base-create.command.js';
import {
  UseObjectInterceptor,
  UsePaginationInterceptor,
} from '../decorators/http/response/response.decorator.js';
import { CreateDto } from '../dto/http/request/create.dto.js';
import { UpdateDto } from '../dto/http/request/update.dto.js';
import { FindByIdDto } from '../dto/http/request/find-by-id.dto.js';
import { DeleteByIdDto } from '../dto/http/request/delete-by-id.dto.js';
import {
  CreatePaginationDto,
  PaginationDto,
} from '../dto/http/request/pagination.dto.js';
import { RequireModulePermissions } from '../decorators/rbac/module-permissions.decorator.js';
import { ModulePermissionsEnum } from '../../domain/enums/module-permissions.enum.js';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiExtraModels,
  getSchemaPath,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import {
  DynamicPut,
  DynamicDelete,
  DynamicPost,
  DynamicGet,
} from '../decorators/http/methods.decorator.js';
import type { ResponseDtoInterface } from '../../domain/dto/http/response/response.dto.interface.js';

// ─── Permissions Config ───────────────────────────────────────────────────────

export interface ControllerPermissions {
  create?: ModulePermissionsEnum;
  read?: ModulePermissionsEnum;
  list?: ModulePermissionsEnum;
  update?: ModulePermissionsEnum;
  delete?: ModulePermissionsEnum;
}

// ─── Abstract Controller (logic only, no route decorators) ───────────────────

export abstract class AbstractController {
  createUseCases: UseCasesProxy<BaseCreateCommandHandler<BaseCreateCommand>>;

  allUseCases: UseCasesProxy<BaseFindAllQueryHandler<BaseFindAllQuery>>;

  findByIdUseCases: UseCasesProxy<BaseFindByIdQueryHandler<BaseFindByIdQuery>>;

  updateByIdUseCases: UseCasesProxy<
    BaseUpdateByIdCommandHandler<BaseUpdateByIdCommand>
  >;

  deleteByIdUseCases: UseCasesProxy<
    BaseDeleteByIdCommandHandler<BaseDeleteByIdCommand>
  >;

  async create(body: CreateDto, request: any): Promise<any> {
    const result = await this.createUseCases?.getInstance()?.execute(body);
    return { data: { created: result } };
  }

  async findById(params: FindByIdDto, relations?: string[]): Promise<any> {
    const query = new BaseFindByIdQuery(params, relations);
    return this.findByIdUseCases?.getInstance()?.execute(query as any);
  }

  async all(paginationDto: PaginationDto, relations?: string[]): Promise<any> {
    const query = new BaseFindAllQuery(paginationDto, relations);
    return this.allUseCases?.getInstance()?.execute(query as any);
  }

  async update(params: FindByIdDto, body: UpdateDto): Promise<any> {
    body.setId(params.getId());
    const result = await this.updateByIdUseCases?.getInstance()?.execute(body);
    return { data: { updated: result } };
  }

  async delete(params: DeleteByIdDto): Promise<any> {
    const result = await this.deleteByIdUseCases
      ?.getInstance()
      ?.execute(params);
    return { data: { deleted: result } };
  }
}

// ─── Factory ──────────────────────────────────────────────────────────────────

/**
 * Returns a mixin class that extends AbstractController with:
 *  - Route decorators (@Get, @Post, @Put, @Delete)
 *  - @RequireModulePermissions per method
 *  - Correct DTO types for @Body() validation (via Reflect.defineMetadata)
 *
 * Usage:
 *   export class UserController extends AbstractControllerWithPermissions({
 *     permissions: { create: ModulePermissionsEnum.USERS_CREATE, ... },
 *     createDto: UserCreateDto,
 *     updateDto: UserUpdateDto,
 *     responseDto: UserResponseDto,
 *   }) { ... }
 */
export function AbstractControllerWithPermissions<
  TPagination extends PaginationDto = PaginationDto,
  TCreate extends CreateDto = CreateDto,
  TUpdate extends UpdateDto = UpdateDto,
  TResponse = any,
>(config: {
  permissions: ControllerPermissions;
  createDto?: Type<TCreate>;
  updateDto?: Type<TUpdate>;
  responseDto?: Type<TResponse>;
  paginationDto?: Type<TPagination>;
  searchableFields?: string[] | readonly string[];
  sortableFields?: string[] | readonly string[];
  relations?: string[];
  autoInjectDepartmentId?: boolean;
}) {
  const {
    permissions,
    createDto,
    updateDto,
    responseDto,
    paginationDto,
    searchableFields,
    sortableFields,
    autoInjectDepartmentId = true,
  } = config;

  abstract class MixinController extends AbstractController {
    @DynamicPost('/')
    @RequireModulePermissions(permissions.create)
    @UseObjectInterceptor()
    async create(@Body() body: TCreate, @Req() request: any): Promise<any> {
      const bodyWithDepartment = body as TCreate & {
        departmentId?: string;
      };

      if (
        autoInjectDepartmentId &&
        request?.user?.departmentId &&
        !bodyWithDepartment.departmentId
      ) {
        bodyWithDepartment.departmentId = request.user.departmentId;
      }

      const result = await super.create(bodyWithDepartment, request);
      if (
        responseDto &&
        result.data.created &&
        typeof result.data.created === 'object'
      ) {
        result.data.created = plainToInstance(
          responseDto,
          result.data.created,
          { excludeExtraneousValues: true },
        ) as any;
      }
      return result;
    }

    @Get(['', 'paginated'])
    @RequireModulePermissions(permissions.list)
    @UsePaginationInterceptor()
    async all(
      @Query() pagination: TPagination,
      @Req() request: any,
    ): Promise<any> {
      const paginationWithDepartment = pagination as TPagination & {
        departmentId?: string;
      };

      if (
        autoInjectDepartmentId &&
        request?.user?.departmentId &&
        !paginationWithDepartment.departmentId
      ) {
        paginationWithDepartment.departmentId = request.user.departmentId;
      }

      if (searchableFields && searchableFields.length > 0) {
        pagination.setSearchFields(searchableFields);
      }
      if (sortableFields && sortableFields.length > 0) {
        pagination.setSortableFields(sortableFields);
      }
      const result = await super.all(pagination, config.relations || []);
      if (responseDto && result.data && Array.isArray(result.data)) {
        result.data = plainToInstance(responseDto, result.data, {
          excludeExtraneousValues: true,
        }) as any;
      }
      return result;
    }

    @Get([':id', 'detail/:id'])
    @RequireModulePermissions(permissions.read)
    @UseObjectInterceptor()
    async findById(@Param() params: FindByIdDto): Promise<any> {
      const result = await super.findById(params, config.relations || []);
      if (responseDto && result && typeof result === 'object') {
        return plainToInstance(responseDto, result, {
          excludeExtraneousValues: true,
        }) as any;
      }
      return result;
    }

    @DynamicPut(':id')
    @RequireModulePermissions(permissions.update)
    @UseObjectInterceptor()
    async update(
      @Param() params: FindByIdDto,
      @Body() body: TUpdate,
    ): Promise<any> {
      const result = await super.update(params, body);
      if (
        responseDto &&
        result.data.updated &&
        typeof result.data.updated === 'object'
      ) {
        result.data.updated = plainToInstance(
          responseDto,
          result.data.updated,
          { excludeExtraneousValues: true },
        ) as any;
      }
      return result;
    }

    @DynamicDelete(':id')
    @RequireModulePermissions(permissions.delete)
    @UseObjectInterceptor()
    async delete(@Param() params: DeleteByIdDto): Promise<any> {
      return super.delete(params);
    }
  }

  // Override reflect-metadata so NestJS ValidationPipe uses the specific DTO
  // classes (e.g. UserCreateDto) instead of the erased generic type (Object).
  if (createDto) {
    Reflect.defineMetadata(
      'design:paramtypes',
      [createDto, Object],
      MixinController.prototype,
      'create',
    );
    ApiBody({ type: createDto })(
      MixinController.prototype,
      'create',
      Object.getOwnPropertyDescriptor(
        MixinController.prototype,
        'create',
      ) as any,
    );
  }
  if (updateDto) {
    Reflect.defineMetadata(
      'design:paramtypes',
      [FindByIdDto, updateDto],
      MixinController.prototype,
      'update',
    );
    ApiBody({ type: updateDto })(
      MixinController.prototype,
      'update',
      Object.getOwnPropertyDescriptor(
        MixinController.prototype,
        'update',
      ) as any,
    );
  }
  if (responseDto) {
    ApiExtraModels(responseDto)(MixinController);

    const getObjectSchema = () => ({
      type: 'object',
      properties: {
        status: {
          type: 'object',
          properties: {
            code: { type: 'number', example: 200 },
            message: { type: 'string', example: 'OK' },
          },
        },
        data: { $ref: getSchemaPath(responseDto) },
        meta: {
          type: 'object',
          properties: { timestamp: { type: 'string', format: 'date-time' } },
        },
      },
    });

    const getListSchema = () => ({
      type: 'object',
      properties: {
        status: {
          type: 'object',
          properties: {
            code: { type: 'number', example: 200 },
            message: { type: 'string', example: 'OK' },
          },
        },
        data: {
          type: 'array',
          items: { $ref: getSchemaPath(responseDto) },
        },
        meta: {
          type: 'object',
          properties: {
            pagination: {
              type: 'object',
              properties: {
                page: { type: 'number', example: 1 },
                take: { type: 'number', example: 10 },
                totalPages: { type: 'number', example: 1 },
                totalItems: { type: 'number', example: 2 },
              },
            },
            timestamp: { type: 'string', format: 'date-time' },
          },
        },
      },
    });

    ApiCreatedResponse({
      description: 'Record successfully created.',
      schema: getObjectSchema() as any,
    })(
      MixinController.prototype,
      'create',
      Object.getOwnPropertyDescriptor(
        MixinController.prototype,
        'create',
      ) as any,
    );

    ApiOkResponse({
      description: 'Record retrieved successfully.',
      schema: getObjectSchema() as any,
    })(
      MixinController.prototype,
      'findById',
      Object.getOwnPropertyDescriptor(
        MixinController.prototype,
        'findById',
      ) as any,
    );

    ApiOkResponse({
      description: 'Record updated successfully.',
      schema: getObjectSchema() as any,
    })(
      MixinController.prototype,
      'update',
      Object.getOwnPropertyDescriptor(
        MixinController.prototype,
        'update',
      ) as any,
    );

    ApiOkResponse({
      description: 'Records retrieved successfully.',
      schema: getListSchema() as any,
    })(
      MixinController.prototype,
      'all',
      Object.getOwnPropertyDescriptor(MixinController.prototype, 'all') as any,
    );

    ApiOkResponse({
      description: 'Record deleted successfully.',
      schema: getObjectSchema() as any,
    })(
      MixinController.prototype,
      'delete',
      Object.getOwnPropertyDescriptor(
        MixinController.prototype,
        'delete',
      ) as any,
    );
  }

  const getUnauthorizedSchema = () => ({
    type: 'object',
    properties: {
      status: {
        type: 'object',
        properties: {
          code: { type: 'number', example: 401 },
          message: {
            type: 'string',
            example: 'Authentication token not found',
          },
        },
      },
      data: { example: null },
      meta: {
        type: 'object',
        properties: { timestamp: { type: 'string', format: 'date-time' } },
      },
    },
  });

  ApiUnauthorizedResponse({
    description: 'Unauthorized access.',
    schema: getUnauthorizedSchema() as any,
  })(MixinController);

  const getForbiddenSchema = () => ({
    type: 'object',
    properties: {
      status: {
        type: 'object',
        properties: {
          code: { type: 'number', example: 403 },
          message: {
            type: 'string',
            example: 'Access denied. Missing permissions: context:action',
          },
        },
      },
      data: { example: null },
      meta: {
        type: 'object',
        properties: { timestamp: { type: 'string', format: 'date-time' } },
      },
    },
  });

  ApiForbiddenResponse({
    description: 'Forbidden. Missing required permissions.',
    schema: getForbiddenSchema() as any,
  })(MixinController);

  const DynamicPaginationDto = CreatePaginationDto(
    sortableFields || [],
    paginationDto,
  );
  Reflect.defineMetadata(
    'design:paramtypes',
    [DynamicPaginationDto],
    MixinController.prototype,
    'all',
  );

  return MixinController;
}
