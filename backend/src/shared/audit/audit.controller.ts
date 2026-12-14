import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuditDirectorGuard, AuditJwtGuard } from './audit-access.guard';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';
import { AuditLogEntry, AuditService } from './audit.service';

@ApiTags('Audit')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @UseGuards(AuditJwtGuard, AuditDirectorGuard)
  @ApiOperation({
    summary: 'Listar logs de auditoria transversal (restrito à Presidência e Diretoria)',
  })
  @ApiResponse({ status: 200, description: 'Logs de auditoria retornados com sucesso.' })
  @ApiResponse({ status: 401, description: 'Token JWT ausente ou inválido.' })
  @ApiResponse({ status: 403, description: 'Acesso restrito à Presidência e Diretoria.' })
  async findAll(@Query() query: ListAuditLogsQueryDto): Promise<AuditLogEntry[]> {
    return this.auditService.findAll(query.module, query.page, query.pageSize);
  }
}
