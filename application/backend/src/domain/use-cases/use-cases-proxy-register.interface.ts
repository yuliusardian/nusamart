import { Provider } from '@nestjs/common';

export interface UseCasesProxyRegisterInterface {
  registerExports(): string[];
  registerProviders(): Provider[];
}
