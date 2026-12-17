import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { ClsService } from 'nestjs-cls';
import {
  DataSource,
  EntitySubscriberInterface,
  EventSubscriber,
  InsertEvent,
  SoftRemoveEvent,
  UpdateEvent,
} from 'typeorm';

@Injectable()
@EventSubscriber()
export class AuditSubscriber implements EntitySubscriberInterface {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly cls: ClsService,
  ) {
    // Register this NestJS-managed instance with TypeORM's DataSource
    // This is necessary because TypeORM does not instantiate subscribers via NestJS DI
    this.dataSource.subscribers.push(this);
  }

  /**
   * Called before entity insertion.
   */
  beforeInsert(event: InsertEvent<any>) {
    try {
      if (this.cls.isActive()) {
        const user = this.cls.get('user');
        if (user?.id && event.entity) {
          if (!event.entity.createdBy) {
            event.entity.createdBy = user.id;
          }
          if (!event.entity.updatedBy) {
            event.entity.updatedBy = user.id;
          }
        }
      }
    } catch {
      // No-op: outside request context (e.g. DB seeding)
    }
  }

  /**
   * Called before entity update.
   */
  beforeUpdate(event: UpdateEvent<any>) {
    try {
      if (this.cls.isActive()) {
        const user = this.cls.get('user');
        if (user?.id && event.entity) {
          event.entity.updatedBy = user.id;
        }
      }
    } catch {
      // No-op: outside request context
    }
  }

  /**
   * Called before entity soft-remove.
   */
  beforeSoftRemove(event: SoftRemoveEvent<any>) {
    try {
      if (this.cls.isActive()) {
        const user = this.cls.get('user');
        if (user?.id && event.entity) {
          event.entity.deletedBy = user.id;
          event.entity.updatedBy = user.id;
        }
      }
    } catch {
      // No-op: outside request context
    }
  }
}
