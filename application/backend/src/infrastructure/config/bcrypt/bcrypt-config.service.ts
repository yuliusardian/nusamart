import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BcryptConfigServiceInterface } from '../../../domain/config/bcrypt/bcrypt-config-service.interface.js';

@Injectable()
export class BcryptConfigService implements BcryptConfigServiceInterface {
  constructor(private configService: ConfigService) {}

  getSaltOrRounds(): string | number {
    return this.configService.get<string | number>('BCRYPT_SALT_OR_ROUNDS', 10);
  }

  getRounds(): number {
    return this.configService.get<number>('BCRYPT_ROUNDS', 10);
  }

  getSalt(): string {
    return this.configService.get<string>('BCRYPT_SALT', 'abc');
  }
}
