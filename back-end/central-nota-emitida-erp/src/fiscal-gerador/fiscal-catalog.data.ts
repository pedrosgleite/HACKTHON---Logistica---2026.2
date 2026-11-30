export interface ProdutoHortifruti {
  codigo: string;
  descricao: string;
  ncm: string;
  unidade: 'CX' | 'SC' | 'BD' | 'KG';
  pesoLiquidoKg: number;
  pesoBrutoKg: number; // Inclui tara da caixa plástica/papelão
  precoUnitarioMin: number;
  precoUnitarioMax: number;
  validadeDias: number; // Perecibilidade real pós-colheita
  temperaturaIdealC: string;
  categoria: 'FRUTA' | 'LEGUME' | 'FOLHOSA' | 'GRANJA' | 'INSUMO';
}

export interface ParceiroComercial {
  cnpj: string;
  ie: string;
  razaoSocial: string;
  logradouro: string;
  municipio: string;
  uf: string;
  cep: string;
}

export interface TransportadoraFrota {
  cnpj: string;
  razaoSocial: string;
  uf: string;
  placas: string[];
  tipoVeiculo: 'BAU_FRIGORIFICO' | 'BAU_ISOTERMICO' | 'CARROCERIA_LONADA';
}

export const CATALOGO_PRODUTOS_HF: ProdutoHortifruti[] = [
  {
    codigo: 'HF-TOM-001',
    descricao: 'TOMATE ITALIANO EXTRA AA CX 20KG',
    ncm: '07020000',
    unidade: 'CX',
    pesoLiquidoKg: 20.0,
    pesoBrutoKg: 21.4,
    precoUnitarioMin: 72.0,
    precoUnitarioMax: 115.0,
    validadeDias: 10,
    temperaturaIdealC: '10°C a 12°C',
    categoria: 'LEGUME',
  },
  {
    codigo: 'HF-BAN-002',
    descricao: 'BANANA NANICA CLIMATIZADA PRIMEIRA CX 18KG',
    ncm: '08039000',
    unidade: 'CX',
    pesoLiquidoKg: 18.0,
    pesoBrutoKg: 19.2,
    precoUnitarioMin: 48.0,
    precoUnitarioMax: 68.0,
    validadeDias: 8,
    temperaturaIdealC: '13°C a 15°C',
    categoria: 'FRUTA',
  },
  {
    codigo: 'HF-BAT-003',
    descricao: 'BATATA AGATA ESPECIAL LAVADA SC 25KG',
    ncm: '07019000',
    unidade: 'SC',
    pesoLiquidoKg: 25.0,
    pesoBrutoKg: 25.2,
    precoUnitarioMin: 65.0,
    precoUnitarioMax: 110.0,
    validadeDias: 25,
    temperaturaIdealC: '15°C a 18°C',
    categoria: 'LEGUME',
  },
  {
    codigo: 'HF-ALF-004',
    descricao: 'ALFACE AMERICANA HIDROPONICA ENGRADADO 12UN',
    ncm: '07051100',
    unidade: 'CX',
    pesoLiquidoKg: 6.0,
    pesoBrutoKg: 7.5,
    precoUnitarioMin: 28.0,
    precoUnitarioMax: 42.0,
    validadeDias: 5,
    temperaturaIdealC: '2°C a 4°C',
    categoria: 'FOLHOSA',
  },
  {
    codigo: 'HF-MOR-005',
    descricao: 'MORANGO SAN ANDREAS BANDEJA 4X250G CX 1KG',
    ncm: '08101000',
    unidade: 'CX',
    pesoLiquidoKg: 1.0,
    pesoBrutoKg: 1.35,
    precoUnitarioMin: 16.0,
    precoUnitarioMax: 29.0,
    validadeDias: 4,
    temperaturaIdealC: '1°C a 3°C',
    categoria: 'FRUTA',
  },
  {
    codigo: 'HF-MAM-006',
    descricao: 'MAMAO PAPAYA EXPORTACAO TIPO 16 CX 8KG',
    ncm: '08072000',
    unidade: 'CX',
    pesoLiquidoKg: 8.0,
    pesoBrutoKg: 8.9,
    precoUnitarioMin: 34.0,
    precoUnitarioMax: 54.0,
    validadeDias: 9,
    temperaturaIdealC: '8°C a 10°C',
    categoria: 'FRUTA',
  },
  {
    codigo: 'HF-CEB-007',
    descricao: 'CEBOLA AMARELA NACIONAL CX 03 SC 20KG',
    ncm: '07031019',
    unidade: 'SC',
    pesoLiquidoKg: 20.0,
    pesoBrutoKg: 20.15,
    precoUnitarioMin: 45.0,
    precoUnitarioMax: 82.0,
    validadeDias: 30,
    temperaturaIdealC: '18°C a 22°C',
    categoria: 'LEGUME',
  },
  {
    codigo: 'HF-UVA-008',
    descricao: 'UVA VITORIA SEM SEMENTE CUMB 10X500G CX 5KG',
    ncm: '08061000',
    unidade: 'CX',
    pesoLiquidoKg: 5.0,
    pesoBrutoKg: 5.8,
    precoUnitarioMin: 44.0,
    precoUnitarioMax: 69.0,
    validadeDias: 14,
    temperaturaIdealC: '1°C a 2°C',
    categoria: 'FRUTA',
  },
  {
    codigo: 'HG-OVO-009',
    descricao: 'OVO BRANCO GRANDE TIPO 1 CX 30 DUZIAS',
    ncm: '04072100',
    unidade: 'CX',
    pesoLiquidoKg: 21.6,
    pesoBrutoKg: 23.1,
    precoUnitarioMin: 145.0,
    precoUnitarioMax: 198.0,
    validadeDias: 21,
    temperaturaIdealC: '12°C a 16°C',
    categoria: 'GRANJA',
  },
  {
    codigo: 'HF-CEN-010',
    descricao: 'CENOURA NANTES CLASSIFICADA AAA CX 20KG',
    ncm: '07061000',
    unidade: 'CX',
    pesoLiquidoKg: 20.0,
    pesoBrutoKg: 21.3,
    precoUnitarioMin: 38.0,
    precoUnitarioMax: 64.0,
    validadeDias: 15,
    temperaturaIdealC: '2°C a 5°C',
    categoria: 'LEGUME',
  },
];

