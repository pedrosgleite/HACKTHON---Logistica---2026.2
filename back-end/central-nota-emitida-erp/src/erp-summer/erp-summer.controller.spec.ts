import { Test, TestingModule } from '@nestjs/testing';
import { ErpSummerController } from './erp-summer.controller';
import { ErpSummerService } from './erp-summer.service';

describe('ErpSummerController', () => {
  let controller: ErpSummerController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ErpSummerController],
      providers: [{ provide: ErpSummerService, useValue: {} }],
    }).compile();

    controller = module.get<ErpSummerController>(ErpSummerController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
