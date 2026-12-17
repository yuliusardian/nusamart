import { RepositoryAbstract } from '../../../domain/repositories/repository.abstract.js';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { UserEntity } from '../../entity/user/user.entity.js';
import { UserRepositoryInterface } from '../../../domain/repositories/user/user.repository.interface.js';
import { UserModelInterface } from '../../../domain/model/user/user.interface.js';

export class UserRepository
  extends RepositoryAbstract
  implements UserRepositoryInterface
{
  constructor(
    @InjectRepository(UserEntity)
    protected readonly repository: Repository<UserEntity>,
  ) {
    super(repository);
  }

  findByUsernameOrEmail(
    identifier: string,
  ): Promise<UserModelInterface | null> {
    return this.repository.findOne({
      where: [{ email: identifier }, { username: identifier }],
    });
  }

  async isActive(id: string): Promise<boolean> {
    const isUserActive = await this.repository.findOne({
      where: { id: id as any },
      select: {
        isActive: true,
      },
    });

    if (!isUserActive) {
      return false;
    }

    return isUserActive?.isActive;
  }

  async findWithRolesAndPermissions(id: string): Promise<UserEntity | null> {
    return this.repository.findOne({
      where: { id: id as any },
    });
  }
}
