import { IsInt, Min, IsString, IsNotEmpty } from 'class-validator';

export class UpdateInventoryDto {
  @IsString()
  @IsNotEmpty()
  product_code!: string;

  @IsString()
  @IsNotEmpty()
  warehouse_code!: string;

  @IsInt()
  @Min(0, { message: 'Số lượng tồn kho không được là số âm' })
  quantity!: number;
}