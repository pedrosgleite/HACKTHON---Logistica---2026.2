import { Test, TestingModule } from '@nestjs/testing';
import { SchedulerRegistry } from '@nestjs/schedule';
import { BadRequestException } from '@nestjs/common';
import { SchedulerManagerService } from './scheduler-manager.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotasEngineService } from './notas-engine.service';

describe('SchedulerManagerService', () => {
  let service: SchedulerManagerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SchedulerManagerService,
        { provide: SchedulerRegistry, useValue: {} },
        { provide: PrismaService, useValue: {} },
        { provide: NotasEngineService, useValue: {} },
      ],
    }).compile();

    service = module.get<SchedulerManagerService>(SchedulerManagerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('rejects intervals that are not positive integers', async () => {
    await expect(service.alterarIntervalo('ERP_PLANNER', 0)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.alterarIntervalo('ERP_PLANNER', 1.5)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
