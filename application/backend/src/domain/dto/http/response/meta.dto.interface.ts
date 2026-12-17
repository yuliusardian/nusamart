export interface PaginationDto {
  page: number;
  take: number;
  totalPages: number;
  totalItems: number;
}

export interface MetaDto {
  pagination?: PaginationDto;
  timestamp: string;
}
