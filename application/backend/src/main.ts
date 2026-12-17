import { join } from 'path';
import { NestFactory } from '@nestjs/core';
import { ConsoleLogger, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compression from 'compression';
import helmet from 'helmet';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import {
  initializeTransactionalContext,
  StorageDriver,
} from 'typeorm-transactional';
import { HttpExceptionFilter } from './infrastructure/filters/http-exception/http-exception.filter.js';
import { TypeOrmExceptionFilter } from './infrastructure/filters/type-orm-exception/type-orm-exception.filter.js';
import { JwtExceptionFilter } from './infrastructure/filters/jwt-exception/jwt-exception.filter.js';
import { AppConfigService } from './infrastructure/config/app/app-config.service.js';
import { ConfigService } from '@nestjs/config';
import { AppConfigEnvironmentEnum } from './domain/enums/app-config-environment.enum.js';

async function bootstrap() {
  initializeTransactionalContext({
    storageDriver: StorageDriver.ASYNC_LOCAL_STORAGE,
  });

  const appConfig = new AppConfigService(new ConfigService());
  const appName = appConfig.getApplicationName();
  const environment = appConfig.getEnvironment();
  const port = appConfig.getPort();

  const logger = new ConsoleLogger({
    prefix: appName,
  });

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    cors: true,
    logger,
  });

  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(compression());
  app.useStaticAssets(join(process.cwd(), 'public'));

  app.useGlobalFilters(
    new HttpExceptionFilter(),
    new TypeOrmExceptionFilter(),
    new JwtExceptionFilter(),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      disableErrorMessages: false,
      whitelist: true,
      transform: true,
    }),
  );

  if (environment !== AppConfigEnvironmentEnum.PRODUCTION) {
    const config = new DocumentBuilder()
      .setTitle('NusaMart Store Portal API')
      .setDescription('Verified daily net revenue portal for Store Managers and Finance')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config, {});
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(port, () => {
    logger.log(`Application is running on : ${port}`);
  });
}
await bootstrap();
