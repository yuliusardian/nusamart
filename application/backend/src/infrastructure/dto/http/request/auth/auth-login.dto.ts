import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { AuthLoginDtoInterface } from '../../../../../domain/dto/http/request/auth/auth-login.dto.interface.js';

export class AuthLoginDto implements AuthLoginDtoInterface {
  @ApiPropertyOptional({
    example: 'admin',
    description: 'Username / Identifier',
  })
  @IsString()
  @IsOptional()
  readonly username?: string;

  @ApiPropertyOptional({
    example: 'P@ssw0rdAPP!',
    description: 'Optional password',
  })
  @IsString()
  @IsOptional()
  readonly password?: string;

  getIdentifier(): string {
    return this.username || '';
  }

  getPassword(): string {
    return this.password || '';
  }
}
