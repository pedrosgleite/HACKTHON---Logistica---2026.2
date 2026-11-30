import { Module } from '@nestjs/common';
import { CentralApiController } from './central-api.controller';
import { ErpSimulatorService } from './erp-simulator.service';
import { XmlBuilderService } from './xml-builder.service';
import { NotasEngineService } from './notas-engine.service';
import { SchedulerManagerService } from './scheduler-manager.service';

@Module({
  controllers: [CentralApiController],
  providers: [
    XmlBuilderService,
    NotasEngineService,
    SchedulerManagerService,
    ErpSimulatorService,
  ],
  exports: [NotasEngineService, SchedulerManagerService],
})
export class NotasCoreModule {}
