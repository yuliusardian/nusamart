export interface BcryptServiceInterface {
  compare(string: string, hashedString: string): Promise<boolean>;
  hash(string: string): Promise<string>;
}
