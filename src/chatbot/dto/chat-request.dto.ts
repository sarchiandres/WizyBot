import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ChatRequestDto {
  @ApiProperty({
    description: 'Natural-language query from the user',
    example: 'I am looking for a phone',
  })
  @IsString()
  @IsNotEmpty()
  query: string;
}
