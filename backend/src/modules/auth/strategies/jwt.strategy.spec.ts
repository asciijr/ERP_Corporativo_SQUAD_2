import { UnauthorizedException } from '@nestjs/common';
import { AccessLevel } from '@prisma/client';
import { PrismaService } from '../../../shared/database/prisma.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy.validate', () => {
  const tokenPayload = {
    sub: 'dir-fin',
    email: 'financeiro@asciiej.com.br',
    systemRole: AccessLevel.DIRETOR,
    roleTitle: 'Diretor Financeiro',
    department: 'FINANCEIRO',
  };

  let findUnique: jest.Mock;
  let strategy: JwtStrategy;

  beforeEach(() => {
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret';
    findUnique = jest.fn();
    strategy = new JwtStrategy({ member: { findUnique } } as unknown as PrismaService);
  });

  it('usa nível e diretoria atuais do banco, não os do token', async () => {
    findUnique.mockResolvedValue({
      id: 'dir-fin',
      email: 'financeiro@asciiej.com.br',
      accessLevel: AccessLevel.DIRETOR,
      roleTitle: 'Diretor de Projetos',
      department: 'PROJETOS',
      isActive: true,
    });

    await expect(strategy.validate(tokenPayload)).resolves.toEqual({
      sub: 'dir-fin',
      email: 'financeiro@asciiej.com.br',
      systemRole: AccessLevel.DIRETOR,
      roleTitle: 'Diretor de Projetos',
      department: 'PROJETOS',
    });
  });

  it('recusa token de membro desativado', async () => {
    findUnique.mockResolvedValue({ ...tokenPayload, id: 'dir-fin', isActive: false });

    await expect(strategy.validate(tokenPayload)).rejects.toThrow(UnauthorizedException);
  });

  it('recusa token de membro que não existe mais', async () => {
    findUnique.mockResolvedValue(null);

    await expect(strategy.validate(tokenPayload)).rejects.toThrow(UnauthorizedException);
  });
});
