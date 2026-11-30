import { Injectable } from '@nestjs/common';
import { create } from 'xmlbuilder2';
import { FiscalRandomizerHelper, ItemCalculado } from './fiscal-randomizer.helper';

export interface DadosEmissaoXml {
  chaveAcesso: string;
  numeroNota: number;
  serie: string;
  ufEmitente: string;
  naturezaOperacao: string;
  cfop: string;
  finalidadeNfe: string; // '1' = Normal, '4' = Devolução
  ambienteSefaz: string; // '2' = Homologação
  cnpjEmitente: string;
  razaoSocialEmitente: string;
  ieEmitente: string;
  cnpjDestinatario?: string; // Opcional: se não vier, sorteia da carteira
  nomeDestinatario?: string; // Opcional: se não vier, sorteia da carteira
  chaveReferenciada?: string | null;
  observacao?: string;
  // Novos campos opcionais para ativar logística e catálogo completo
  tipoNota?: string;
  modalidadeFrete?: '0' | '1'; // '0' = CIF (Entrega), '1' = FOB (Coleta)
}

export interface ResultadoEmissaoXml {
  xml: string;
  valorTotal: number;
  pesoLiquidoTotal: number;
  pesoBrutoTotal: number;
  placaVeiculo: string;
  cnpjTransportadora: string;
  nomeTransportadora: string;
  cnpjDestinatario: string;
  nomeDestinatario: string;
  itens: ItemCalculado[];
}

@Injectable()
export class XmlBuilderService {
  gerarXmlNfe(dados: DadosEmissaoXml): ResultadoEmissaoXml {
    const dataIso = new Date().toISOString();
    const tipoNota = dados.tipoNota || 'NOTA_SAIDA';
    const modFrete: '0' | '1' =
      dados.modalidadeFrete ?? (tipoNota === 'NOTA_COLETA' ? '1' : '0');

    // 1. Sorteia 1 a 4 produtos hortifrúti/insumos com NCM, peso e validade reais
    const { itens, valorTotalNota, pesoLiquidoNota, pesoBrutoNota } =
      FiscalRandomizerHelper.sortearItensNota(tipoNota);

    // 2. Sorteia cliente ou produtor rural (caso não tenha sido fixado na chamada)
    const parceiroSorteado = FiscalRandomizerHelper.sortearParceiro(tipoNota);
    const cnpjDest = dados.cnpjDestinatario || parceiroSorteado.cnpj;
    const nomeDest = dados.nomeDestinatario || parceiroSorteado.razaoSocial;

    // 3. Sorteia transportadora e placa (Frota Própria CIF ou Terceira FOB)
    const { transportadora, placa } =
      FiscalRandomizerHelper.sortearTransportadora(modFrete);

    const ideObj: Record<string, any> = {
      cUF: dados.ufEmitente === 'MG' ? '31' : '35',
      cNF: dados.chaveAcesso.substring(35, 43),
      natOp: dados.naturezaOperacao,
      mod: '55',
      serie: dados.serie,
      nNF: dados.numeroNota,
      dhEmi: dataIso,
      tpNF: dados.cfop.startsWith('1') || dados.cfop.startsWith('2') ? '0' : '1',
      idDest: dados.cfop.startsWith('6') || dados.cfop.startsWith('2') ? '2' : '1',
      cMunFG: '3550308',
      tpImp: '1',
      tpEmis: '1',
      cDV: dados.chaveAcesso.slice(-1),
      tpAmb: dados.ambienteSefaz,
      finNFe: dados.finalidadeNfe,
      indFinal: '0',
      indPres: '9',
      procEmi: '0',
      verProc: 'ARGOS-ERP-MOCK-1.0',
    };

    if (dados.chaveReferenciada) {
      ideObj.NFref = {
        refNFe: dados.chaveReferenciada,
      };
    }

    const infNFe = create({ version: '1.0', encoding: 'UTF-8' })
      .ele('nfeProc', {
        versao: '4.00',
        xmlns: 'http://www.portalfiscal.inf.br/nfe',
      })
      .ele('NFe')
      .ele('infNFe', { Id: `NFe${dados.chaveAcesso}`, versao: '4.00' });

    const ide = infNFe.ele('ide');
    ide.ele(ideObj);

    const emit = infNFe.ele('emit');
    emit.ele({
      CNPJ: dados.cnpjEmitente,
      xNome: dados.razaoSocialEmitente,
      IE: dados.ieEmitente,
      CRT: '3',
    });

    const dest = infNFe.ele('dest');
    dest.ele({
      CNPJ: cnpjDest,
      xNome: nomeDest,
      indIEDest: '1',
    });

    // 4. Adiciona os itens sorteados com rastreabilidade (<rastro>: lote, colheita, validade)
    itens.forEach((item, index) => {
      const det = infNFe.ele('det', { nItem: String(index + 1) });
      const prod = det.ele('prod');
      prod.ele({
        cProd: item.codigoProduto,
        cEAN: 'SEM GTIN',
        xProd: item.descricao,
        NCM: item.ncm,
        CFOP: dados.cfop,
        uCom: item.unidade,
        qCom: item.quantidade.toFixed(4),
        vUnCom: item.valorUnitario.toFixed(4),
        vProd: item.valorTotal.toFixed(2),
        cEANTrib: 'SEM GTIN',
        uTrib: item.unidade,
        qTrib: item.quantidade.toFixed(4),
        vUnTrib: item.valorUnitario.toFixed(4),
        indTot: '1',
        rastro: {
          nLote: item.lote,
          qLote: item.quantidade.toFixed(3),
          dFab: item.dataColheita.toISOString().slice(0, 10),
          dVal: item.dataValidade.toISOString().slice(0, 10),
        },
      });
    });

    const totalVolumes = itens.reduce((acc, item) => acc + item.quantidade, 0);

    // 5. Total + Transporte (CIF/FOB, Transportadora, Placa e Pesos) + InfAdic
    const total = infNFe.ele('total');
    total.ele('ICMSTot').ele({
      vBC: '0.00',
      vICMS: '0.00',
      vProd: valorTotalNota.toFixed(2),
      vNF: valorTotalNota.toFixed(2),
    });

    const transp = infNFe.ele('transp');
    transp.ele({
      modFrete,
      transporta: {
        CNPJ: transportadora.cnpj,
        xNome: transportadora.razaoSocial,
        UF: transportadora.uf,
      },
      veicTransp: {
        placa,
        UF: transportadora.uf,
      },
      vol: {
        qVol: String(totalVolumes),
        esp: 'CAIXAS / SACARIA HORTIFRUTI',
        pesoL: pesoLiquidoNota.toFixed(3),
        pesoB: pesoBrutoNota.toFixed(3),
      },
    });

    const infAdic = infNFe.ele('infAdic');
    infAdic.ele({
      infCpl:
        dados.observacao ||
        `OPERACAO=${tipoNota};TEMP_RECOMENDADA=${itens[0].temperaturaIdealC}`,
    });

    return {
      xml: infNFe.end({ prettyPrint: true }),
      valorTotal: valorTotalNota,
      pesoLiquidoTotal: pesoLiquidoNota,
      pesoBrutoTotal: pesoBrutoNota,
      placaVeiculo: placa,
      cnpjTransportadora: transportadora.cnpj,
      nomeTransportadora: transportadora.razaoSocial,
      cnpjDestinatario: cnpjDest,
      nomeDestinatario: nomeDest,
      itens,
    };
  }
}