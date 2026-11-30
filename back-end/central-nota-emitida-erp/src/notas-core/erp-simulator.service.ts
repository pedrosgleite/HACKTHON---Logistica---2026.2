import { Injectable } from '@nestjs/common';
import { NotasEngineService } from './notas-engine.service';

@Injectable()
export class ErpSimulatorService {
  constructor(private readonly notasEngine: NotasEngineService) {}

  executarCicloErpPlanner() {
    return this.notasEngine.emitirProximaNota('ERP_PLANNER');
  }

  executarCicloErpSummer() {
    return this.notasEngine.emitirProximaNota('ERP_SUMMER');
  }
}