import { Injectable, OnModuleInit } from '@nestjs/common';
import { NotasEngineService } from '../notas-core/notas-engine.service';
import { SchedulerManagerService } from '../notas-core/scheduler-manager.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ErpSummerService implements OnModuleInit {
  private readonly CODIGO_ERP = 'ERP_SUMMER';

  constructor(
    private readonly prisma: PrismaService,
    private readonly notasEngine: NotasEngineService,
    private readonly schedulerManager: SchedulerManagerService,
  ) {}

  async onModuleInit() {
    await this.schedulerManager.iniciarSchedulerDoErp(this.CODIGO_ERP);
  }

  emitirAgora() {
    return this.notasEngine.emitirProximaNota(this.CODIGO_ERP);
  }

  alterarIntervalo(segundos: number) {
    return this.schedulerManager.alterarIntervalo(this.CODIGO_ERP, segundos);
  }

  listarPendentes() {
    return this.prisma.notaFiscalEmitida.findMany({
      where: { erp: { codigo: this.CODIGO_ERP }, statusConsumo: 'PENDENTE' },
      orderBy: { createdAt: 'asc' },
    });
  }
}
