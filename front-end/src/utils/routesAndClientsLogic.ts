import type {
  ClientCategory,
  CreateMapClientPayload,
  CreateSavedRoutePayload,
} from '../types/logistics.ts';

export const CLIENT_CATEGORY_LABELS: Record<ClientCategory, string> = {
  ceasa_atacado: 'CEASA / Atacado',
  supermercado: 'Rede de Supermercados',
  hortifruti: 'Sacolão / Hortifruti',
  produtor_rural: 'Produtor Rural',
  distribuidor: 'Distribuidor Regional',
};

export const ROUTE_COLOR_PALETTE = [
  '#36CFFF',
  '#22C55E',
  '#F59E0B',
  '#A78BFA',
  '#FB7185',
  '#38BDF8',
] as const;

export function normalizeBrazilianCep(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 8);
}

export function isValidBrazilianCep(raw: string): boolean {
  return /^\d{8}$/.test(normalizeBrazilianCep(raw));
}

export function formatCepDisplay(raw: string): string {
  const digits = normalizeBrazilianCep(raw);
  if (digits.length !== 8) return raw.trim();
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function isValidCoordinatePair(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function formatDrivingDuration(totalMinutes: number): string {
  const mins = Math.max(1, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} min`;
  return `${h}h ${String(m).padStart(2, '0')}min`;
}

const VALID_CATEGORIES: ClientCategory[] = [
  'ceasa_atacado',
  'supermercado',
  'hortifruti',
  'produtor_rural',
  'distribuidor',
];

export function validateMapClientPayload(
  input: Partial<CreateMapClientPayload>,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if ((input.name ?? '').trim().length < 2) {
    errors.name = 'Informe o nome do cliente ou unidade (mín. 2 caracteres).';
  }

  if (!input.category || !VALID_CATEGORIES.includes(input.category)) {
    errors.category = 'Selecione a categoria do cliente.';
  }

  if (input.locationMode === 'cep' && !isValidBrazilianCep(input.cep ?? '')) {
    errors.cep = 'Informe um CEP brasileiro válido com 8 dígitos (ex.: 25953-000).';
  }

  const lat = Number(input.lat);
  const lng = Number(input.lng);
  if (!isValidCoordinatePair(lat, lng)) {
    errors.coordinates =
      'Informe latitude (-90 a 90) e longitude (-180 a 180) válidas ou busque pelo CEP.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateCreateRoutePayload(
  input: Partial<CreateSavedRoutePayload>,
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if ((input.name ?? '').trim().length < 3) {
    errors.name = 'Dê um nome para a rota (mín. 3 caracteres).';
  }

  if (
    !input.start ||
    !isValidCoordinatePair(Number(input.start.lat), Number(input.start.lng))
  ) {
    errors.start = 'Informe um ponto inicial válido (latitude e longitude).';
  }

  if (
    !input.end ||
    !isValidCoordinatePair(Number(input.end.lat), Number(input.end.lng))
  ) {
    errors.end = 'Informe um ponto final válido (latitude e longitude).';
  }

  if (
    input.start &&
    input.end &&
    Math.abs(Number(input.start.lat) - Number(input.end.lat)) < 0.0005 &&
    Math.abs(Number(input.start.lng) - Number(input.end.lng)) < 0.0005
  ) {
    errors.end = 'O ponto final precisa ser diferente do ponto inicial.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
