export const sensors = [
  { id: 'soil', label: 'Humedad del suelo', value: '32', unit: '%', status: '↓ Bajo el mínimo de prueba', description: '% normalizado del sensor', warning: true },
  { id: 'temperature', label: 'Temperatura del aire', value: '24.6', unit: '°C', status: '✓ En rango de prueba', description: 'Temperatura en °C', warning: false },
  { id: 'humidity', label: 'Humedad del aire', value: '68', unit: '%', status: '✓ En rango de prueba', description: '% de humedad relativa', warning: false },
  { id: 'light', label: 'Iluminación', value: '8,420', unit: 'lx', status: 'Rango sin configurar', description: 'Iluminación en lux', warning: false },
] as const;
export type SensorId = typeof sensors[number]['id'];
export type Reading = { time: string; soil: number | null; temperature: number | null; humidity: number | null; light: number | null };
// Horas locales de Ciudad de México. No se consultan servicios externos.
export const readings: Reading[] = Array.from({ length: 361 }, (_, i) => {
  const time = `2026-10-23T${String(6 + Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`;
  const missing = i >= 240 && i < 270;
  const soil = i >= 358 ? 392 - i : Math.round(88 - i * 0.15 + Math.sin(i / 24) * 4);
  return { time, soil: missing ? null : soil, temperature: missing ? null : Math.round((23 + i / 225 + Math.sin(i / 40) * 0.5) * 10) / 10, humidity: missing ? null : Math.round(73 - i / 72 + Math.sin(i / 30) * 2), light: missing ? null : Math.round(4200 + i * 11.72 + Math.sin(i / 20) * 150) };
});
export const defaultQuery = { sensor: 'soil' as SensorId, from: '2026-10-23T06:00', to: '2026-10-23T12:00' };
