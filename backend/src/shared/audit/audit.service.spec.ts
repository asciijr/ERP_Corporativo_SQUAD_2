import { PrismaService } from '../database/prisma.service';
import { AUDIT_DEFAULT_PAGE_SIZE, AuditService } from './audit.service';

describe('AuditService.findAll', () => {
  let findMany: jest.Mock;
  let service: AuditService;

  beforeEach(() => {
    findMany = jest.fn().mockResolvedValue([]);
    service = new AuditService({ auditLog: { findMany } } as unknown as PrismaService);
  });

  it('pagina por padrão em vez de devolver o log inteiro', async () => {
    await service.findAll();

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: AUDIT_DEFAULT_PAGE_SIZE }),
    );
  });

  it('respeita página e tamanho pedidos', async () => {
    await service.findAll('finance', 3, 20);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { module: { equals: 'finance', mode: 'insensitive' } },
        skip: 40,
        take: 20,
      }),
    );
  });
});
