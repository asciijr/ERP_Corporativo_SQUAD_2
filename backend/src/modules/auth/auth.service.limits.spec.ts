import {
  ConflictException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { AccessLevel, Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../shared/database/prisma.service';
import { AuthService, LOGIN_LOCK_WINDOW_MS, MAX_LOGIN_FAILURES } from './auth.service';

describe('AuthService — limite de login e cadastro concorrente', () => {
  const password = 'Ascii@2026';
  const member = {
    id: 'pres',
    name: 'Presidente',
    email: 'presidencia@asciiej.com.br',
    passwordHash: bcrypt.hashSync(password, 4),
    avatarUrl: null,
    roleTitle: 'Presidente',
    accessLevel: AccessLevel.PRESIDENCIA,
    department: 'PRESIDENCIA',
    isActive: true,
  };

  let authService: AuthService;
  let prisma: { member: { findUnique: jest.Mock; findFirst: jest.Mock; create: jest.Mock } };

  beforeEach(async () => {
    prisma = {
      member: {
        findUnique: jest.fn().mockResolvedValue(member),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: { signAsync: jest.fn().mockResolvedValue('jwt') } },
      ],
    }).compile();

    authService = module.get(AuthService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function failLogin(times: number): Promise<void> {
    for (let attempt = 0; attempt < times; attempt += 1) {
      await expect(
        authService.login({ email: member.email, password: 'senha-errada' }),
      ).rejects.toThrow(UnauthorizedException);
    }
  }

  it(`bloqueia com 429 após ${MAX_LOGIN_FAILURES} senhas erradas, mesmo com a senha certa`, async () => {
    await failLogin(MAX_LOGIN_FAILURES);

    const attempt = authService.login({ email: member.email, password });

    await expect(attempt).rejects.toThrow(HttpException);
    await expect(attempt).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });
  });

  it('libera de novo depois da janela de bloqueio', async () => {
    const start = Date.now();
    const now = jest.spyOn(Date, 'now').mockReturnValue(start);
    await failLogin(MAX_LOGIN_FAILURES);

    now.mockReturnValue(start + LOGIN_LOCK_WINDOW_MS);

    await expect(authService.login({ email: member.email, password })).resolves.toMatchObject({
      accessToken: 'jwt',
    });
  });

  it('login certo zera o contador de falhas', async () => {
    await failLogin(MAX_LOGIN_FAILURES - 1);
    await authService.login({ email: member.email, password });
    await failLogin(MAX_LOGIN_FAILURES - 1);

    await expect(authService.login({ email: member.email, password })).resolves.toMatchObject({
      accessToken: 'jwt',
    });
  });

  it('cadastro duplicado simultâneo responde 409 em vez de 500 (P2002)', async () => {
    prisma.member.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.22.0',
      }),
    );

    await expect(
      authService.register({
        name: 'Novo Membro',
        email: 'novo@asciiej.com.br',
        ufuEmail: 'novo@ufu.br',
        password,
        birthDate: '2004-01-01',
        phone: '34999998888',
        cpf: '12345678901',
        ufuRegistration: '12111BCC999',
        course: 'Bacharelado em Ciência da Computação',
      }),
    ).rejects.toThrow(ConflictException);
  });
});
