import { Test, TestingModule } from '@nestjs/testing';
import { XMLParser } from 'fast-xml-parser';
import { XmlBuilderService } from './xml-builder.service';

describe('XmlBuilderService', () => {
  let service: XmlBuilderService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [XmlBuilderService],
    }).compile();

    service = module.get<XmlBuilderService>(XmlBuilderService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('builds an XML document with matching totals and at least one item', () => {
    const result = service.gerarXmlNfe({
      chaveAcesso: '1'.repeat(44),
      numeroNota: 1,
      serie: '1',
      ufEmitente: 'SP',
      naturezaOperacao: 'Venda de mercadoria',
      cfop: '5102',
      finalidadeNfe: '1',
      ambienteSefaz: '2',
      cnpjEmitente: '00000000000191',
      razaoSocialEmitente: 'Emissor de teste LTDA',
      ieEmitente: 'ISENTO',
    });

    expect(result.xml).toContain('<NFe>');
    expect(result.xml).toContain('<infNFe');
    expect(result.itens.length).toBeGreaterThan(0);
    expect(result.valorTotal).toBeCloseTo(
      result.itens.reduce((total, item) => total + item.valorTotal, 0),
    );
  });

  it('keeps transport data at the infNFe paths required by triage', () => {
    const result = service.gerarXmlNfe({
      chaveAcesso: '1'.repeat(44),
      numeroNota: 1,
      serie: '1',
      ufEmitente: 'SP',
      naturezaOperacao: 'Venda de mercadoria',
      cfop: '5102',
      finalidadeNfe: '1',
      ambienteSefaz: '2',
      cnpjEmitente: '00000000000191',
      razaoSocialEmitente: 'Emissor de teste LTDA',
      ieEmitente: 'ISENTO',
      tipoNota: 'VENDA_PADRAO',
    });
    const parsed = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
    }).parse(result.xml);
    const infNFe = parsed.nfeProc.NFe.infNFe;
    const firstDetail = Array.isArray(infNFe.det) ? infNFe.det[0] : infNFe.det;

    expect(infNFe.emit).toBeDefined();
    expect(infNFe.dest).toBeDefined();
    expect(infNFe.emit.dest).toBeUndefined();
    expect(String(infNFe.transp.modFrete)).toBe('0');
    expect(String(firstDetail.prod.CFOP)).toBe('5102');
    expect(infNFe.infAdic.infCpl).toContain('OPERACAO=VENDA_PADRAO');
  });
});
