// Sin NEXT_PUBLIC_API_URL el build de producción usa el backend de producción (Vercel no define la variable);
// en `next dev` nunca se cae a producción: se usa el backend local.
const API_URL = (process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? 'https://invernadero-backend-p4rl.onrender.com' : 'http://localhost:3000')).replace(/\/+$/, '');

export type CurrentReading = { sensor_id: number; dispositivo_id: number; dispositivo: string; zona_id: number | null; codigo: string; magnitud_codigo: string; magnitud: string; unidad: string; valor: number; fecha_hora: string };
export type Alert = { id: string; tipo: string; nivel: string; mensaje: string; valor: number | null; limite: number | null; fechaHora: string; atendida: boolean; zona: { id: number; nombre: string } | null; sensor: { codigo: string; magnitud: { codigo: string; nombre: string; unidad: string } | null } | null };
export type AlertFilters = { atendida?: boolean; nivel?: string; tipo?: string; desde?: string; hasta?: string; cursor?: string; limite?: number };
export type AlertSummary = { pendientes: number; porNivel: { info: number; advertencia: number; critica: number }; porZona: { zonaId: number | null; zona: string | null; total: number }[] };
export type ChartPoint = { periodo: string; valor: number; unidad: string; muestras: number };
export type Session = { token: string; id: number; nombre: string; correo: string; rol: string };
export type Device = { id: number; zona_id: number | null; nombre: string; mac: string; intervalo_seg: number; estado: 'activo' | 'inactivo' | 'mantenimiento'; ultima_conexion: string | null; creado_en: string; editado_en: string | null };
export type Crop = { id: number; nombre: string; creado_en?: string; umbrales?: Threshold[] };
export type Threshold = { variable: string; minimo: number; maximo: number };
export type User = { id: number; nombre: string; correo: string; rol: 'admin' | 'operador' | 'visor'; activo: boolean; creado_en?: string };
export type IrrigationState = { dispositivo_id: number; actuador_id: number; nombre: string; estado: string; comandos_pendientes: number; ultimo_comando: IrrigationCommand | null; duracion_max_seg?: number; caducidad_seg?: number };
export type CommandState = 'pendiente' | 'enviado' | 'confirmado' | 'fallido';
export type IrrigationCommand = { id: string; dispositivo_id: number; actuador_id: number; accion: 'encender' | 'apagar'; duracion_seg: number | null; origen: string; estado: CommandState; usuario_id: number | null; creado_en: string; confirmado_en: string | null };

export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
  });
  const body = response.status === 204 ? null : await response.json().catch(() => null) as { message?: string | string[] } | null;
  if (!response.ok) throw new ApiError(Array.isArray(body?.message) ? body.message.join('. ') : body?.message ?? 'No se pudo conectar con el backend.', response.status);
  return body as T;
}

function queryString(values: Record<string, string | number | boolean | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') query.set(key, String(value));
  const result = query.toString();
  return result ? `?${result}` : '';
}

