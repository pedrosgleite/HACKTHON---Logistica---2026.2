export interface ItemCalculado {
  codigoProduto: string;
  descricao: string;
  ncm: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  lote: string;
  dataColheita: Date;
  dataValidade: Date;
  temperaturaIdealC: number;
  pesoLiquidoKg: number;
  pesoBrutoKg: number;
}

interface Produto {
  codigo: string;
  descricao: string;
  ncm: string;
  unidade: string;
  valorMinimo: number;
  valorMaximo: number;
  pesoUnidadeKg: number;
  temperaturaIdealC: number;
}

interface Parceiro {
  cnpj: string;
  razaoSocial: string;
}

interface Transportadora {
  cnpj: string;
  razaoSocial: string;
  uf: string;
}

const produtos: Produto[] = [
  {
    codigo: 'HORT-001',
    descricao: 'Tomate selecionado',
    ncm: '07020000',
    unidade: 'CX',
    valorMinimo: 35,
    valorMaximo: 75,
    pesoUnidadeKg: 20,
    temperaturaIdealC: 12,
  },
  {
    codigo: 'HORT-002',
    descricao: 'Cenoura fresca',
    ncm: '07061000',
    unidade: 'CX',
    valorMinimo: 25,
    valorMaximo: 55,
    pesoUnidadeKg: 18,
    temperaturaIdealC: 8,
  },
  {
    codigo: 'HORT-003',
    descricao: 'Maca nacional',
    ncm: '08081000',
    unidade: 'CX',
    valorMinimo: 45,
    valorMaximo: 95,
    pesoUnidadeKg: 15,
    temperaturaIdealC: 4,
  },
  {
    codigo: 'HORT-004',
    descricao: 'Pepino fresco',
    ncm: '07070000',
    unidade: 'CX',
    valorMinimo: 22,
    valorMaximo: 48,
    pesoUnidadeKg: 16,
    temperaturaIdealC: 10,
  },
];

const parceiros: Parceiro[] = [
  { cnpj: '00000000000191', razaoSocial: 'Mercado Modelo LTDA' },
  { cnpj: '00000000000272', razaoSocial: 'Distribuidora Exemplo S/A' },
  { cnpj: '00000000000353', razaoSocial: 'Comercial de Alimentos Demo LTDA' },
];

const transportadoras: Transportadora[] = [
  { cnpj: '00000000000434', razaoSocial: 'Transporte Exemplo LTDA', uf: 'SP' },
  { cnpj: '00000000000515', razaoSocial: 'Logistica Modelo S/A', uf: 'MG' },
];

function sortear<T>(itens: T[]): T {
  return itens[Math.floor(Math.random() * itens.length)];
}

function sortearInteiro(minimo: number, maximo: number): number {
  return Math.floor(Math.random() * (maximo - minimo + 1)) + minimo;
}

function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export class FiscalRandomizerHelper {
  static sortearItensNota(_tipoNota: string): {
    itens: ItemCalculado[];
    valorTotalNota: number;
    pesoLiquidoNota: number;
    pesoBrutoNota: number;
  } {
    const quantidadeItens = sortearInteiro(1, 4);
    const itens = Array.from({ length: quantidadeItens }, (_, indice) => {
      const produto = sortear(produtos);
      const quantidade = sortearInteiro(1, 8);
      const valorUnitario = arredondar(
        produto.valorMinimo +
          Math.random() * (produto.valorMaximo - produto.valorMinimo),
      );
      const pesoLiquidoKg = quantidade * produto.pesoUnidadeKg;
      const agora = new Date();
      const dataValidade = new Date(agora);
      dataValidade.setDate(dataValidade.getDate() + 7);

      return {
        codigoProduto: produto.codigo,
        descricao: produto.descricao,
        ncm: produto.ncm,
        unidade: produto.unidade,
        quantidade,
        valorUnitario,
        valorTotal: arredondar(quantidade * valorUnitario),
        lote: `L${agora.toISOString().slice(0, 10).replace(/-/g, '')}-${indice + 1}`,
        dataColheita: new Date(agora),
        dataValidade,
        temperaturaIdealC: produto.temperaturaIdealC,
        pesoLiquidoKg,
        pesoBrutoKg: arredondar(pesoLiquidoKg * 1.05),
      };
    });

    return {
      itens,
      valorTotalNota: arredondar(itens.reduce((total, item) => total + item.valorTotal, 0)),
      pesoLiquidoNota: arredondar(itens.reduce((total, item) => total + item.pesoLiquidoKg, 0)),
      pesoBrutoNota: arredondar(itens.reduce((total, item) => total + item.pesoBrutoKg, 0)),
    };
  }

  static sortearParceiro(_tipoNota: string): Parceiro {
    return sortear(parceiros);
  }

  static sortearTransportadora(modalidadeFrete: '0' | '1'): {
    transportadora: Transportadora;
    placa: string;
  } {
    const transportadora = sortear(transportadoras);
    const placas = modalidadeFrete === '1' ? ['FOB9A88', 'FOB4B21'] : ['CIF4E21', 'CIF8C35'];
    return { transportadora, placa: sortear(placas) };
  }
}
