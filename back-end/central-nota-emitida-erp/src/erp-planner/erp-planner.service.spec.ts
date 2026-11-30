import { Test, TestingModule } from '@nestjs/testing';
import { ErpPlannerService } from './erp-planner.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotasEngineService } from '../notas-core/notas-engine.service';
import { SchedulerManagerService } from '../notas-core/scheduler-manager.service';

describe('ErpPlannerService', () => {
  let service: ErpPlannerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ErpPlannerService,
        { provide: PrismaService, useValue: {} },
        { provide: NotasEngineService, useValue: {} },
        { provide: SchedulerManagerService, useValue: {} },
      ],
    }).compile();

    service = module.get<ErpPlannerService>(ErpPlannerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
