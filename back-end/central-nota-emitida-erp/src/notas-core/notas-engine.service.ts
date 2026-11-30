import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { XmlBuilderService } from './xml-builder.service';

@Injectable()
export class NotasEngineService {
  private readonly destinatariosMock = [
    { cnpj: '05123456000170', nome: 'REDE SUPERMERCADOS VALE VERDE LTDA' },
    { cnpj: '12987654000121', nome: 'ATACADAO CENTRAL HORTIFRUTI S/A' },
    { cnpj: '23456789000110', nome: 'CEASA DISTRIBUICAO E LOGISTICA LTDA' },
    { cnpj: '34567890000188', nome: 'MERCADO MUNICIPAL SAO PAULO LTDA' },
  ];

  constructor(
    private readonly prisma: PrismaService,
    private readonly xmlBuilder: XmlBuilderService,
  ) {}

  async emitirProximaNota(codigoErp: string) {
    return this.prisma.$transaction(async (tx) => {
      const erp = await tx.erpIntegrado.findUnique({
        where: { codigo: codigoErp },
        include: { tiposNota: { where: { ativo: true } } },
      });

      if (!erp) {
        throw new NotFoundException(`ERP ${codigoErp} não encontrado.`);
      }
      if (!erp.ativo) {
        throw new BadRequestException(`ERP ${codigoErp} está inativo.`);
      }
      if (erp.tiposNota.length === 0) {
        throw new BadRequestException(
          `Nenhum tipo de nota ativo para ${codigoErp}.`,
        );
      }

      // 1. Trava anti-repetição: busca a última nota emitida por este ERP
      const ultimaNota = await tx.notaFiscalEmitida.findFirst({
        where: { erpId: erp.id },
        orderBy: { createdAt: 'desc' },
        select: { tipoNotaConfigId: true },
      });

      const candidatos =
        erp.tiposNota.length > 1 && ultimaNota
          ? erp.tiposNota.filter((t) => t.id !== ultimaNota.tipoNotaConfigId)
          : erp.tiposNota;

      const tipoSorteado =
        candidatos[Math.floor(Math.random() * candidatos.length)];

      // 2. Se for devolução (exigeReferencia = true), busca uma chave de acesso anterior deste ERP
      let chaveReferenciada: string | null = null;
      if (tipoSorteado.exigeReferencia) {
        const notaOrigem = await tx.notaFiscalEmitida.findFirst({
          where: {
            erpId: erp.id,
            tipoNotaConfig: { exigeReferencia: false },
          },
          orderBy: { createdAt: 'desc' },
          select: { chaveAcesso: true },
        });
        chaveReferenciada = notaOrigem?.chaveAcesso ?? null;
      }

      // 3. Incrementa numeração sequencial isolada do ERP e monta chave de 44 dígitos
      const sequencia = await tx.erpIntegrado.update({
        where: { id: erp.id },
        data: { ultimoNumeroNota: { increment: 1 } },
        select: { ultimoNumeroNota: true },
      });
      const proximoNumero = sequencia.ultimoNumeroNota;
      const chaveAcesso = this.gerarChaveAcesso44(
        erp.ufPadrao,
        erp.cnpjPadrao,
        erp.seriePadrao,
        proximoNumero,
      );

      const destinatario =
        this.destinatariosMock[
          Math.floor(Math.random() * this.destinatariosMock.length)
        ];

      // 4. Monta o XML padrão SEFAZ
      const { xml, valorTotal } = this.xmlBuilder.gerarXmlNfe({
        chaveAcesso,
        numeroNota: proximoNumero,
        serie: erp.seriePadrao,
        ufEmitente: erp.ufPadrao,
        naturezaOperacao: tipoSorteado.naturezaOperacao,
        cfop: tipoSorteado.cfop,
        finalidadeNfe: tipoSorteado.finalidadeNfe,
        tipoNota: tipoSorteado.codigoTipo,
        ambienteSefaz: '2',
        cnpjEmitente: erp.cnpjPadrao,
        razaoSocialEmitente: erp.razaoSocialPadrao,
        ieEmitente: erp.iePadrao,
        cnpjDestinatario: destinatario.cnpj,
        nomeDestinatario: destinatario.nome,
        chaveReferenciada,
      });

      // 5. Persiste a nota emitida
      return tx.notaFiscalEmitida.create({
        data: {
          chaveAcesso,
          numeroNota: proximoNumero,
          serie: erp.seriePadrao,
          erpId: erp.id,
          tipoNotaConfigId: tipoSorteado.id,
          cnpjEmitente: erp.cnpjPadrao,
          nomeEmitente: erp.razaoSocialPadrao,
          cnpjDestinatario: destinatario.cnpj,
          nomeDestinatario: destinatario.nome,
          valorTotal,
          chaveReferenciada,
          xmlConteudo: xml,
        },
        include: {
          erp: { select: { codigo: true, nome: true } },
          tipoNotaConfig: {
            select: { codigoTipo: true, cfop: true, naturezaOperacao: true },
          },
        },
      });
    });
  }

  private gerarChaveAcesso44(
    uf: string,
    cnpj: string,
    serie: string,
    numero: number,
  ): string {
    const cUF = uf === 'MG' ? '31' : '35';
    const agora = new Date();
    const aamm = `${String(agora.getFullYear()).slice(-2)}${String(agora.getMonth() + 1).padStart(2, '0')}`;
    const cnpjLimpo = cnpj.replace(/\D/g, '').padStart(14, '0');
    const mod = '55';
    const seriePad = serie.padStart(3, '0');
    const nNFPad = String(numero).padStart(9, '0');
    const tpEmis = '1';
    const cNF = String(Math.floor(10000000 + Math.random() * 90000000));
    const base43 = `${cUF}${aamm}${cnpjLimpo}${mod}${seriePad}${nNFPad}${tpEmis}${cNF}`;
    const dv = Math.floor(Math.random() * 10);
    return `${base43}${dv}`;
  }
}
