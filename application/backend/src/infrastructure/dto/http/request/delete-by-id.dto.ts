import { ApiProperty } from '@nestjs/swagger';
import { DeleteByIdDtoInterface } from '../../../../domain/dto/http/request/delete-by-id.dto.interface.js';
import { IsUUID } from 'class-validator';

export class DeleteByIdDto implements DeleteByIdDtoInterface {
  @ApiProperty({
    required: true,
  })
  @IsUUID()
  id: string;

  getId(): string {
    return this.id;
  }
}
