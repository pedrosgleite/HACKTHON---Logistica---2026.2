import '../src/load-env';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const erpsDemonstracao = [
  {
    codigo: 'ERP_PLANNER',
    nome: 'ERP Planner de demonstração',
    cnpjPadrao: '12345678000195',
    razaoSocialPadrao: 'Empresa Planner de Demonstração',
    tipoNota: {
      codigoTipo: 'VENDA_PADRAO',
      naturezaOperacao: 'Venda de mercadorias',
      cfop: '5102',
    },
  },
  {
    codigo: 'ERP_SUMMER',
    nome: 'ERP Summer de demonstração',
    cnpjPadrao: '98765432000198',
    razaoSocialPadrao: 'Empresa Summer de Demonstração',
    tipoNota: {
      codigoTipo: 'VENDA_PADRAO',
      naturezaOperacao: 'Venda de mercadorias',
      cfop: '5102',
    },
  },
];

function obterIntervaloSegundos(): number {
  const raw = process.env.DEMO_NOTA_INTERVALO_SEGUNDOS ?? '60';
  const intervalo = Number(raw);

  if (!Number.isInteger(intervalo) || intervalo < 1) {
    throw new Error(
      'DEMO_NOTA_INTERVALO_SEGUNDOS deve ser um inteiro maior que zero.',
    );
  }

  return intervalo;
}

async function seed() {
  const intervaloSegundos = obterIntervaloSegundos();

  for (const configuracao of erpsDemonstracao) {
    const erp = await prisma.erpIntegrado.upsert({
      where: { codigo: configuracao.codigo },
      create: {
        codigo: configuracao.codigo,
        nome: configuracao.nome,
        cnpjPadrao: configuracao.cnpjPadrao,
        razaoSocialPadrao: configuracao.razaoSocialPadrao,
        intervaloSegundos,
        ativo: true,
      },
      update: {},
    });

    await prisma.erpTipoNotaConfig.upsert({
      where: {
        erpId_codigoTipo: {
          erpId: erp.id,
          codigoTipo: configuracao.tipoNota.codigoTipo,
        },
      },
      create: {
        erpId: erp.id,
        ...configuracao.tipoNota,
        ativo: true,
      },
      update: {},
    });

    console.log(
      `[seed] ${configuracao.codigo} configurado (${intervaloSegundos}s).`,
    );
  }
}

async function executarSeed() {
  try {
    await seed();
  } catch (error) {
    console.error('[seed] Falha ao configurar os ERPs de demonstração:', error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void executarSeed();
