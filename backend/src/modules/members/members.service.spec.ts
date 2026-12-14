import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AccessLevel, Prisma } from '@prisma/client';
import { AuditService } from '../../shared/audit/audit.service';
import { PrismaService } from '../../shared/database/prisma.service';
import { JwtPayload } from '../auth';
import { MembersService } from './members.service';

const baseMember = {
  name: 'Membro',
  passwordHash: 'hash',
  avatarUrl: null,
  roleTitle: 'Dev',
  course: null,
  semester: null,
  squadName: null,
  skills: [],
  birthDate: null,
  phone: null,
  cpf: null,
  ufuEmail: null,
  ufuRegistration: null,
  isActive: true,
  createdAt: new Date('2026-11-01T00:00:00.000Z'),
  updatedAt: new Date('2026-11-01T00:00:00.000Z'),
  checklists: [],
};

const presidente = {
  ...baseMember,
  id: 'pres',
  email: 'pres@asciiej.com.br',
  accessLevel: AccessLevel.PRESIDENCIA,
  department: 'PRESIDENCIA',
};
const diretorProjetos = {
  ...baseMember,
  id: 'dir-proj',
  email: 'proj@asciiej.com.br',
  accessLevel: AccessLevel.DIRETOR,
  department: 'PROJETOS',
};
const outroDiretor = {
  ...baseMember,
  id: 'dir-mkt',
  email: 'mkt@asciiej.com.br',
  accessLevel: AccessLevel.DIRETOR,
  department: 'MARKETING',
};
const membro = {
  ...baseMember,
  id: 'membro',
  email: 'membro@asciiej.com.br',
  accessLevel: AccessLevel.MEMBRO,
  department: 'PROJETOS',
};

function asRequester(member: {
  id: string;
  email: string;
  accessLevel: AccessLevel;
  roleTitle: string;
  department: string;
}): JwtPayload {
  return {
    sub: member.id,
    email: member.email,
    systemRole: member.accessLevel,
    roleTitle: member.roleTitle,
    department: member.department,
  };
}

describe('MembersService', () => {
  let service: MembersService;
  let prisma: {
    member: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
    playbookItem: { count: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      member: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
        create: jest.fn(),
      },
      playbookItem: { count: jest.fn().mockResolvedValue(10) },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MembersService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get(MembersService);
  });

  describe('updateMemberRole — permissões', () => {
    it.each([
      ['a própria diretoria (ex.: virar FINANCEIRO)', diretorProjetos],
      ['outro diretor', outroDiretor],
      ['a Presidência', presidente],
    ])('diretor não pode alterar %s', async (_label, target) => {
      prisma.member.findUnique.mockResolvedValue(target);

      await expect(
        service.updateMemberRole(
          target.id,
          { department: 'FINANCEIRO', isActive: false },
          asRequester(diretorProjetos),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.member.update).not.toHaveBeenCalled();
    });

    it('diretor pode alterar cargo e squad de um membro comum', async () => {
      prisma.member.findUnique.mockResolvedValue(membro);
      prisma.member.update.mockResolvedValue({ ...membro, roleTitle: 'Tech Lead' });

      const result = await service.updateMemberRole(
        membro.id,
        { roleTitle: 'Tech Lead', squadName: 'Squad 2' },
        asRequester(diretorProjetos),
      );

      expect(result.roleTitle).toBe('Tech Lead');
    });

    it('diretor não pode promover um membro', async () => {
      prisma.member.findUnique.mockResolvedValue(membro);

      await expect(
        service.updateMemberRole(
          membro.id,
          { accessLevel: AccessLevel.DIRETOR },
          asRequester(diretorProjetos),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('Presidência pode alterar diretoria e status de um diretor', async () => {
      prisma.member.findUnique.mockResolvedValue(diretorProjetos);
      prisma.member.update.mockResolvedValue({
        ...diretorProjetos,
        department: 'FINANCEIRO',
        isActive: false,
      });

      const result = await service.updateMemberRole(
        diretorProjetos.id,
        { department: 'FINANCEIRO', isActive: false },
        asRequester(presidente),
      );

      expect(result.department).toBe('FINANCEIRO');
      expect(result.isActive).toBe(false);
    });
  });

  describe('playbookProgress', () => {
    it('divide os concluídos pelo total de itens individuais, não pelos já tocados', async () => {
      // 10 itens individuais no playbook, 1 concluído: 10%, igual ao TrainingService
      prisma.member.findMany.mockResolvedValue([{ ...membro, checklists: [{ completed: true }] }]);

      const [result] = await service.findAll(true);

      expect(result.playbookProgress).toBe(10);
      expect(prisma.member.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: {
            checklists: expect.objectContaining({
              where: { completed: true, playbookItem: { scope: 'INDIVIDUAL' } },
            }),
          },
        }),
      );
    });

    it('retorna 0 quando não há itens individuais cadastrados', async () => {
      prisma.playbookItem.count.mockResolvedValue(0);
      prisma.member.findMany.mockResolvedValue([{ ...membro, checklists: [{ completed: true }] }]);

      const [result] = await service.findAll(true);

      expect(result.playbookProgress).toBe(0);
    });
  });

  describe('create', () => {
    it('responde 409 quando um cadastro simultâneo vence a corrida (P2002)', async () => {
      prisma.member.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: '5.22.0',
        }),
      );

      await expect(
        service.create(
          {
            name: 'Novo',
            email: 'novo@asciiej.com.br',
            password: 'Ascii@2026',
            roleTitle: 'Trainee',
            department: 'PROJETOS',
          },
          asRequester(presidente),
        ),
      ).rejects.toThrow(ConflictException);
    });
  });
});
