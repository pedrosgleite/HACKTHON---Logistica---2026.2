import { BadRequestException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { StatusConsumoApi } from '@prisma/client';
import { CentralApiController } from './central-api.controller';
import { ErpSimulatorService } from './erp-simulator.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CentralApiController', () => {
  let controller: CentralApiController;
  const prisma = {
    notaFiscalEmitida: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };
  const simulator = {
    executarCicloErpPlanner: jest.fn(),
    executarCicloErpSummer: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CentralApiController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: ErpSimulatorService, useValue: simulator },
      ],
    }).compile();

    controller = module.get<CentralApiController>(CentralApiController);
  });

  it('filters notes using the current Prisma relations and enum', async () => {
    prisma.notaFiscalEmitida.findMany.mockResolvedValue([]);

    await controller.listarNotas(
      'ERP_PLANNER',
      'VENDA',
      StatusConsumoApi.PENDENTE,
    );

    expect(prisma.notaFiscalEmitida.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          erp: { codigo: 'ERP_PLANNER' },
          tipoNotaConfig: { codigoTipo: 'VENDA' },
          statusConsumo: StatusConsumoApi.PENDENTE,
        },
      }),
    );
  });

  it('rejects unknown ERP names for manual simulation', async () => {
    await expect(controller.simularAgora('unknown')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
