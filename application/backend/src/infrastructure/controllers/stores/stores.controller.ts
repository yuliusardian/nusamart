import { Controller, Get, Header, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ModulePermissionsEnum } from '../../../domain/enums/module-permissions.enum.js';
import { ListStoresUseCases } from '../../../use-cases/store/list-stores.use-cases.js';
import { UseObjectInterceptor } from '../../decorators/http/response/response.decorator.js';
import { RequireModulePermissions } from '../../decorators/rbac/module-permissions.decorator.js';
import { UseCasesProxy } from '../../use-cases-proxy/use-cases-proxy.js';

@Controller('stores')
@ApiTags('Stores')
export class StoresController {
  constructor(
    @Inject(ListStoresUseCases.name)
    private readonly listStoresUseCases: UseCasesProxy<ListStoresUseCases>,
  ) {}

  @Get()
  @RequireModulePermissions(ModulePermissionsEnum.STORES_LIST)
  @UseObjectInterceptor()
  @Header('Cache-Control', 'private, max-age=300, must-revalidate')
  async list() {
    return this.listStoresUseCases.getInstance().execute();
  }
}
