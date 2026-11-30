import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  ServiceUnavailableException,
  UnauthorizedException,
  Headers,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('painel-transporte')
export class PainelTransporteController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('notas')
  listarNotas() {
    return this.prisma.painelNotaTransporte.findMany({
      orderBy: { triadoEm: 'desc' },
      take: 100,
    });
  }

  @Patch('notas/:id/placa')
  async associarPlaca(
    @Param('id') id: string,
    @Body('placaVeiculo') placaInformada: unknown,
    @Headers('x-argos-internal-token') token: string | undefined,
  ) {
    const expectedToken = process.env.MOTOR_TRIAGEM_API_TOKEN?.trim();
    if (!expectedToken) {
      throw new ServiceUnavailableException(
        'A associação de placas não está configurada no Motor de Triagem.',
      );
    }
    if (token !== expectedToken) {
      throw new UnauthorizedException('Token interno inválido.');
    }

    const placaNormalizada =
      typeof placaInformada === 'string'
        ? placaInformada.toUpperCase().replace(/[^A-Z0-9]/g, '')
        : '';
    if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placaNormalizada)) {
      throw new BadRequestException('Informe uma placa brasileira válida.');
    }

    const nota = await this.prisma.painelNotaTransporte.findUnique({
      where: { id },
      select: { id: true, statusNota: true },
    });
    if (!nota) {
      throw new NotFoundException('Nota de transporte não encontrada.');
    }
    if (nota.statusNota === 'CANCELADA' || nota.statusNota === 'CONCLUIDA') {
      throw new BadRequestException(
        'Não é possível alterar a placa de uma nota cancelada ou concluída.',
      );
    }

    return this.prisma.painelNotaTransporte.update({
      where: { id },
      data: {
        placaVeiculo: `${placaNormalizada.slice(0, 3)}-${placaNormalizada.slice(3)}`,
      },
    });
  }
}
