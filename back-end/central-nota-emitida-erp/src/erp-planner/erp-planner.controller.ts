import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErpPlannerService } from './erp-planner.service';

@Controller('erp-planner')
@ApiTags('ERP Planner')
export class ErpPlannerController {
  constructor(private readonly plannerService: ErpPlannerService) {}

  @Post('emitir')
  @ApiOperation({ summary: 'Emitir uma nota do ERP Planner' })
  @ApiCreatedResponse({ description: 'Nota emitida e persistida.' })
  emitirManual() {
    return this.plannerService.emitirAgora();
  }

  @Patch('intervalo')
  @ApiOperation({ summary: 'Alterar o intervalo de emissão do ERP Planner' })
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
    return this.plannerService.alterarIntervalo(Number(segundos));
  }

  @Get('notas/pendentes')
  @ApiOperation({ summary: 'Listar notas pendentes do ERP Planner' })
  @ApiOkResponse({ description: 'Lista de notas ainda não consumidas.' })
  buscarPendentes() {
    return this.plannerService.listarPendentes();
  }
}