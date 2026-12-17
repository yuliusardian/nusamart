import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { BcryptServiceInterface } from '../../domain/encryption/bcrypt-service.interface.js';
import { BcryptConfigService } from '../config/bcrypt/bcrypt-config.service.js';

@Injectable()
export class BcryptService implements BcryptServiceInterface {
  constructor(private readonly bcryptConfigService: BcryptConfigService) {}

  async compare(string: string, hashedString: string): Promise<boolean> {
    return await bcrypt.compare(string, hashedString);
  }

  async hash(string: string): Promise<string> {
    return await bcrypt.hash(
      string,
      this.bcryptConfigService.getSaltOrRounds(),
    );
  }
}
