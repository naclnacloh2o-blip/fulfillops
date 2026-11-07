import { IsString, IsOptional, MaxLength, Matches, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateWarehouseDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Matches(/^[a-z0-9_-]+$/, { message: 'Mã kho chỉ được chứa chữ cái viết thường, số, dấu gạch ngang và gạch dưới' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  warehouse_code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  address?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}