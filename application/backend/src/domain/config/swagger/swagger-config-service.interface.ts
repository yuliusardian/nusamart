/**
 * @description Swagger configuration
 */
export interface SwaggerConfigServiceInterface {
  getDescription(): string;
  getPath(): string;
  getTermsOfService(): string;
  getTitle(): string;
  getVersion(): string;
}
