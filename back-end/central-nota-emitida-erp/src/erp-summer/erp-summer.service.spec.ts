import { Test, TestingModule } from '@nestjs/testing';
import { ErpSummerService } from './erp-summer.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotasEngineService } from '../notas-core/notas-engine.service';
import { SchedulerManagerService } from '../notas-core/scheduler-manager.service';

describe('ErpSummerService', () => {
  let service: ErpSummerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ErpSummerService,
        { provide: PrismaService, useValue: {} },
        { provide: NotasEngineService, useValue: {} },
        { provide: SchedulerManagerService, useValue: {} },
      ],
    }).compile();

    service = module.get<ErpSummerService>(ErpSummerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
