import { Test, TestingModule } from '@nestjs/testing';
import { ErpPlannerController } from './erp-planner.controller';
import { ErpPlannerService } from './erp-planner.service';

describe('ErpPlannerController', () => {
  let controller: ErpPlannerController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ErpPlannerController],
      providers: [{ provide: ErpPlannerService, useValue: {} }],
    }).compile();

    controller = module.get<ErpPlannerController>(ErpPlannerController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
