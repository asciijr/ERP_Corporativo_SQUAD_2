import { ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { AccessLevel } from '@prisma/client';
import { AuditService } from '../../shared/audit/audit.service';
import { PrismaService } from '../../shared/database/prisma.service';
import { DirectorGuard, JwtAuthGuard, JwtPayload } from '../auth';
import { OkrsController } from './okrs.controller';
import { OkrsService } from './okrs.service';

describe('OkrsService', () => {
  let okrsService: OkrsService;
  let prismaService: {
    okrGoal: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };
  let auditService: {
    log: jest.Mock;
  };

  const memberRequester: JwtPayload = {
    sub: '44444444-4444-4444-8444-444444444444',
    email: 'membro@asciiej.com.br',
    systemRole: AccessLevel.MEMBRO,
    roleTitle: 'Assessor',
    department: 'PROJETOS',
  };

  const directorRequester: JwtPayload = {
    sub: '33333333-3333-4333-8333-333333333333',
    email: 'projetos@asciiej.com.br',
    systemRole: AccessLevel.DIRETOR,
    roleTitle: 'Diretor',
    department: 'PROJETOS',
  };

  const presidenciaRequester: JwtPayload = {
    sub: '11111111-1111-4111-8111-111111111112',
    email: 'presidencia@asciiej.com.br',
    systemRole: AccessLevel.PRESIDENCIA,
    roleTitle: 'Presidente',
    department: 'PRESIDENCIA',
  };

  const sampleOkr = {
    id: '77777777-7777-4777-8777-777777777771',
    title: 'Faturamento Anual de Projetos',
    directorate: 'PRESIDENCIA',
    currentValue: 50,
    targetValue: 200,
    unit: 'R$',
    semester: '2026.2',
    updatedAt: new Date('2026-11-28T12:00:00.000Z'),
  };

  beforeEach(async () => {
    prismaService = {
      okrGoal: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    auditService = {
      log: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OkrsService,
        { provide: PrismaService, useValue: prismaService },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    okrsService = module.get<OkrsService>(OkrsService);
  });

  describe('findAll', () => {
    it('should return OKRs with exact progressPercentage (50 of 200 => 25)', async () => {
      prismaService.okrGoal.findMany.mockResolvedValue([sampleOkr]);

      const result = await okrsService.findAll();

      expect(result).toEqual([
        {
          ...sampleOkr,
          progressPercentage: 25,
        },
      ]);
    });

    it('should return progressPercentage 0 without Infinity or NaN when targetValue is 0 or negative', async () => {
      prismaService.okrGoal.findMany.mockResolvedValue([
        { ...sampleOkr, id: 'okr-zero', currentValue: 50, targetValue: 0 },
        { ...sampleOkr, id: 'okr-both-zero', currentValue: 0, targetValue: 0 },
        { ...sampleOkr, id: 'okr-negative', currentValue: 50, targetValue: -10 },
      ]);

      const result = await okrsService.findAll();

      for (const item of result) {
        expect(item.progressPercentage).toBe(0);
        expect(Number.isFinite(item.progressPercentage)).toBe(true);
        expect(Number.isNaN(item.progressPercentage)).toBe(false);
      }
    });

    it('should clamp progressPercentage between 0 and 100', async () => {
      prismaService.okrGoal.findMany.mockResolvedValue([
        { ...sampleOkr, id: 'okr-over', currentValue: 260, targetValue: 200 },
        { ...sampleOkr, id: 'okr-under', currentValue: -15, targetValue: 200 },
      ]);

      const result = await okrsService.findAll();

      expect(result[0].progressPercentage).toBe(100);
      expect(result[1].progressPercentage).toBe(0);
    });
  });

  describe('create', () => {
    it('should create an OKR, calculate progressPercentage and log audit with module OKRS', async () => {
      prismaService.okrGoal.create.mockResolvedValue(sampleOkr);

      const result = await okrsService.create(
        {
          title: sampleOkr.title,
          directorate: sampleOkr.directorate,
          currentValue: sampleOkr.currentValue,
          targetValue: sampleOkr.targetValue,
          unit: sampleOkr.unit,
          semester: sampleOkr.semester,
        },
        directorRequester,
      );

      expect(result.progressPercentage).toBe(25);
      expect(auditService.log).toHaveBeenCalledWith({
        authorId: directorRequester.sub,
        module: 'OKRS',
        action: 'CREATE_OKR',
        details: expect.stringContaining(sampleOkr.title),
      });
    });
  });

  describe('update', () => {
    it('should update an existing OKR, recalculate progressPercentage and log audit with module OKRS', async () => {
      const updatedGoal = { ...sampleOkr, currentValue: 150 };
      prismaService.okrGoal.findUnique.mockResolvedValue(sampleOkr);
      prismaService.okrGoal.update.mockResolvedValue(updatedGoal);

      const result = await okrsService.update(
        sampleOkr.id,
        { currentValue: 150 },
        directorRequester,
      );

      expect(result.progressPercentage).toBe(75);
      expect(auditService.log).toHaveBeenCalledWith({
        authorId: directorRequester.sub,
        module: 'OKRS',
        action: 'UPDATE_OKR',
        details: expect.stringContaining(sampleOkr.id),
      });
    });

    it('should throw NotFoundException (404) when updating a non-existent OKR', async () => {
      prismaService.okrGoal.findUnique.mockResolvedValue(null);

      await expect(
        okrsService.update('missing-id', { currentValue: 10 }, directorRequester),
      ).rejects.toThrow(NotFoundException);
      expect(prismaService.okrGoal.update).not.toHaveBeenCalled();
      expect(auditService.log).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should delete an existing OKR and log audit with module OKRS', async () => {
      prismaService.okrGoal.findUnique.mockResolvedValue(sampleOkr);
      prismaService.okrGoal.delete.mockResolvedValue(sampleOkr);

      const result = await okrsService.remove(sampleOkr.id, presidenciaRequester);

      expect(prismaService.okrGoal.delete).toHaveBeenCalledWith({
        where: { id: sampleOkr.id },
      });
      expect(auditService.log).toHaveBeenCalledWith({
        authorId: presidenciaRequester.sub,
        module: 'OKRS',
        action: 'DELETE_OKR',
        details: expect.stringContaining(sampleOkr.id),
      });
      expect(result).toEqual({ deleted: true, id: sampleOkr.id });
    });

    it('should throw NotFoundException (404) when removing a non-existent OKR', async () => {
      prismaService.okrGoal.findUnique.mockResolvedValue(null);

      await expect(okrsService.remove('missing-id', presidenciaRequester)).rejects.toThrow(
        NotFoundException,
      );
      expect(prismaService.okrGoal.delete).not.toHaveBeenCalled();
      expect(auditService.log).not.toHaveBeenCalled();
    });
  });

  describe('OkrsController route guards (read-only for MEMBRO, 403 on mutations)', () => {
    it('should protect GET /okrs with JwtAuthGuard and mutations with JwtAuthGuard + DirectorGuard', () => {
      const findAllGuards = Reflect.getMetadata(GUARDS_METADATA, OkrsController.prototype.findAll);
      const createGuards = Reflect.getMetadata(GUARDS_METADATA, OkrsController.prototype.create);
      const updateGuards = Reflect.getMetadata(GUARDS_METADATA, OkrsController.prototype.update);
      const removeGuards = Reflect.getMetadata(GUARDS_METADATA, OkrsController.prototype.remove);

      expect(findAllGuards).toEqual([JwtAuthGuard]);
      expect(createGuards).toEqual([JwtAuthGuard, DirectorGuard]);
      expect(updateGuards).toEqual([JwtAuthGuard, DirectorGuard]);
      expect(removeGuards).toEqual([JwtAuthGuard, DirectorGuard]);
    });

    it('should block MEMBRO with ForbiddenException (403) and allow DIRETOR and PRESIDENCIA in DirectorGuard', () => {
      const directorGuard = new DirectorGuard();
      const buildContext = (user: JwtPayload): ExecutionContext =>
        ({
          switchToHttp: () => ({
            getRequest: () => ({ user }),
          }),
        }) as unknown as ExecutionContext;

      expect(() => directorGuard.canActivate(buildContext(memberRequester))).toThrow(
        ForbiddenException,
      );
      expect(directorGuard.canActivate(buildContext(directorRequester))).toBe(true);
      expect(directorGuard.canActivate(buildContext(presidenciaRequester))).toBe(true);
    });
  });
});
