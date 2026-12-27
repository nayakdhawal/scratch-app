const UNITS: Record<string, { base: string; factor: number }> = {
  // Length → metres
  km: { base: 'length', factor: 1000 }, kilometer: { base: 'length', factor: 1000 },
  kilometers: { base: 'length', factor: 1000 }, kilometre: { base: 'length', factor: 1000 },
  kilometres: { base: 'length', factor: 1000 }, m: { base: 'length', factor: 1 },
  meter: { base: 'length', factor: 1 }, meters: { base: 'length', factor: 1 },
  metre: { base: 'length', factor: 1 }, metres: { base: 'length', factor: 1 },
  cm: { base: 'length', factor: 0.01 }, centimeter: { base: 'length', factor: 0.01 },
  centimeters: { base: 'length', factor: 0.01 }, mm: { base: 'length', factor: 0.001 },
  millimeter: { base: 'length', factor: 0.001 }, millimeters: { base: 'length', factor: 0.001 },
  mile: { base: 'length', factor: 1609.344 }, miles: { base: 'length', factor: 1609.344 },
  mi: { base: 'length', factor: 1609.344 }, yard: { base: 'length', factor: 0.9144 },
  yards: { base: 'length', factor: 0.9144 }, yd: { base: 'length', factor: 0.9144 },
  foot: { base: 'length', factor: 0.3048 }, feet: { base: 'length', factor: 0.3048 },
  ft: { base: 'length', factor: 0.3048 }, inch: { base: 'length', factor: 0.0254 },
  inches: { base: 'length', factor: 0.0254 }, in: { base: 'length', factor: 0.0254 },
  nm: { base: 'length', factor: 1852 },
  // Weight → kg
  kg: { base: 'weight', factor: 1 }, kilogram: { base: 'weight', factor: 1 },
  kilograms: { base: 'weight', factor: 1 }, g: { base: 'weight', factor: 0.001 },
  gram: { base: 'weight', factor: 0.001 }, grams: { base: 'weight', factor: 0.001 },
  mg: { base: 'weight', factor: 0.000001 }, milligram: { base: 'weight', factor: 0.000001 },
  milligrams: { base: 'weight', factor: 0.000001 }, lb: { base: 'weight', factor: 0.453592 },
  lbs: { base: 'weight', factor: 0.453592 }, pound: { base: 'weight', factor: 0.453592 },
  pounds: { base: 'weight', factor: 0.453592 }, oz: { base: 'weight', factor: 0.0283495 },
  ounce: { base: 'weight', factor: 0.0283495 }, ounces: { base: 'weight', factor: 0.0283495 },
  t: { base: 'weight', factor: 1000 }, ton: { base: 'weight', factor: 1000 },
  tons: { base: 'weight', factor: 1000 }, tonne: { base: 'weight', factor: 1000 },
  tonnes: { base: 'weight', factor: 1000 },
  // Volume → litres
  l: { base: 'volume', factor: 1 }, liter: { base: 'volume', factor: 1 },
  liters: { base: 'volume', factor: 1 }, litre: { base: 'volume', factor: 1 },
  litres: { base: 'volume', factor: 1 }, ml: { base: 'volume', factor: 0.001 },
  milliliter: { base: 'volume', factor: 0.001 }, milliliters: { base: 'volume', factor: 0.001 },
  gallon: { base: 'volume', factor: 3.78541 }, gallons: { base: 'volume', factor: 3.78541 },
  gal: { base: 'volume', factor: 3.78541 }, pint: { base: 'volume', factor: 0.473176 },
  pints: { base: 'volume', factor: 0.473176 }, pt: { base: 'volume', factor: 0.473176 },
  cup: { base: 'volume', factor: 0.236588 }, cups: { base: 'volume', factor: 0.236588 },
  floz: { base: 'volume', factor: 0.0295735 },
  // Area → m²
  sqm: { base: 'area', factor: 1 }, sqkm: { base: 'area', factor: 1e6 },
  sqft: { base: 'area', factor: 0.092903 }, sqmi: { base: 'area', factor: 2589988 },
  acre: { base: 'area', factor: 4046.86 }, acres: { base: 'area', factor: 4046.86 },
  hectare: { base: 'area', factor: 10000 }, hectares: { base: 'area', factor: 10000 },
  ha: { base: 'area', factor: 10000 },
  // Speed → m/s
  kmh: { base: 'speed', factor: 1 / 3.6 }, kph: { base: 'speed', factor: 1 / 3.6 },
  mph: { base: 'speed', factor: 0.44704 }, knot: { base: 'speed', factor: 0.514444 },
  knots: { base: 'speed', factor: 0.514444 }, ms: { base: 'speed', factor: 1 },
  // Data → bytes
  b: { base: 'data', factor: 1 }, byte: { base: 'data', factor: 1 },
  bytes: { base: 'data', factor: 1 }, kb: { base: 'data', factor: 1024 },
  mb: { base: 'data', factor: 1024 ** 2 }, gb: { base: 'data', factor: 1024 ** 3 },
  tb: { base: 'data', factor: 1024 ** 4 },
};

function convertTemp(value: number, from: string, to: string): number | null {
  const f = from.toLowerCase().replace(/°/g, '').replace('degrees', '').trim();
  const t = to.toLowerCase().replace(/°/g, '').replace('degrees', '').trim();
  let celsius: number;
  if (f === 'c' || f === 'celsius' || f === 'centigrade') celsius = value;
  else if (f === 'f' || f === 'fahrenheit') celsius = (value - 32) * 5 / 9;
  else if (f === 'k' || f === 'kelvin') celsius = value - 273.15;
  else return null;
  if (t === 'c' || t === 'celsius' || t === 'centigrade') return celsius;
  if (t === 'f' || t === 'fahrenheit') return celsius * 9 / 5 + 32;
  if (t === 'k' || t === 'kelvin') return celsius + 273.15;
  return null;
}

const TEMP_RE = /^(?:convert\s+)?([\d,\.]+)\s*°?\s*(c|f|k|celsius|fahrenheit|kelvin|centigrade)\s+(?:in|to)\s+°?\s*(c|f|k|celsius|fahrenheit|kelvin|centigrade)$/i;
const UNIT_RE  = /^(?:convert\s+)?([\d,\.]+)\s*([a-z²/]+)\s+(?:in|to)\s+([a-z²/]+)$/i;

export function parseUnitConversion(line: string): { result: number; label: string } | null {
  const s = line.trim();
  const tm = s.match(TEMP_RE);
  if (tm) {
    const val = parseFloat(tm[1].replace(/,/g, ''));
    const result = convertTemp(val, tm[2], tm[3]);
    if (result !== null) return { result, label: tm[3].toLowerCase().replace(/^\w/, c => c.toUpperCase()) };
  }
  const um = s.match(UNIT_RE);
  if (!um) return null;
  const val = parseFloat(um[1].replace(/,/g, ''));
  const from = UNITS[um[2].toLowerCase()];
  const to   = UNITS[um[3].toLowerCase()];
  if (!from || !to || from.base !== to.base) return null;
  return { result: (val * from.factor) / to.factor, label: um[3] };
}
