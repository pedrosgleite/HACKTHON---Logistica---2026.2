import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErpSummerService } from './erp-summer.service';

@Controller('erp-summer')
@ApiTags('ERP Summer')
export class ErpSummerController {
  constructor(private readonly summerService: ErpSummerService) {}

  @Post('emitir')
  @ApiOperation({ summary: 'Emitir uma nota do ERP Summer' })
  @ApiCreatedResponse({ description: 'Nota emitida e persistida.' })
  emitirManual() {
    return this.summerService.emitirAgora();
  }

  @Patch('intervalo')
  @ApiOperation({ summary: 'Alterar o intervalo de emissão do ERP Summer' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        segundos: {
          type: 'integer',
          minimum: 1,
          example: 1200,
          description: 'Intervalo entre emissões, em segundos.',
        },
      },
      required: ['segundos'],
    },
  })
  @ApiOkResponse({ description: 'Intervalo atualizado.' })
  @ApiBadRequestResponse({ description: 'O intervalo deve ser um inteiro positivo.' })
  atualizarIntervalo(@Body('segundos') segundos: number) {
    return this.summerService.alterarIntervalo(Number(segundos));
  }

  @Get('notas/pendentes')
  @ApiOperation({ summary: 'Listar notas pendentes do ERP Summer' })
  @ApiOkResponse({ description: 'Lista de notas ainda não consumidas.' })
  buscarPendentes() {
    return this.summerService.listarPendentes();
  }
}
