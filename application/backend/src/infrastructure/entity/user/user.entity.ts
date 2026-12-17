import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { TableEnum } from '../../../domain/enums/tables.enum.js';
import { UserRoleEnum } from '../../../domain/enums/module-permissions.enum.js';
import { UserModel } from '../../../domain/model/user/user.model.js';
import { StoreEntity } from '../store/store.entity.js';

@Entity(TableEnum.MASTER_USER)
export class UserEntity extends UserModel {
  @Column({ name: 'NAME', type: 'varchar', length: 120 })
  declare name: string;

  @Column({ name: 'USERNAME', type: 'varchar', length: 64, unique: true })
  declare username: string;

  @Column({ name: 'PASSWORD', type: 'varchar', length: 255 })
  declare password: string;

  @Column({ name: 'EMAIL', type: 'varchar', length: 160, unique: true })
  declare email: string;

  @Column({ name: 'PHONE', type: 'varchar', length: 32, nullable: true })
  declare phone: string | null;

  @Column({
    name: 'ROLE',
    type: 'varchar',
    length: 32,
    default: UserRoleEnum.STORE_MANAGER,
  })
  declare role: UserRoleEnum;

  @Column({ name: 'STORE_ID', type: 'varchar', length: 16, nullable: true })
  declare storeId: string | null;

  @ManyToOne(() => StoreEntity, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'STORE_ID', referencedColumnName: 'storeId' })
  store?: StoreEntity | null;

  @Column({ name: 'IS_ACTIVE', type: 'boolean', default: true })
  declare isActive: boolean;
}
