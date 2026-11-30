import {
  CATALOGO_MATERIA_PRIMA,
  CATALOGO_PRODUTOS_HF,
  CLIENTES_DESTINATARIOS,
  FORNECEDORES_PRODUTORES,
  ParceiroComercial,
  ProdutoHortifruti,
  TRANSPORTADORAS_FROTA,
  TransportadoraFrota,
} from './fiscal-catalog.data';

export interface ItemCalculado {
  codigoProduto: string;
  descricao: string;
  ncm: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  pesoLiquidoTotal: number;
  pesoBrutoTotal: number;
  lote: string;
  dataColheita: Date;
  dataValidade: Date;
  temperaturaIdealC: string;
}

export class FiscalRandomizerHelper {
  private static pickOne<T>(lista: T[]): T {
    return lista[Math.floor(Math.random() * lista.length)];
  }

  private static randomBetween(min: number, max: number): number {
    return Number((Math.random() * (max - min) + min).toFixed(2));
  }

  static sortearParceiro(tipoNota: string): ParceiroComercial {
    if (tipoNota === 'NOTA_COMPRA_MP' || tipoNota === 'NOTA_ENTRADA_MERCADORIA') {
      return this.pickOne(FORNECEDORES_PRODUTORES);
    }
    return this.pickOne(CLIENTES_DESTINATARIOS);
  }

  static sortearTransportadora(modalidadeFrete: '0' | '1'): {
    transportadora: TransportadoraFrota;
    placa: string;
  } {
    // 0 = CIF (usa frota própria index 0), 1 = FOB (sorteia transportadora terceira)
    const transp =
      modalidadeFrete === '0'
        ? TRANSPORTADORAS_FROTA[0]
        : this.pickOne(TRANSPORTADORAS_FROTA.slice(1));

    return {
      transportadora: transp,
      placa: this.pickOne(transp.placas),
    };
  }

  static sortearItensNota(tipoNota: string, dataBase = new Date()): {
    itens: ItemCalculado[];
    valorTotalNota: number;
    pesoLiquidoNota: number;
    pesoBrutoNota: number;
  } {
    const catalogo =
      tipoNota === 'NOTA_COMPRA_MP' ? CATALOGO_MATERIA_PRIMA : CATALOGO_PRODUTOS_HF;

    // Embaralha e pega entre 1 e 4 produtos diferentes para a mesma NF-e
    const qtdItens = Math.floor(Math.random() * 4) + 1;
    const selecionados = [...catalogo]
      .sort(() => 0.5 - Math.random())
      .slice(0, qtdItens);

    const itens: ItemCalculado[] = selecionados.map((prod: ProdutoHortifruti, idx: number) => {
      const quantidade = Math.floor(Math.random() * 65) + 10; // 10 a 75 caixas/sacos
      const valorUnitario = this.randomBetween(prod.precoUnitarioMin, prod.precoUnitarioMax);
      const valorTotal = Number((quantidade * valorUnitario).toFixed(2));

      // Colheita entre hoje e 2 dias atrás
      const dataColheita = new Date(dataBase);
      dataColheita.setDate(dataColheita.getDate() - Math.floor(Math.random() * 3));

      // Validade baseada na perecibilidade real do item
      const dataValidade = new Date(dataColheita);
      dataValidade.setDate(dataValidade.getDate() + prod.validadeDias);

      const yyyymmdd = dataColheita.toISOString().slice(0, 10).replace(/-/g, '');
      const lote = `L${yyyymmdd}-${prod.categoria.slice(0, 3)}${idx + 1}`;

      return {
        codigoProduto: prod.codigo,
        descricao: prod.descricao,
        ncm: prod.ncm,
        unidade: prod.unidade,
        quantidade,
        valorUnitario,
        valorTotal,
        pesoLiquidoTotal: Number((quantidade * prod.pesoLiquidoKg).toFixed(3)),
        pesoBrutoTotal: Number((quantidade * prod.pesoBrutoKg).toFixed(3)),
        lote,
        dataColheita,
        dataValidade,
        temperaturaIdealC: prod.temperaturaIdealC,
      };
    });

    const valorTotalNota = Number(
      itens.reduce((acc, item) => acc + item.valorTotal, 0).toFixed(2),
    );
    const pesoLiquidoNota = Number(
      itens.reduce((acc, item) => acc + item.pesoLiquidoTotal, 0).toFixed(3),
    );
    const pesoBrutoNota = Number(
      itens.reduce((acc, item) => acc + item.pesoBrutoTotal, 0).toFixed(3),
    );

    return { itens, valorTotalNota, pesoLiquidoNota, pesoBrutoNota };
  }
}