import {
  BadRequestException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PainelTransporteController } from './painel-transporte.controller';

describe('PainelTransporteController', () => {
  const prisma = {
    painelNotaTransporte: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };
  const controller = new PainelTransporteController(
    prisma as unknown as PrismaService,
  );
  const originalToken = process.env.MOTOR_TRIAGEM_API_TOKEN;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.MOTOR_TRIAGEM_API_TOKEN = 'test-internal-token';
  });

  afterAll(() => {
    if (originalToken === undefined) {
      delete process.env.MOTOR_TRIAGEM_API_TOKEN;
    } else {
      process.env.MOTOR_TRIAGEM_API_TOKEN = originalToken;
    }
  });

  it('associates a normalized Portaria plate to a pending note', async () => {
    prisma.painelNotaTransporte.findUnique.mockResolvedValue({
      id: 'note-1',
      statusNota: 'TRIADA_PENDENTE',
    });
    prisma.painelNotaTransporte.update.mockResolvedValue({
      id: 'note-1',
      placaVeiculo: 'ARG-9C41',
    });

    await controller.associarPlaca('note-1', 'arg9c41', 'test-internal-token');

    expect(prisma.painelNotaTransporte.update).toHaveBeenCalledWith({
      where: { id: 'note-1' },
      data: { placaVeiculo: 'ARG-9C41' },
    });
  });

  it('rejects invalid plates without changing the note', async () => {
    await expect(
      controller.associarPlaca(
        'note-1',
        'not-a-plate',
        'test-internal-token',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.painelNotaTransporte.findUnique).not.toHaveBeenCalled();
    expect(prisma.painelNotaTransporte.update).not.toHaveBeenCalled();
  });

  it('requires the internal service token', async () => {
    await expect(
      controller.associarPlaca('note-1', 'ARG-9C41', 'wrong-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    delete process.env.MOTOR_TRIAGEM_API_TOKEN;
    await expect(
      controller.associarPlaca('note-1', 'ARG-9C41', 'test-internal-token'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
