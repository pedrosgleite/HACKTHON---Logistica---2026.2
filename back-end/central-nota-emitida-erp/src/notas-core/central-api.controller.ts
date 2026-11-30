import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseEnumPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { StatusConsumoApi } from '@prisma/client';
import type { Response } from 'express';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { ErpSimulatorService } from './erp-simulator.service';

@Controller('api/v1/notas')
@ApiTags('API central de notas')
export class CentralApiController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly simulator: ErpSimulatorService,
  ) {}

  // Lista notas para alimentar seu sistema principal (sem carregar o XML pesado na listagem)
  @Get()
  @ApiOperation({ summary: 'Listar notas emitidas com filtros opcionais' })
  @ApiQuery({ name: 'erp', required: false, example: 'ERP_PLANNER' })
  @ApiQuery({ name: 'tipo', required: false, example: 'VENDA_PADRAO' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: StatusConsumoApi,
    example: StatusConsumoApi.PENDENTE,
  })
  @ApiOkResponse({ description: 'Lista de notas, sem o conteúdo XML.' })
  async listarNotas(
    @Query('erp') erpCodigo?: string,
    @Query('tipo') tipoNota?: string,
    @Query('status', new ParseEnumPipe(StatusConsumoApi, { optional: true }))
    statusConsumo?: StatusConsumoApi,
  ) {
    return this.prisma.notaFiscalEmitida.findMany({
      where: {
        ...(erpCodigo ? { erp: { codigo: erpCodigo } } : {}),
        ...(tipoNota ? { tipoNotaConfig: { codigoTipo: tipoNota } } : {}),
        ...(statusConsumo ? { statusConsumo } : {}),
      },
      orderBy: { dataEmissao: 'desc' },
      take: 50,
      select: {
        id: true,
        erp: { select: { codigo: true, nome: true } },
        tipoNotaConfig: { select: { codigoTipo: true, naturezaOperacao: true } },
        numeroNota: true,
        chaveAcesso: true,
        chaveReferenciada: true,
        valorTotal: true,
        statusConsumo: true,
        dataEmissao: true,
      },
    });
  }

  // Retorna o XML puro (Content-Type: application/xml) pela chave de 44 dígitos
  @Get(':chaveAcesso/xml')
  @ApiOperation({ summary: 'Obter o XML de uma nota pela chave de acesso' })
  @ApiParam({ name: 'chaveAcesso', description: 'Chave de acesso da nota fiscal.' })
  @ApiProduces('application/xml')
  @ApiOkResponse({
    description: 'Conteúdo XML da nota.',
    schema: { type: 'string', example: '<nfeProc>...</nfeProc>' },
  })
  @ApiNotFoundResponse({ description: 'Não há nota para essa chave de acesso.' })
  async obterXml(@Param('chaveAcesso') chaveAcesso: string, @Res() res: Response) {
    const nota = await this.prisma.notaFiscalEmitida.findUnique({
      where: { chaveAcesso },
      select: { xmlConteudo: true },
    });

    if (!nota) throw new NotFoundException('XML não encontrado para esta chave de acesso.');

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.send(nota.xmlConteudo);
  }

  // Marca a nota como consumida após seu sistema processar o XML
  @Post(':chaveAcesso/confirmar-consumo')
  @ApiOperation({ summary: 'Confirmar o consumo de uma nota' })
  @ApiParam({ name: 'chaveAcesso', description: 'Chave de acesso da nota fiscal.' })
  @ApiCreatedResponse({ description: 'Nota marcada como consumida.' })
  @ApiNotFoundResponse({ description: 'Não há nota para essa chave de acesso.' })
  async confirmarConsumo(@Param('chaveAcesso') chaveAcesso: string) {
    const nota = await this.prisma.notaFiscalEmitida.findUnique({
      where: { chaveAcesso },
      select: { id: true, statusConsumo: true, consumidaEm: true },
    });

    if (!nota) {
      throw new NotFoundException('Nota não encontrada para esta chave de acesso.');
    }

    if (nota.statusConsumo === StatusConsumoApi.CONSUMIDA) {
      return nota;
    }

    return this.prisma.notaFiscalEmitida.update({
      where: { id: nota.id },
      data: {
        statusConsumo: StatusConsumoApi.CONSUMIDA,
        consumidaEm: new Date(),
      },
    });
  }

  // Gatilho manual para testes imediatos sem esperar os 20 minutos do Cron
  @Post('simular-agora/:erp')
  @ApiOperation({ summary: 'Emitir uma nota imediatamente para um ERP' })
  @ApiParam({
    name: 'erp',
    enum: ['planner', 'summer'],
    description: 'ERP de destino.',
  })
  @ApiCreatedResponse({ description: 'Nota emitida e persistida.' })
  @ApiBadRequestResponse({ description: 'ERP inválido; use planner ou summer.' })
  async simularAgora(@Param('erp') erp: string) {
    if (erp === 'planner') return this.simulator.executarCicloErpPlanner();
    if (erp === 'summer') return this.simulator.executarCicloErpSummer();
    throw new BadRequestException('ERP inválido. Use "planner" ou "summer".');
  }
}