import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, plainToInstance, Transform, Type } from 'class-transformer';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export class CheckSheetObservationRefDto {
  @Expose()
  @ApiProperty()
  id: string;

  @Expose()
  @ApiProperty()
  name: string;
}

export class CheckSheetObservationItemResponseDto {
  @Expose()
  @ApiProperty()
  id: string;

  @Expose()
  @ApiProperty()
  kataKerja: string;

  @Expose()
  @ApiProperty()
  elementKerja: string;

  @Expose()
  @ApiProperty()
  noEIS: string;

  @Expose()
  @ApiProperty()
  rank: string;

  @Expose()
  @ApiProperty()
  variant: string;

  @Expose()
  @ApiPropertyOptional()
  sequence?: number;

  @Expose()
  @ApiPropertyOptional()
  @Transform(
    ({ obj }) => {
      const lineId = obj?.lineId ?? obj?.line?.id;
      const modelId = obj?.modelId ?? obj?.model?.id;
      const noEis = obj?.noEIS ?? obj?.noEis;

      if (!lineId || !modelId || !noEis) {
        return null;
      }

      const path = `uploads/eis/${lineId}/${modelId}/${noEis}.pdf`;
      const publicFilePath = join(process.cwd(), 'public', path);

      return existsSync(publicFilePath) ? path : null;
    },
    { toClassOnly: true },
  )
  eisFilePath?: string | null;
}

export class CheckSheetObservationResponseSimpleDto {
  @Expose()
  @ApiProperty()
  id: string;

  @Expose()
  @ApiPropertyOptional()
  name?: string;
}

export class CheckSheetObservationResponseDto extends CheckSheetObservationResponseSimpleDto {
  @Expose()
  @ApiPropertyOptional({ type: () => CheckSheetObservationRefDto })
  @Type(() => CheckSheetObservationRefDto)
  division?: CheckSheetObservationRefDto;

  @Expose()
  @ApiPropertyOptional({ type: () => CheckSheetObservationRefDto })
  @Type(() => CheckSheetObservationRefDto)
  department?: CheckSheetObservationRefDto;

  @Expose()
  @ApiPropertyOptional({ type: () => CheckSheetObservationRefDto })
  @Type(() => CheckSheetObservationRefDto)
  section?: CheckSheetObservationRefDto;

  @Expose()
  @ApiPropertyOptional({ type: () => CheckSheetObservationRefDto })
  @Type(() => CheckSheetObservationRefDto)
  line?: CheckSheetObservationRefDto;

  @Expose()
  @ApiPropertyOptional({ type: () => CheckSheetObservationRefDto })
  @Type(() => CheckSheetObservationRefDto)
  job?: CheckSheetObservationRefDto;

  @Expose()
  @ApiPropertyOptional({ type: () => CheckSheetObservationRefDto })
  @Type(() => CheckSheetObservationRefDto)
  model?: CheckSheetObservationRefDto;

  @Expose()
  @ApiPropertyOptional()
  taktTime?: number;

  @Expose()
  @ApiPropertyOptional()
  tskFilePath?: string;

  @Expose()
  @ApiPropertyOptional()
  tskkFilePath?: string;

  @Expose()
  @ApiProperty({ type: () => [CheckSheetObservationItemResponseDto] })
  @Type(() => CheckSheetObservationItemResponseDto)
  @Transform(
    ({ obj }) => {
      const lineId = obj?.line?.id ?? obj?.lineId;
      const modelId = obj?.model?.id ?? obj?.modelId;
      const items = Array.isArray(obj?.items) ? obj.items : [];

      return plainToInstance(
        CheckSheetObservationItemResponseDto,
        items.map((item: any) => ({
          ...item,
          lineId: item?.lineId ?? item?.line?.id ?? lineId,
          modelId: item?.modelId ?? item?.model?.id ?? modelId,
        })),
        { excludeExtraneousValues: true },
      );
    },
    { toClassOnly: true },
  )
  items: CheckSheetObservationItemResponseDto[];
}
