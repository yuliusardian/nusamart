export const EXTERNAL_DATA_SOURCE = 'EXTERNAL_DATA_SOURCE';

export interface ExternalDbConfigServiceInterface {
  getType(): string;
  getHost(): string;
  getPort(): number;
  getUserName(): string;
  getPassword(): string;
  getName(): string;
  getSchema(): string;
  isSyncEnabled(): boolean;
  getCronExpression(): string;
  getOverlapMinutes(): number;
}
