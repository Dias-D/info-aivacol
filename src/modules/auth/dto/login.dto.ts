import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'Nickname ou e-mail do usuário',
    example: 'aivacol',
  })
  @IsString()
  @IsNotEmpty()
  login: string;

  @ApiProperty({ description: 'Senha do usuário', example: 'Aivacol@2024' })
  @IsString()
  @IsNotEmpty()
  password: string;
}
