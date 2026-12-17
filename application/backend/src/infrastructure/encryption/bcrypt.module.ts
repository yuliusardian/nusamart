import { Module } from '@nestjs/common';
import { EnvironmentConfigModule } from '../config/environment-config.module.js';
import { BcryptService } from './bcrypt.service.js';

@Module({
  providers: [BcryptService],
  imports: [EnvironmentConfigModule],
  exports: [BcryptService],
})
export class BcryptModule {}
