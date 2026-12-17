/**
 * @description Bcrypt configuration
 */
export interface BcryptConfigServiceInterface {
  getRounds(): number;
  getSalt(): string;
  getSaltOrRounds(): string | number;
}
