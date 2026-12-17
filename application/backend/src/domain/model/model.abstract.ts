import type { ModelInterface } from './model.interface.js';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  BeforeInsert,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { v4, v5 } from 'uuid';

export abstract class ModelAbstract implements ModelInterface {
  declare referenceId?: string;

  @PrimaryGeneratedColumn('uuid', {
    name: 'ID',
  })
  @Index()
  id: string;

  @CreateDateColumn({
    name: 'CREATED_AT',
  })
  @Exclude()
  createdAt: Date;

  @Column({ name: 'CREATED_BY', nullable: true })
  @Exclude()
  createdBy: string;

  @UpdateDateColumn({
    name: 'UPDATED_AT',
  })
  @Exclude()
  updatedAt: Date;

  @Column({ name: 'UPDATED_BY', nullable: true })
  @Exclude()
  updatedBy: string;

  @DeleteDateColumn({
    nullable: true,
    name: 'DELETED_AT',
  })
  @Exclude()
  deletedAt: Date;

  @Column({ name: 'DELETED_BY', nullable: true })
  @Exclude()
  deletedBy: string;

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getCreatedBy(): string {
    return this.createdBy;
  }

  getDeletedAt(): Date {
    return this.deletedAt;
  }

  getDeletedBy(): string {
    return this.deletedBy;
  }

  getId(): string {
    return this.id;
  }

  getUpdatedAt(): Date {
    return this.updatedAt;
  }

  getUpdatedBy(): string {
    return this.updatedBy;
  }

  @BeforeInsert()
  generateCustomUuid(): string {
    if (this.id) {
      return this.id;
    }

    this.id = this.referenceId ? v5(this.referenceId, v5.DNS) : v4();

    return this.id;
  }
}
