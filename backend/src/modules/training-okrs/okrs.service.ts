import { Injectable, NotFoundException } from '@nestjs/common';
import { OkrGoal } from '@prisma/client';
import { AuditService } from '../../shared/audit/audit.service';
import { PrismaService } from '../../shared/database/prisma.service';
import { JwtPayload } from '../auth';
import { CreateOkrDto } from './dto/create-okr.dto';
import { UpdateOkrDto } from './dto/update-okr.dto';

export interface OkrGoalResponse {
  id: string;
  title: string;
  directorate: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  semester: string;
  updatedAt: Date;
  progressPercentage: number;
}

export interface DeleteOkrResponse {
  deleted: true;
  id: string;
}

@Injectable()
export class OkrsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(): Promise<OkrGoalResponse[]> {
    const goals = await this.prisma.okrGoal.findMany({
      orderBy: [{ semester: 'desc' }, { directorate: 'asc' }, { title: 'asc' }],
    });

    return goals.map((goal) => this.toOkrResponse(goal));
  }

  async create(dto: CreateOkrDto, requester: JwtPayload): Promise<OkrGoalResponse> {
    const created = await this.prisma.okrGoal.create({
      data: {
        title: dto.title.trim(),
        directorate: dto.directorate.trim(),
        currentValue: dto.currentValue,
        targetValue: dto.targetValue,
        unit: dto.unit.trim(),
        semester: dto.semester.trim(),
      },
    });

    await this.auditService.log({
      authorId: requester.sub,
      module: 'OKRS',
      action: 'CREATE_OKR',
      details: `Meta "${created.title}" (${created.directorate} - ${created.semester}) criada com alvo ${created.targetValue} ${created.unit}`,
    });

    return this.toOkrResponse(created);
  }

  async update(id: string, dto: UpdateOkrDto, requester: JwtPayload): Promise<OkrGoalResponse> {
    // Valida existência antes do update para devolver 404 em vez de erro genérico do Prisma.
    const existing = await this.prisma.okrGoal.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Meta global (OKR) não encontrada.');
    }

    const updated = await this.prisma.okrGoal.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.directorate !== undefined ? { directorate: dto.directorate.trim() } : {}),
        ...(dto.currentValue !== undefined ? { currentValue: dto.currentValue } : {}),
        ...(dto.targetValue !== undefined ? { targetValue: dto.targetValue } : {}),
        ...(dto.unit !== undefined ? { unit: dto.unit.trim() } : {}),
        ...(dto.semester !== undefined ? { semester: dto.semester.trim() } : {}),
      },
    });

    await this.auditService.log({
      authorId: requester.sub,
      module: 'OKRS',
      action: 'UPDATE_OKR',
      details: `Meta "${updated.title}" (${id}) atualizada para ${updated.currentValue}/${updated.targetValue} ${updated.unit}`,
    });

    return this.toOkrResponse(updated);
  }

  async remove(id: string, requester: JwtPayload): Promise<DeleteOkrResponse> {
    const existing = await this.prisma.okrGoal.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException('Meta global (OKR) não encontrada.');
    }

    await this.prisma.okrGoal.delete({ where: { id } });

    await this.auditService.log({
      authorId: requester.sub,
      module: 'OKRS',
      action: 'DELETE_OKR',
      details: `Meta "${existing.title}" (${id}) removida`,
    });

    return { deleted: true, id };
  }

  private toOkrResponse(goal: OkrGoal): OkrGoalResponse {
    return {
      id: goal.id,
      title: goal.title,
      directorate: goal.directorate,
      currentValue: goal.currentValue,
      targetValue: goal.targetValue,
      unit: goal.unit,
      semester: goal.semester,
      updatedAt: goal.updatedAt,
      progressPercentage: this.calculateProgressPercentage(goal.currentValue, goal.targetValue),
    };
  }

  // Protege contra divisão por zero (Infinity/NaN) e limita a barra visual ao intervalo 0..100.
  private calculateProgressPercentage(currentValue: number, targetValue: number): number {
    if (targetValue <= 0 || currentValue <= 0) {
      return 0;
    }

    return Math.min(100, Math.round((currentValue / targetValue) * 100));
  }
}
