import registry from '../shared/e_numbers.json';

export function lookupENumber(value: string) {
  const normalized = value.trim().toUpperCase().replace(/\s+/g, '');
  return registry.find((entry) =>
    normalized === entry.code
    || normalized === entry.code.replace('E', 'INS')
    || normalized === entry.code.replace('E', ''),
  ) || null;
}
