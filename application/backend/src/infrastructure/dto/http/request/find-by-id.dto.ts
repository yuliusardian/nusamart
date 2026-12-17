import { IsUUID } from 'class-validator';
import { FindByIdDtoInterface } from '../../../../domain/dto/http/request/find-by-id.dto.interface.js';
import { ApiProperty } from '@nestjs/swagger';

export class FindByIdDto implements FindByIdDtoInterface {
  @ApiProperty({
    required: true,
  })
  @IsUUID()
  id: string;

  getId(): string {
    return this.id;
  }

  getRelations(): string[] {
    return [];
  }
}