export function login(correo: string, password: string) { return request<{ message: string; token: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ correo, password }) }); }
export function getProfile(token: string) { return request<{ usuarioAutenticado: { id: number; nombre: string; correo: string; rol: string } }>('/auth/me', {}, token); }
export function getCurrentReadings(token: string, filters: { dispositivo_id?: number; zona_id?: number } = {}) { return request<CurrentReading[]>(`/mediciones/actual${queryString(filters)}`, {}, token); }
export function getAlerts(token: string, filters: AlertFilters = {}) { return request<{ datos: Alert[]; siguienteCursor: string | null }>(`/alertas${queryString(filters)}`, {}, token); }
export function getAlertSummary(token: string) { return request<AlertSummary>('/alertas/resumen', {}, token); }
export function attendAlert(token: string, id: string) { return request<Alert>(`/alertas/${encodeURIComponent(id)}/atender`, { method: 'PATCH' }, token); }
export function deleteAlert(token: string, id: string) { return request<void>(`/alertas/${encodeURIComponent(id)}`, { method: 'DELETE' }, token); }
export function getChart(token: string, variable: string, start?: string, end?: string, filters: { dispositivo_id?: number; zona_id?: number; intervalo?: 'hora' | 'dia' } = {}) {
  return request<ChartPoint[]>(`/mediciones/grafica${queryString({ variable, intervalo: filters.intervalo ?? 'hora', fecha_inicio: start, fecha_fin: end, dispositivo_id: filters.dispositivo_id, zona_id: filters.zona_id })}`, {}, token);
}
export function getDevices(token: string, zonaId?: number) { return request<Device[]>(`/dispositivos${queryString({ zona_id: zonaId })}`, {}, token); }
export function createDevice(token: string, body: { nombre: string; mac: string; zona_id?: number; intervalo_seg?: number }) { return request<Device & { api_key: string; aviso: string }>('/dispositivos', { method: 'POST', body: JSON.stringify(body) }, token); }
export function updateDevice(token: string, id: number, body: Partial<Pick<Device, 'nombre' | 'mac' | 'zona_id' | 'intervalo_seg' | 'estado'>>) { return request<Device>(`/dispositivos/${id}`, { method: 'PATCH', body: JSON.stringify(body) }, token); }
export function deleteDevice(token: string, id: number) { return request<void>(`/dispositivos/${id}`, { method: 'DELETE' }, token); }
export function assignCrop(token: string, deviceId: number, cropId: number | null) { return request<{ dispositivo_id: number; zona_id: number; cultivo_id: number | null }>(`/dispositivos/${deviceId}/cultivo`, { method: 'PATCH', body: JSON.stringify({ cultivo_id: cropId }) }, token); }
export function getCrops(token: string) { return request<Crop[]>('/cultivos', {}, token); }
export function getCrop(token: string, id: number) { return request<Crop>(`/cultivos/${id}`, {}, token); }
export function createCrop(token: string, nombre: string) { return request<Crop>('/cultivos', { method: 'POST', body: JSON.stringify({ nombre }) }, token); }
export function updateCrop(token: string, id: number, nombre: string) { return request<Crop>(`/cultivos/${id}`, { method: 'PATCH', body: JSON.stringify({ nombre }) }, token); }
export function deleteCrop(token: string, id: number) { return request<void>(`/cultivos/${id}`, { method: 'DELETE' }, token); }
export function getThresholds(token: string, cropId: number) { return request<Threshold[]>(`/cultivos/${cropId}/umbrales`, {}, token); }
export function setThresholds(token: string, cropId: number, umbrales: Threshold[]) { return request<Threshold[]>(`/cultivos/${cropId}/umbrales`, { method: 'PUT', body: JSON.stringify({ umbrales }) }, token); }
export function getUsers(token: string) { return request<User[]>('/usuarios', {}, token); }
export function createUser(token: string, body: { nombre: string; correo: string; password_hash: string; rol: User['rol'] }) { return request<User>('/usuarios', { method: 'POST', body: JSON.stringify(body) }, token); }
export function updateUser(token: string, id: number, body: Partial<{ nombre: string; correo: string; password_hash: string; rol: User['rol']; activo: boolean }>) { return request<User>(`/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify(body) }, token); }
export function deleteUser(token: string, id: number) { return request<void>(`/usuarios/${id}`, { method: 'DELETE' }, token); }
export function getIrrigationState(token: string, deviceId: number) { return request<IrrigationState>(`/riego/estado${queryString({ dispositivo_id: deviceId })}`, {}, token); }
export function getIrrigationHistory(token: string, deviceId?: number) { return request<IrrigationCommand[]>(`/riego/historial${queryString({ dispositivo_id: deviceId, limite: 50 })}`, {}, token); }
export function sendIrrigationCommand(token: string, action: 'encender' | 'apagar', deviceId: number, duration?: number) {
  return request<IrrigationCommand>(`/riego/${action}`, { method: 'POST', body: JSON.stringify({ dispositivo_id: deviceId, ...(action === 'encender' && duration ? { duracion_seg: duration } : {}) }) }, token);
}

export async function streamAlertEvents(token: string, onEvent: (type: string, alertId?: string) => void, signal: AbortSignal) {
  const response = await fetch(`${API_URL}/alertas/stream`, { headers: { Accept: 'text/event-stream', Authorization: `Bearer ${token}` }, signal });
  if (!response.ok || !response.body) throw new ApiError('No se pudo iniciar el flujo de alertas.', response.status);
  const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/); buffer = frames.pop() ?? '';
      for (const frame of frames) {
        const type = frame.match(/^event:\s*(.+)$/m)?.[1]?.trim() ?? 'message';
        const rawData = frame.match(/^data:\s*(.+)$/m)?.[1];
        let alertId: string | undefined;
        if (rawData) try { alertId = (JSON.parse(rawData) as { alertaId?: string }).alertaId; } catch { /* Ignora paquetes de latido */ }
        onEvent(type, alertId);
      }
    }
  } finally { reader.releaseLock(); }
}
