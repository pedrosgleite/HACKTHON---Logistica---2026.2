import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { TriagemConsumerService } from './triagem-consumer.service';

function toUrl(input: RequestInfo | URL): URL {
  if (input instanceof URL) return input;
  if (typeof input === 'string') return new URL(input);
  return new URL(input.url);
}

describe('TriagemConsumerService', () => {
  const prisma = {
    painelNotaTransporte: {
      upsert: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const config = {
    get: jest.fn().mockReturnValue('http://localhost:4001/api/v1/notas'),
  };

  afterEach(() => {
    jest.restoreAllMocks();
    prisma.painelNotaTransporte.upsert.mockClear();
    prisma.painelNotaTransporte.findMany.mockClear();
    prisma.painelNotaTransporte.update.mockClear();
  });

  it('fetches pending Central notes and persists them in the transport panel', async () => {
    const resumo = {
      id: 'central-id',
      erp: { codigo: 'ERP_PLANNER' },
      numeroNota: 1,
      chaveAcesso: '35261112345678000195550010000000011411227068',
      valorTotal: '123.45',
      dataEmissao: '2026-11-28T20:18:05.448Z',
    };
    const xml = `
      <nfeProc><NFe><infNFe>
        <ide><nNF>1</nNF><natOp>VENDA DE MERCADORIAS</natOp></ide>
        <emit><CNPJ>12345678000195</CNPJ></emit>
        <dest><CNPJ>05123456000170</CNPJ><xNome>Cliente</xNome><enderDest><UF>SP</UF></enderDest></dest>
        <det><prod><cProd>PROD-01</cProd><xProd>Maçã Fuji</xProd><CFOP>5102</CFOP><uCom>KG</uCom><qCom>12.5000</qCom><vProd>25.00</vProd></prod></det>
        <det><prod><cProd>PROD-02</cProd><xProd>Banana Prata</xProd><CFOP>5102</CFOP><uCom>KG</uCom><qCom>7.0000</qCom><vProd>14.00</vProd></prod></det>
        <transp>
          <modFrete>0</modFrete>
          <transporta><CNPJ>11111111000111</CNPJ><xNome>Transportadora</xNome></transporta>
          <veicTransp><placa>ABC1234</placa><UF>SP</UF></veicTransp>
          <vol><qVol>3</qVol><pesoB>4.5</pesoB></vol>
        </transp>
        <infAdic><infCpl>OPERACAO=NOTA_SAIDA</infCpl></infAdic>
      </infNFe></NFe></nfeProc>`;
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = toUrl(input);

        if (init?.method === 'POST') {
          return { ok: true } as Response;
        }
        if (url.pathname.endsWith('/xml')) {
          return { ok: true, text: async () => xml } as Response;
        }
        return { ok: true, json: async () => [resumo] } as Response;
      });
    const service = new TriagemConsumerService(
      config as unknown as ConfigService,
      prisma as unknown as PrismaService,
    );

    await service.executarCicloDeTriagem();

    const listUrl = toUrl(fetchMock.mock.calls[0][0]);
    expect(listUrl.searchParams.get('status')).toBe('PENDENTE');
    expect(prisma.painelNotaTransporte.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          chaveAcesso: resumo.chaveAcesso,
          erpOrigem: 'ERP_PLANNER',
          valorTotal: '123.45',
          categoriaTransporte: 'ENTREGA',
          tipoFrota: 'PROPRIA',
          itens: [
            {
              codigo: 'PROD-01',
              descricao: 'Maçã Fuji',
              quantidade: 12.5,
              unidade: 'KG',
              valorTotal: 25,
            },
            {
              codigo: 'PROD-02',
              descricao: 'Banana Prata',
              quantidade: 7,
              unidade: 'KG',
              valorTotal: 14,
            },
          ],
          itensExtraidosEm: expect.any(Date),
        }),
      }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('starts a synchronization immediately after application bootstrap', () => {
    const service = new TriagemConsumerService(
      config as unknown as ConfigService,
      prisma as unknown as PrismaService,
    );
    const sync = jest
      .spyOn(service, 'executarCicloDeTriagem')
      .mockResolvedValue();
    const enrichment = jest
      .spyOn(service, 'enriquecerNotasLegadas')
      .mockResolvedValue();

    service.onApplicationBootstrap();

    expect(sync).toHaveBeenCalledTimes(1);
    expect(enrichment).toHaveBeenCalledTimes(1);
  });

  it('backfills product data for notes already stored in the triage database', async () => {
    const chaveAcesso = '35261112345678000195550010000000011411227068';
    const xml = `
      <nfeProc><NFe><infNFe>
        <det><prod><cProd>PROD-02</cProd><xProd>Pera Williams</xProd><uCom>KG</uCom><qCom>8</qCom><vProd>40.00</vProd></prod></det>
      </infNFe></NFe></nfeProc>`;
    prisma.painelNotaTransporte.findMany.mockResolvedValue([
      { id: 'triage-note-id', chaveAcesso },
    ]);
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue({ ok: true, text: async () => xml } as Response);
    const service = new TriagemConsumerService(
      config as unknown as ConfigService,
      prisma as unknown as PrismaService,
    );

    await service.enriquecerNotasLegadas();

    expect(fetchMock).toHaveBeenCalledWith(
      `http://localhost:4001/api/v1/notas/${chaveAcesso}/xml`,
      expect.objectContaining({ headers: { Accept: 'application/xml' } }),
    );
    expect(prisma.painelNotaTransporte.update).toHaveBeenCalledWith({
      where: { id: 'triage-note-id' },
      data: {
        itens: [
          {
            codigo: 'PROD-02',
            descricao: 'Pera Williams',
            quantidade: 8,
            unidade: 'KG',
            valorTotal: 40,
          },
        ],
        itensExtraidosEm: expect.any(Date),
      },
    });
  });

  it('continues with later notes when processing one note fails', async () => {
    const firstNote = {
      id: 'central-id-1',
      erp: { codigo: 'ERP_PLANNER' },
      numeroNota: 1,
      chaveAcesso: '35261112345678000195550010000000011411227068',
      valorTotal: '123.45',
      dataEmissao: '2026-11-28T20:18:05.448Z',
    };
    const secondNote = {
      ...firstNote,
      id: 'central-id-2',
      numeroNota: 2,
      chaveAcesso: '35261112345678000195550010000000021690182674',
    };
    const xml = `
      <nfeProc><NFe><infNFe>
        <ide><nNF>1</nNF><natOp>VENDA DE MERCADORIAS</natOp></ide>
        <emit><CNPJ>12345678000195</CNPJ></emit>
        <dest><CNPJ>05123456000170</CNPJ><xNome>Cliente</xNome><enderDest><UF>SP</UF></enderDest></dest>
        <det><prod><CFOP>5102</CFOP></prod></det>
        <transp><modFrete>0</modFrete></transp>
        <infAdic><infCpl>OPERACAO=NOTA_SAIDA</infCpl></infAdic>
      </infNFe></NFe></nfeProc>`;
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockImplementation(async (input, init) => {
        const url = toUrl(input);
        if (init?.method === 'POST') return { ok: true } as Response;
        if (url.pathname.endsWith('/xml')) {
          return { ok: true, text: async () => xml } as Response;
        }
        return { ok: true, json: async () => [firstNote, secondNote] } as Response;
      });
    prisma.painelNotaTransporte.upsert
      .mockRejectedValueOnce(new Error('database write failed'))
      .mockResolvedValueOnce({});
    const service = new TriagemConsumerService(
      config as unknown as ConfigService,
      prisma as unknown as PrismaService,
    );

    await service.executarCicloDeTriagem();

    expect(prisma.painelNotaTransporte.upsert).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
