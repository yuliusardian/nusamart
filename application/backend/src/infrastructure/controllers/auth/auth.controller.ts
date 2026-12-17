import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import { ApiOkResponse, ApiExtraModels, ApiTags } from '@nestjs/swagger';
import { AuthLoginDto } from '../../dto/http/request/auth/auth-login.dto.js';
import { BasePresenter } from '../../presenters/base.presenter.js';
import { AuthLoginUseCases } from '../../../use-cases/auth/auth-login.use-cases.js';
import { UseCasesProxy } from '../../use-cases-proxy/use-cases-proxy.js';
import { Public } from '../../decorators/rbac/public.decorator.js';
import { UseObjectInterceptor } from '../../decorators/http/response/response.decorator.js';

@Controller('auth')
@UseInterceptors(ClassSerializerInterceptor)
@ApiTags('Auth')
@ApiExtraModels(BasePresenter)
export class AuthController {
  constructor(
    @Inject(AuthLoginUseCases.name)
    protected readonly loginUseCases: UseCasesProxy<AuthLoginUseCases>,
  ) {}

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @UseObjectInterceptor()
  @ApiOkResponse({
    description: 'Successfully logged-in',
    type: BasePresenter,
  })
  async login(@Body() authLoginDto: AuthLoginDto) {
    return await this.loginUseCases.getInstance().execute(authLoginDto);
  }

  @Get('me')
  @UseObjectInterceptor()
  me(@Req() req: { user: Record<string, unknown> }) {
    const u = req.user;
    return {
      id: u['sub'],
      username: u['username'],
      fullName: u['fullName'],
      role: u['role'],
      storeId: u['storeId'] ?? null,
      storeName: u['storeName'] ?? null,
      timezone: u['timezone'] ?? null,
    };
  }
}
