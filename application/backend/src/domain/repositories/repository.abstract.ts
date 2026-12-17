import type { RepositoryInterface } from './repository.interface.js';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import type { ModelInterface } from '../model/model.interface.js';
import { ModelAbstract } from '../model/model.abstract.js';
import type { PaginationModelInterface } from '../model/pagination.model.interface.js';
import type { PaginationDtoInterface } from '../dto/http/request/pagination.dto.interface.js';

@Injectable()
export abstract class RepositoryAbstract implements RepositoryInterface {
  protected constructor(
    @InjectRepository(ModelAbstract)
    protected repository: Repository<ModelAbstract>,
  ) {}

  protected parseRelations(
    relations?: string[] | Record<string, any>,
  ): Record<string, any> {
    if (Array.isArray(relations) && relations.length > 0) {
      const parsed: Record<string, any> = {};
      for (const rel of relations) {
        if (!rel) continue;
        const parts = rel.split('.');
        let current = parsed;
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i];
          if (i === parts.length - 1) {
            current[part] = true;
          } else {
            current[part] = current[part] || {};
            current = current[part];
          }
        }
      }
      return parsed;
    }

    if (
      typeof relations === 'object' &&
      relations !== null &&
      !Array.isArray(relations) &&
      Object.keys(relations).length > 0
    ) {
      return relations;
    }

    return {};
  }

  async create(model: ModelInterface): Promise<any> {
    const insertResult = await this.repository.insert(model);
    if (insertResult.identifiers.length > 0) {
      return insertResult.identifiers[0].id || true;
    }
    return false;
  }

  async delete(id: string): Promise<boolean> {
    const deleteResult = await this.repository.delete({
      id: id,
    });

    return deleteResult.affected === 1;
  }

  async findById(
    id: string,
    relations: string[] = [],
  ): Promise<ModelInterface | null> {
    const parsedRelations = this.parseRelations(relations);
    return await this.repository.findOne({
      where: { id: id as any },
      ...(Object.keys(parsedRelations).length > 0
        ? { relations: parsedRelations as any }
        : {}),
    });
  }

  async pagination(
    dto: PaginationDtoInterface,
    relations: string[] = [],
  ): Promise<any> {
    const take = dto.getTake() || 10;
    const page = dto.getPage() || 1;
    const skip = (page - 1) * take;

    let where: any = {};
    const searchTerm = dto?.getSearchTerm();
    const searchFields = dto?.getSearchFields() || [];

    if (searchTerm && searchFields.length > 0) {
      where = searchFields.map((field) => ({
        [field]: ILike(`%{${searchTerm}%}`),
      }));
    }

    const parsedRelations = this.parseRelations(relations);
    const [data, totalItems] = await this.repository.findAndCount({
      where,
      ...(Object.keys(parsedRelations).length > 0
        ? { relations: parsedRelations as any }
        : {}),
      order: { [dto.getOrderField()]: dto.getOrderDirection() } as any,
      take,
      skip,
    });

    const totalPages = Math.ceil(totalItems / take);

    const pagination: any = {
      page,
      take,
      totalPages,
      totalItems,
    };

    const meta: any = {
      pagination,
      timestamp: new Date().toISOString(),
    };

    return {
      data,
      meta,
    } as PaginationModelInterface;
  }

  async update(id: string, data: ModelInterface): Promise<boolean> {
    const updateResult = await this.repository.update(
      {
        id: id,
      },
      data,
    );
    return updateResult.affected === 1;
  }
}
