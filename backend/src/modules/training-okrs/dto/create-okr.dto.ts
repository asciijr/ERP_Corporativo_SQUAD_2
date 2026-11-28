import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsString, Min } from 'class-validator';

export class CreateOkrDto {
  @ApiProperty({ example: 'Faturamento Anual de Projetos' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'O título da meta deve ser um texto.' })
  @IsNotEmpty({ message: 'O título da meta é obrigatório.' })
  title!: string;

  @ApiProperty({ example: 'PRESIDENCIA' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'A diretoria responsável deve ser um texto.' })
  @IsNotEmpty({ message: 'A diretoria responsável é obrigatória.' })
  directorate!: string;

  @ApiProperty({ example: 42500, minimum: 0 })
  @IsNumber({}, { message: 'O valor atual deve ser um número válido.' })
  @Min(0, { message: 'O valor atual não pode ser negativo.' })
  currentValue!: number;

  @ApiProperty({ example: 60000, minimum: 0 })
  @IsNumber({}, { message: 'A meta alvo deve ser um número válido.' })
  @Min(0, { message: 'A meta alvo não pode ser negativa.' })
  targetValue!: number;

  @ApiProperty({ example: 'R$' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'A unidade de medida deve ser um texto.' })
  @IsNotEmpty({ message: 'A unidade de medida é obrigatória.' })
  unit!: string;

  @ApiProperty({ example: '2026.2' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'O semestre deve ser um texto.' })
  @IsNotEmpty({ message: 'O semestre é obrigatório.' })
  semester!: string;
}
