import { jest } from '@jest/globals';
import { NotasEngineService } from './notas-engine.service';
import { PrismaService } from '../prisma/prisma.service';
import { XmlBuilderService } from './xml-builder.service';

describe('NotasEngineService', () => {
  it('passes the configured note type to the XML builder', async () => {
    const tipoNota = {
      id: 'tipo-id',
      codigoTipo: 'VENDA_PADRAO',
      naturezaOperacao: 'Venda de mercadorias',
      cfop: '5102',
      finalidadeNfe: '1',
      exigeReferencia: false,
    };
    const transaction = {
      erpIntegrado: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'erp-id',
          ativo: true,
          codigo: 'ERP_PLANNER',
          cnpjPadrao: '12345678000195',
          ufPadrao: 'SP',
          seriePadrao: '1',
          tiposNota: [tipoNota],
        }),
        update: jest.fn().mockResolvedValue({ ultimoNumeroNota: 1 }),
      },
      notaFiscalEmitida: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'nota-id' }),
      },
    };
    const prisma = {
      $transaction: jest.fn((callback) => callback(transaction)),
    };
    const xmlBuilder = {
      gerarXmlNfe: jest
        .fn()
        .mockReturnValue({ xml: '<xml />', valorTotal: 10 }),
    };
    const service = new NotasEngineService(
      prisma as unknown as PrismaService,
      xmlBuilder as unknown as XmlBuilderService,
    );

    await service.emitirProximaNota('ERP_PLANNER');

    expect(xmlBuilder.gerarXmlNfe).toHaveBeenCalledWith(
      expect.objectContaining({ tipoNota: 'VENDA_PADRAO' }),
    );
  });
});
