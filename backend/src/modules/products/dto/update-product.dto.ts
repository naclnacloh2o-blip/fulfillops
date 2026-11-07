import { IsString, IsOptional, MaxLength, Matches, IsIn, ValidateIf, IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @Matches(/^[a-z0-9_-]+$/, { message: 'Mã sản phẩm chỉ được chứa chữ cái viết thường, số, dấu gạch ngang và gạch dưới' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  product_code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  name?: string;

  @IsOptional()
  @IsString()
  @IsIn(['cai', 'hop', 'thung', 'chai', 'tui', 'goi'])
  unit?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d+$/, { message: 'Giá phải là chuỗi số nguyên không âm' })
  current_unit_price_vnd?: string;

  @IsOptional()
  @ValidateIf((o) => o.unit_weight_kg !== null && o.unit_weight_kg !== undefined)
  @IsString()
  @Matches(/^\d+(\.\d{1,3})?$/, { message: 'Khối lượng tối đa 3 chữ số thập phân' })
  unit_weight_kg?: string | null;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}