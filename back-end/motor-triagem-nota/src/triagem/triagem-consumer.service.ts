import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { XMLParser } from 'fast-xml-parser';
import { PrismaService } from '../prisma/prisma.service';

interface NotaPendenteDto {
  id: string;
  erp: { codigo: string };
  numeroNota: number;
  chaveAcesso: string;
  valorTotal: number | string;
  dataEmissao: string;
}

interface ItemNotaTransporteDto extends Record<string, string | number> {
  codigo: string;
  descricao: string;
  quantidade: number;
  unidade: string;
  valorTotal: number;
}

function textoXml(value: unknown, fallback = ''): string {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : fallback;
}

@Injectable()
export class TriagemConsumerService implements OnApplicationBootstrap {
  private readonly logger = new Logger(TriagemConsumerService.name);
  private readonly baseUrl: string;
  private cicloEmExecucao = false;
  private enriquecimentoEmExecucao = false;
  private filaVaziaLogada = false;
  private readonly parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });

  private readonly CNPJ_RAIZ_GRUPO = '12345678';

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.baseUrl = (
      this.configService.get<string>('CENTRAL_ERP_API_URL') ||
      'http://localhost:4001/api/v1/notas'
    ).replace(/\/+$/, '');
  }

  onApplicationBootstrap() {
    this.logger.log('Consumidor de notas iniciado; primeira sincronização imediata.');
    void this.executarCicloDeTriagem();
    void this.enriquecerNotasLegadas();
  }

  @Cron(CronExpression.EVERY_30_SECONDS)
  async executarCicloDeTriagem() {
    if (this.cicloEmExecucao) return;
    this.cicloEmExecucao = true;

    try {
      const url = new URL(this.baseUrl);
      url.searchParams.set('status', 'PENDENTE');

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ao listar notas pendentes`);
      }

      const notasPendentes = (await response.json()) as NotaPendenteDto[];

      if (!Array.isArray(notasPendentes)) {
        throw new Error('A Central ERP retornou uma lista de notas inválida.');
      }

      if (notasPendentes.length === 0) {
        if (!this.filaVaziaLogada) {
          this.logger.log('Central ERP não possui notas pendentes para triagem.');
        }
        this.filaVaziaLogada = true;
        return;
      }

      this.filaVaziaLogada = false;
      this.logger.log(
        `Encontradas ${notasPendentes.length} notas pendentes na Central ERP.`,
      );

      for (const resumo of notasPendentes) {
        try {
          await this.processarNotaViaApi(resumo);
        } catch (error) {
          const mensagem = error instanceof Error ? error.message : String(error);
          this.logger.error(
            `Falha ao processar nota ${resumo.chaveAcesso}: ${mensagem}`,
          );
        }
      }
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Falha ao consultar Central ERP (${this.baseUrl}): ${mensagem}`,
      );
    } finally {
      this.cicloEmExecucao = false;
    }
  }

  @Cron(CronExpression.EVERY_30_SECONDS)
  async enriquecerNotasLegadas() {
    if (this.enriquecimentoEmExecucao) return;
    this.enriquecimentoEmExecucao = true;

    try {
      const notas = await this.prisma.painelNotaTransporte.findMany({
        where: { itensExtraidosEm: null },
        select: { id: true, chaveAcesso: true },
        take: 100,
      });

      for (const nota of notas) {
        try {
          const response = await fetch(`${this.baseUrl}/${nota.chaveAcesso}/xml`, {
            headers: { Accept: 'application/xml' },
            signal: AbortSignal.timeout(5000),
          });
          if (!response.ok) {
            throw new Error(`HTTP ${response.status} ao baixar XML`);
          }

          const parsed = this.parser.parse(await response.text());
          const infNFe = parsed?.nfeProc?.NFe?.infNFe;
          if (!infNFe) {
            this.logger.warn(
              `XML sem infNFe ao extrair produtos da nota ${nota.chaveAcesso}; será tentado novamente.`,
            );
            continue;
          }

          await this.prisma.painelNotaTransporte.update({
            where: { id: nota.id },
            data: {
              itens: this.extrairItensNota(infNFe.det),
              itensExtraidosEm: new Date(),
            },
          });
        } catch (error) {
          const mensagem = error instanceof Error ? error.message : String(error);
          this.logger.warn(
            `Falha ao extrair produtos da nota ${nota.chaveAcesso}: ${mensagem}`,
          );
        }
      }
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : String(error);
      this.logger.error(`Falha ao buscar notas antigas sem produtos: ${mensagem}`);
    } finally {
      this.enriquecimentoEmExecucao = false;
    }
  }

  async processarNotaViaApi(resumo: NotaPendenteDto) {
    const { chaveAcesso } = resumo;
    const erpOrigem = resumo.erp.codigo;

    // 1. Baixa o XML bruto via fetch
    const xmlResponse = await fetch(`${this.baseUrl}/${chaveAcesso}/xml`, {
      method: 'GET',
      headers: { Accept: 'application/xml' },
      signal: AbortSignal.timeout(5000),
    });

    if (!xmlResponse.ok) {
      this.logger.warn(
        `Erro HTTP ${xmlResponse.status} ao baixar XML da chave ${chaveAcesso}`,
      );
      return;
    }

    const xmlBruto = await xmlResponse.text();

    // 2. Parseia o XML e avalia se é COLETA ou ENTREGA
    const parsed = this.parser.parse(xmlBruto);
    const infNFe = parsed?.nfeProc?.NFe?.infNFe;

    if (!infNFe) {
      this.logger.warn(
        `XML malformado para chave ${chaveAcesso}. Confirmando consumo para não travar fila.`,
      );
      await this.confirmarConsumoNaCentral(chaveAcesso);
      return;
    }

    const ide = infNFe.ide;
    const emit = infNFe.emit;
    const dest = infNFe.dest;
    const transp = infNFe.transp || {};
    const infCpl = String(infNFe.infAdic?.infCpl || '');
    const natOp = String(ide.natOp || '').toUpperCase();
    const cfop = String(
      Array.isArray(infNFe.det)
        ? infNFe.det[0]?.prod?.CFOP
        : infNFe.det?.prod?.CFOP || '',
    );
    const modFrete = String(transp.modFrete ?? '9');

    const categoria = this.classificarTransporte({
      natOp,
      cfop,
      modFrete,
      infCpl,
    });

    // 3A. Descarta notas fora do escopo logístico (Saída simples, Devolução, Serviço, Compra MP)
    if (!categoria) {
      this.logger.log(
        `[DESCARTADA] Chave ${chaveAcesso} (${natOp}) - Fora do escopo de transporte.`,
      );
      await this.confirmarConsumoNaCentral(chaveAcesso);
      return;
    }

    // 3B. Classifica Frota (Própria vs Terceiro) e Operação (Transf. / Distrib. / Filial)
    const cnpjTransp = String(transp.transporta?.CNPJ || '');
    const tipoFrota =
      modFrete === '0' || cnpjTransp.startsWith(this.CNPJ_RAIZ_GRUPO)
        ? 'PROPRIA'
        : 'TERCEIRO';

    const cnpjEmit = String(emit?.CNPJ || '');
    const cnpjDest = String(dest?.CNPJ || '');
    const mesmoGrupo =
      cnpjEmit.length >= 8 &&
      cnpjDest.length >= 8 &&
      cnpjEmit.slice(0, 8) === cnpjDest.slice(0, 8);

    const tipoOperacao =
      mesmoGrupo ||
      cfop === '5152' ||
      cfop === '6152' ||
      infCpl.includes('TRANSFERENCIA')
        ? 'TRANSFERENCIA'
        : infCpl.includes('FILIAL')
          ? 'FILIAL'
          : 'DISTRIBUICAO';

    const vol = Array.isArray(transp.vol) ? transp.vol[0] : transp.vol || {};
    const itens = this.extrairItensNota(infNFe.det);

    // 4. Persiste os metadados e produtos para alocação automática ao ticket.
    await this.prisma.painelNotaTransporte.upsert({
      where: { chaveAcesso },
      update: {},
      create: {
        chaveAcesso,
        erpOrigem,
        numeroNota: Number(ide.nNF),
        valorTotal: resumo.valorTotal,
        dataEmissaoNota: new Date(resumo.dataEmissao),
        categoriaTransporte: categoria,
        tipoFrota,
        tipoOperacao,
        placaVeiculo: transp.veicTransp?.placa || null,
        cnpjTransportadora: cnpjTransp || null,
        nomeTransportadora: transp.transporta?.xNome || 'NÃO INFORMADA',
        clienteOuDestino: String(dest?.xNome || 'DESTINATÁRIO NÃO INFORMADO'),
        ufDestino: String(dest?.enderDest?.UF || transp.veicTransp?.UF || 'SP'),
        pesoBrutoKg: Number(vol.pesoB || 0),
        quantidadeVolumes: Number(vol.qVol || 0),
        itens,
        itensExtraidosEm: new Date(),
      },
    });

    // 5. Confirma consumo na API externa
    await this.confirmarConsumoNaCentral(chaveAcesso);

    this.logger.log(
      `[PAINEL TRANSPORTE] NF ${ide.nNF} aprovada -> ${categoria} | ${tipoFrota} | ${tipoOperacao}`,
    );
  }

  private extrairItensNota(det: unknown): ItemNotaTransporteDto[] {
    const detalhes = Array.isArray(det) ? det : det ? [det] : [];
    return detalhes
      .map((detalhe) => {
        const product = (detalhe as { prod?: Record<string, unknown> })?.prod || {};
        const quantity = Number(product.qCom);
        const itemValue = Number(product.vProd);
        return {
          codigo: textoXml(product.cProd),
          descricao: textoXml(product.xProd).trim(),
          quantidade: Number.isFinite(quantity) ? quantity : 0,
          unidade: textoXml(product.uCom, 'UN'),
          valorTotal: Number.isFinite(itemValue) ? itemValue : 0,
        };
      })
      .filter((item) => item.descricao.length > 0);
  }

  private classificarTransporte(dados: {
    natOp: string;
    cfop: string;
    modFrete: string;
    infCpl: string;
  }): 'ENTREGA' | 'COLETA' | null {
    const { natOp, cfop, modFrete, infCpl } = dados;
    const notaSaidaSemFrete =
      infCpl.includes('NOTA_SAIDA') && modFrete !== '0' && modFrete !== '1';

    if (
      infCpl.includes('NOTA_DEVOLUCAO') ||
      infCpl.includes('NOTA_SERVICO') ||
      infCpl.includes('NOTA_COMPRA_MP') ||
      infCpl.includes('NOTA_ENTRADA_MERCADORIA') ||
      infCpl.includes('NOTA_REMESSA_VASILHAME') ||
      notaSaidaSemFrete ||
      natOp.includes('DEVOLUCAO') ||
      cfop.startsWith('120') ||
      cfop.startsWith('220')
    ) {
      return null;
    }

    if (
      infCpl.includes('NOTA_COLETA') ||
      natOp.includes('COLETA') ||
      natOp.includes('RETIRA') ||
      modFrete === '1'
    ) {
      return 'COLETA';
    }

    if (
      infCpl.includes('NOTA_ENTREGA') ||
      natOp.includes('ENTREGA') ||
      modFrete === '0'
    ) {
      return 'ENTREGA';
    }

    return null;
  }

  private async confirmarConsumoNaCentral(chaveAcesso: string) {
    const response = await fetch(
      `${this.baseUrl}/${chaveAcesso}/confirmar-consumo`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
      },
    );

    if (!response.ok) {
      this.logger.warn(
        `Falha ao confirmar consumo da chave ${chaveAcesso}: HTTP ${response.status}`,
      );
    }
  }
}