// Usado especificamente quando o ERPSummer sortear NOTA_COMPRA_MP
export const CATALOGO_MATERIA_PRIMA: ProdutoHortifruti[] = [
  {
    codigo: 'MP-CX-101',
    descricao: 'CAIXA PAPELAO ONDULADO HORTIFRUTI 20KG (FARDO 25UN)',
    ncm: '48191000',
    unidade: 'CX',
    pesoLiquidoKg: 14.5,
    pesoBrutoKg: 14.5,
    precoUnitarioMin: 85.0,
    precoUnitarioMax: 112.0,
    validadeDias: 365,
    temperaturaIdealC: 'AMBIENTE',
    categoria: 'INSUMO',
  },
  {
    codigo: 'MP-FIL-102',
    descricao: 'FILME STRETCH PALETIZACAO 500MM X 25MICRAS',
    ncm: '39201099',
    unidade: 'CX',
    pesoLiquidoKg: 12.0,
    pesoBrutoKg: 12.8,
    precoUnitarioMin: 190.0,
    precoUnitarioMax: 240.0,
    validadeDias: 730,
    temperaturaIdealC: 'AMBIENTE',
    categoria: 'INSUMO',
  },
  {
    codigo: 'MP-ETQ-103',
    descricao: 'ROLO ETIQUETA TERMICA RASTREABILIDADE 100X50MM',
    ncm: '48211000',
    unidade: 'CX',
    pesoLiquidoKg: 4.2,
    pesoBrutoKg: 4.5,
    precoUnitarioMin: 95.0,
    precoUnitarioMax: 130.0,
    validadeDias: 365,
    temperaturaIdealC: 'AMBIENTE',
    categoria: 'INSUMO',
  },
];

