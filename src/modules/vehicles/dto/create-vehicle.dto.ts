import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const CURRENT_YEAR = new Date().getFullYear();

export class CreateVehicleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  @Matches(/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$|^[A-Z]{3}[0-9]{4}$/, {
    message:
      'license_plate deve seguir o formato Mercosul (ABC1D23) ou antigo (ABC1234)',
  })
  license_plate: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  chassis: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  renavam: string;

  @IsInt()
  @Min(1886)
  @Max(CURRENT_YEAR + 1)
  year: number;

  @IsUUID()
  model_id: string;
}
