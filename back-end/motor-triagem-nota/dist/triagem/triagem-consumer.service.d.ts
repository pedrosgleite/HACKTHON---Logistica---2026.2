import { OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
interface NotaPendenteDto {
    id: string;
    erp: {
        codigo: string;
    };
    numeroNota: number;
    chaveAcesso: string;
    valorTotal: number | string;
    dataEmissao: string;
}
export declare class TriagemConsumerService implements OnApplicationBootstrap {
    private readonly configService;
    private readonly prisma;
    private readonly logger;
    private readonly baseUrl;
    private cicloEmExecucao;
    private enriquecimentoEmExecucao;
    private filaVaziaLogada;
    private readonly parser;
    private readonly CNPJ_RAIZ_GRUPO;
    constructor(configService: ConfigService, prisma: PrismaService);
    onApplicationBootstrap(): void;
    executarCicloDeTriagem(): Promise<void>;
    enriquecerNotasLegadas(): Promise<void>;
    processarNotaViaApi(resumo: NotaPendenteDto): Promise<void>;
    private extrairItensNota;
    private classificarTransporte;
    private confirmarConsumoNaCentral;
}
export {};
