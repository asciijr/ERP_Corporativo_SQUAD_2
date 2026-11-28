import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest, DirectorGuard, JwtAuthGuard } from '../auth';
import { CreateOkrDto } from './dto/create-okr.dto';
import { UpdateOkrDto } from './dto/update-okr.dto';
import { DeleteOkrResponse, OkrGoalResponse, OkrsService } from './okrs.service';

@ApiTags('OKRs')
@ApiBearerAuth()
@Controller('okrs')
export class OkrsController {
  constructor(private readonly okrsService: OkrsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Listar metas globais (OKRs) com percentual de progresso calculado' })
  @ApiResponse({ status: 200, description: 'Lista de metas globais retornada com sucesso.' })
  async findAll(): Promise<OkrGoalResponse[]> {
    return this.okrsService.findAll();
  }

  @Post()
  @UseGuards(JwtAuthGuard, DirectorGuard)
  @ApiOperation({ summary: 'Criar nova meta global (Presidência / Diretoria)' })
  @ApiResponse({ status: 201, description: 'Meta global criada com sucesso.' })
  @ApiResponse({ status: 403, description: 'Acesso negado: permissão restrita à Diretoria.' })
  async create(
    @Body() createDto: CreateOkrDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<OkrGoalResponse> {
    return this.okrsService.create(createDto, request.user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, DirectorGuard)
  @ApiOperation({
    summary: 'Atualizar progresso ou dados de uma meta global (Presidência / Diretoria)',
  })
  @ApiResponse({ status: 200, description: 'Meta global atualizada com sucesso.' })
  @ApiResponse({ status: 403, description: 'Acesso negado: permissão restrita à Diretoria.' })
  @ApiResponse({ status: 404, description: 'Meta global (OKR) não encontrada.' })
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateOkrDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<OkrGoalResponse> {
    return this.okrsService.update(id, updateDto, request.user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, DirectorGuard)
  @ApiOperation({ summary: 'Remover uma meta global (Presidência / Diretoria)' })
  @ApiResponse({ status: 200, description: 'Meta global removida com sucesso.' })
  @ApiResponse({ status: 403, description: 'Acesso negado: permissão restrita à Diretoria.' })
  @ApiResponse({ status: 404, description: 'Meta global (OKR) não encontrada.' })
  async remove(
    @Param('id') id: string,
    @Req() request: AuthenticatedRequest,
  ): Promise<DeleteOkrResponse> {
    return this.okrsService.remove(id, request.user);
  }
}
