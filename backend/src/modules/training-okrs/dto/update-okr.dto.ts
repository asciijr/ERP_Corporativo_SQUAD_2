import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpdateOkrDto {
  @ApiPropertyOptional({ example: 'Faturamento Anual de Projetos' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'O título da meta deve ser um texto.' })
  @IsNotEmpty({ message: 'O título da meta não pode ser vazio.' })
  title?: string;

  @ApiPropertyOptional({ example: 'PROJETOS' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'A diretoria responsável deve ser um texto.' })
  @IsNotEmpty({ message: 'A diretoria responsável não pode ser vazia.' })
  directorate?: string;

  @ApiPropertyOptional({ example: 50000, minimum: 0 })
  @IsOptional()
  @IsNumber({}, { message: 'O valor atual deve ser um número válido.' })
  @Min(0, { message: 'O valor atual não pode ser negativo.' })
  currentValue?: number;

  @ApiPropertyOptional({ example: 60000, minimum: 0 })
  @IsOptional()
  @IsNumber({}, { message: 'A meta alvo deve ser um número válido.' })
  @Min(0, { message: 'A meta alvo não pode ser negativa.' })
  targetValue?: number;

  @ApiPropertyOptional({ example: '%' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'A unidade de medida deve ser um texto.' })
  @IsNotEmpty({ message: 'A unidade de medida não pode ser vazia.' })
  unit?: string;

  @ApiPropertyOptional({ example: '2026.2' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'O semestre deve ser um texto.' })
  @IsNotEmpty({ message: 'O semestre não pode ser vazio.' })
  semester?: string;
}