export const CLIENTES_DESTINATARIOS: ParceiroComercial[] = [
  {
    cnpj: '45987123000144',
    ie: '244891203118',
    razaoSocial: 'REDE SUPERMERCADOS VALE VERDE LTDA',
    logradouro: 'AV DAS AMOREIRAS 3450 - DISTRITO INDUSTRIAL',
    municipio: 'CAMPINAS',
    uf: 'SP',
    cep: '13050080',
  },
  {
    cnpj: '71234890000155',
    ie: '114552908112',
    razaoSocial: 'HIPERMERCADO BOM PRECO PAULISTA S/A',
    logradouro: 'ROD RAPOSO TAVARES KM 24 - CD LOGISTICO',
    municipio: 'COTIA',
    uf: 'SP',
    cep: '06709015',
  },
  {
    cnpj: '33445566000188',
    ie: '688123987110',
    razaoSocial: 'SACOLAO E HORTIFRUTI SERRA DA MANTIQUEIRA LTDA',
    logradouro: 'RUA XV DE NOVEMBRO 890 - CENTRO',
    municipio: 'TAUBATE',
    uf: 'SP',
    cep: '12010000',
  },
  {
    cnpj: '19876543000122',
    ie: '0019982340056',
    razaoSocial: 'ATACADAO DO CAMPO SUL DE MINAS LTDA',
    logradouro: 'AV PERIMETRAL OESTE 1200 - GALPAO 04',
    municipio: 'POUSO ALEGRE',
    uf: 'MG',
    cep: '37550000',
  },
  {
    cnpj: '82910345000171',
    ie: '9041128834',
    razaoSocial: 'CENTRAL DE ABASTECIMENTO E VAREJO PARANAENSE LTDA',
    logradouro: 'BR 116 KM 111 - CEASA BOX 42',
    municipio: 'CURITIBA',
    uf: 'PR',
    cep: '81690901',
  },
];

export const FORNECEDORES_PRODUTORES: ParceiroComercial[] = [
  {
    cnpj: '55123987000110',
    ie: '452009182114',
    razaoSocial: 'COOPERATIVA AGRICOLA FAZENDA BOA VISTA',
    logradouro: 'ESTRADA MUNICIPAL MOGI-BERTIOGA KM 18',
    municipio: 'MOGI DAS CRUZES',
    uf: 'SP',
    cep: '08700970',
  },
  {
    cnpj: '64789123000199',
    ie: '0028817260011',
    razaoSocial: 'AGROPECUARIA VALE DO RIO VERDE S/A',
    logradouro: 'RODOVIA BR 381 KM 740 - ZONA RURAL',
    municipio: 'TRES CORACOES',
    uf: 'MG',
    cep: '37410000',
  },
];

export const TRANSPORTADORAS_FROTA: TransportadoraFrota[] = [
  {
    cnpj: '12345678000199', // Própria (usada em CIF / NOTA_ENTREGA)
    razaoSocial: 'FROTA PROPRIA REFRIGERADA HORTIFRUTI',
    uf: 'SP',
    placas: ['CIF4E21', 'CIF8A19', 'CIF2J90', 'CIF7B44'],
    tipoVeiculo: 'BAU_FRIGORIFICO',
  },
  {
    cnpj: '98765432000110',
    razaoSocial: 'TRANSFRIO LOGISTICA DE PERECIVEIS LTDA',
    uf: 'SP',
    placas: ['FOB9A88', 'FOB3D12', 'RTA4E21'],
    tipoVeiculo: 'BAU_FRIGORIFICO',
  },
  {
    cnpj: '27654321000166',
    razaoSocial: 'EXPRESSO GELO & CARGA TRANSPORTES S/A',
    uf: 'MG',
    placas: ['QWE5F67', 'MNO1H34'],
    tipoVeiculo: 'BAU_ISOTERMICO',
  },
  {
    cnpj: '41239876000133',
    razaoSocial: 'RODOVIARIO VERDE CAMPO CARGAS LTDA',
    uf: 'PR',
    placas: ['BCX9K11', 'ASD2L55'],
    tipoVeiculo: 'CARROCERIA_LONADA',
  },
];