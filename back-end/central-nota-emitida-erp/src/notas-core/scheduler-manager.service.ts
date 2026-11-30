import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { BadRequestException } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { NotasEngineService } from './notas-engine.service';

@Injectable()
export class SchedulerManagerService implements OnModuleDestroy {
  private readonly logger = new Logger(SchedulerManagerService.name);

  constructor(
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly prisma: PrismaService,
    private readonly notasEngine: NotasEngineService,
  ) {}

  onModuleDestroy() {
    for (const nome of this.schedulerRegistry.getIntervals()) {
      this.schedulerRegistry.deleteInterval(nome);
    }
  }

  async iniciarSchedulerDoErp(codigoErp: string) {
    const erp = await this.prisma.erpIntegrado.findUnique({
      where: { codigo: codigoErp },
    });

    if (!erp) {
      this.logger.warn(
        `[${codigoErp}] ERP não cadastrado; nenhum timer foi iniciado. Execute o seed de demonstração ou cadastre-o no banco.`,
      );
      return;
    }

    if (!erp.ativo) {
      this.logger.warn(
        `[${codigoErp}] ERP inativo; nenhum timer foi iniciado.`,
      );
      return;
    }

    this.registrarTimer(erp.codigo, erp.intervaloSegundos);
  }

  registrarTimer(codigoErp: string, segundos: number) {
    if (!Number.isInteger(segundos) || segundos < 1) {
      throw new BadRequestException(
        'O intervalo deve ser um número inteiro maior que zero.',
      );
    }

    const jobName = `scheduler-${codigoErp}`;

    if (this.schedulerRegistry.doesExist('interval', jobName)) {
      this.schedulerRegistry.deleteInterval(jobName);
    }

    const interval = setInterval(async () => {
      try {
        const nota = await this.notasEngine.emitirProximaNota(codigoErp);
        this.logger.log(
          `[${codigoErp}] Nota #${nota.numeroNota} (${nota.tipoNotaConfig.codigoTipo}) gerada | Chave: ${nota.chaveAcesso}`,
        );
      } catch (err) {
        const mensagem = err instanceof Error ? err.message : String(err);
        this.logger.error(
          `[${codigoErp}] Erro na emissão automática: ${mensagem}`,
        );
      }
    }, segundos * 1000);

    this.schedulerRegistry.addInterval(jobName, interval);
    this.logger.log(
      `[${codigoErp}] Timer configurado para ${segundos}s (${(segundos / 60).toFixed(2)} min).`,
    );
  }

  async alterarIntervalo(codigoErp: string, novosSegundos: number) {
    if (!Number.isInteger(novosSegundos) || novosSegundos < 1) {
      throw new BadRequestException(
        'O intervalo deve ser um número inteiro maior que zero.',
      );
    }

    const atualizado = await this.prisma.erpIntegrado.update({
      where: { codigo: codigoErp },
      data: { intervaloSegundos: novosSegundos },
    });

    if (atualizado.ativo) {
      this.registrarTimer(codigoErp, novosSegundos);
    }

    return {
      erp: codigoErp,
      intervaloSegundos: atualizado.intervaloSegundos,
      status: 'Timer atualizado em tempo real',
    };
  }
}
