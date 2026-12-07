'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, assignCrop, createCrop, createDevice, createUser, deleteCrop, deleteDevice, deleteUser, getCrops, getDevices, getIrrigationHistory, getIrrigationState, getThresholds, getUsers, sendIrrigationCommand, setThresholds, updateCrop, updateDevice, updateUser, type CommandState, type Crop, type Device, type IrrigationCommand, type IrrigationState, type Threshold, type User } from '@/lib/invernadero-api';

type Section = 'cultivos' | 'dispositivos' | 'usuarios' | 'riego';
type Notice = { kind: 'ok' | 'error'; text: string } | null;
type ThresholdDraft = { variable: string; minimo: string; maximo: string };
const MAGNITUDES = [
  { code: 'hum_suelo', label: 'Humedad del suelo (%)', min: 0, max: 100 },
  { code: 'hum_aire', label: 'Humedad del aire (%)', min: 0, max: 100 },
  { code: 'temp_aire', label: 'Temperatura del aire (°C)', min: -50, max: 100 },
  { code: 'temp_suelo', label: 'Temperatura del suelo (°C)', min: -10, max: 70 },
  { code: 'luz', label: 'Iluminación (lux)', min: 0, max: 200000 },
];

export function Management({ token, role }: { token: string; role: string }) {
  const [section, setSection] = useState<Section>('cultivos');
  const sections: { id: Section; label: string; roles: string[] }[] = [
    { id: 'cultivos', label: 'Cultivos y umbrales', roles: ['admin', 'operador'] },
    { id: 'dispositivos', label: 'Dispositivos', roles: ['admin', 'operador'] },
    { id: 'riego', label: 'Riego', roles: ['admin', 'operador'] },
    { id: 'usuarios', label: 'Usuarios', roles: ['admin'] },
  ];
  const visible = sections.filter(item => item.roles.includes(role));
  return <><div className="page-heading"><h1>Gestión del invernadero.</h1><p>Configura cultivos, equipos, cuentas y riego con los permisos de tu rol.</p></div><div className="management-tabs" role="tablist" aria-label="Secciones de gestión">{visible.map(item => <button key={item.id} role="tab" aria-selected={section === item.id} className={section === item.id ? 'management-tab active' : 'management-tab'} onClick={() => setSection(item.id)}>{item.label}</button>)}</div>{section === 'cultivos' ? <Crops token={token} /> : section === 'dispositivos' ? <Devices token={token} role={role} /> : section === 'riego' ? <Irrigation token={token} /> : role === 'admin' ? <Users token={token} /> : null}</>;
}

function NoticeLine({ notice }: { notice: Notice }) { return notice ? <p className={notice.kind === 'ok' ? 'success-note' : 'connection-error'} role={notice.kind === 'ok' ? 'status' : 'alert'}>{notice.text}</p> : null; }

function Crops({ token }: { token: string }) {
  const [crops, setCrops] = useState<Crop[]>([]); const [selectedId, setSelectedId] = useState(''); const [name, setName] = useState(''); const [notice, setNotice] = useState<Notice>(null); const [thresholds, setThresholdsState] = useState<ThresholdDraft[]>([]); const [loading, setLoading] = useState(false);
  const refresh = useCallback(async () => { try { const list = await getCrops(token); setCrops(list); setSelectedId(current => current && list.some(item => String(item.id) === current) ? current : String(list[0]?.id ?? '')); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudieron cargar los cultivos.' }); } }, [token]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { if (!selectedId) { setThresholdsState([]); return; } setLoading(true); getThresholds(token, Number(selectedId)).then(rows => setThresholdsState(rows.map(row => ({ ...row, minimo: String(row.minimo), maximo: String(row.maximo) })))).catch(e => setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudieron cargar los umbrales.' })).finally(() => setLoading(false)); }, [token, selectedId]);
  async function addCrop(event: FormEvent) { event.preventDefault(); try { const created = await createCrop(token, name); setName(''); setNotice({ kind: 'ok', text: `Se creó el cultivo ${created.nombre}.` }); await refresh(); setSelectedId(String(created.id)); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo crear el cultivo.' }); } }
  async function saveThresholds() { if (!selectedId || !thresholds.length) return; const seen = new Set<string>(); const parsed: Threshold[] = []; for (const row of thresholds) { const magnitude = MAGNITUDES.find(item => item.code === row.variable); if (!magnitude) { setNotice({ kind: 'error', text: 'Selecciona una variable del catálogo para cada umbral.' }); return; } if (seen.has(row.variable)) { setNotice({ kind: 'error', text: 'No repitas una variable en el mismo cultivo.' }); return; } seen.add(row.variable); if (row.minimo.trim() === '' || row.maximo.trim() === '') { setNotice({ kind: 'error', text: `Completa el mínimo y el máximo de ${magnitude.label}.` }); return; } const minimo = Number(row.minimo); const maximo = Number(row.maximo); if (!Number.isFinite(minimo) || !Number.isFinite(maximo) || minimo > maximo) { setNotice({ kind: 'error', text: `Revisa los valores de ${magnitude.label}: el mínimo debe ser menor o igual al máximo.` }); return; } if (minimo < magnitude.min || maximo > magnitude.max) { setNotice({ kind: 'error', text: `${magnitude.label} debe estar entre ${magnitude.min} y ${magnitude.max}.` }); return; } parsed.push({ variable: row.variable, minimo, maximo }); } setLoading(true); try { const result = await setThresholds(token, Number(selectedId), parsed); setThresholdsState(result.map(row => ({ ...row, minimo: String(row.minimo), maximo: String(row.maximo) }))); setNotice({ kind: 'ok', text: 'Se guardaron los umbrales. Se aplicarán cuando lleguen nuevas lecturas.' }); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudieron guardar los umbrales.' }); } finally { setLoading(false); } }
  async function removeCrop(crop: Crop) { if (!window.confirm(`¿Eliminar el cultivo ${crop.nombre}?`)) return; try { await deleteCrop(token, crop.id); setNotice({ kind: 'ok', text: 'Cultivo eliminado.' }); await refresh(); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo eliminar; revisa si hay zonas asignadas.' }); } }
  function changeThreshold(index: number, key: keyof ThresholdDraft, value: string) { setThresholdsState(rows => rows.map((row, i) => i !== index ? row : { ...row, [key]: value })); }
  return <><NoticeLine notice={notice} /><section className="management-grid"><article className="panel management-card"><h2>Cultivos</h2><form className="inline-form" onSubmit={event => void addCrop(event)}><label>Nuevo cultivo<input required maxLength={60} value={name} onChange={event => setName(event.target.value)} placeholder="Ej. Hierbabuena" /></label><button className="button">Agregar</button></form><div className="management-list">{crops.map(crop => <div className="management-row" key={crop.id}><button className={String(crop.id) === selectedId ? 'row-select selected' : 'row-select'} onClick={() => setSelectedId(String(crop.id))}>{crop.nombre}<small>ID {crop.id}</small></button><button className="text-danger" onClick={() => void removeCrop(crop)}>Eliminar</button></div>)}{!crops.length ? <p className="empty-copy">Aún no hay cultivos registrados.</p> : null}</div></article><article className="panel management-card">{selectedId ? <form className="inline-form crop-rename" onSubmit={event => { event.preventDefault(); const nombre = String(new FormData(event.currentTarget).get('nombre') ?? '').trim(); if (!nombre) return; void updateCrop(token, Number(selectedId), nombre).then(async () => { setNotice({ kind: 'ok', text: 'Nombre del cultivo actualizado.' }); await refresh(); }).catch(e => setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo actualizar el cultivo.' })); }}><label>Nombre del cultivo<input key={selectedId} name="nombre" required maxLength={60} defaultValue={crops.find(crop => String(crop.id) === selectedId)?.nombre ?? ''} /></label><button className="secondary-button">Guardar nombre</button></form> : null}<div className="card-title-row"><div><h2>Umbrales de alerta</h2><p className="chart-description">Variable seleccionada del catálogo del backend; los límites dependen de su unidad.</p></div><button className="button" disabled={!selectedId || loading} onClick={() => setThresholdsState(rows => [...rows, { variable: '', minimo: '', maximo: '' }])}>Añadir variable</button></div>{selectedId ? <><div className="threshold-list">{thresholds.map((row, index) => <div className="threshold-row" key={`${selectedId}-${index}`}><label>Variable<select value={row.variable} onChange={event => changeThreshold(index, 'variable', event.target.value)}><option value="">Selecciona variable…</option>{MAGNITUDES.map(magnitude => <option key={magnitude.code} value={magnitude.code}>{magnitude.label}</option>)}{row.variable && !MAGNITUDES.some(item => item.code === row.variable) ? <option value={row.variable}>{row.variable} (ya configurada)</option> : null}</select></label><label>Mínimo<input type="number" step="any" value={row.minimo} onChange={event => changeThreshold(index, 'minimo', event.target.value)} /></label><label>Máximo<input type="number" step="any" value={row.maximo} onChange={event => changeThreshold(index, 'maximo', event.target.value)} /></label><button className="text-danger" aria-label={`Quitar ${row.variable || 'variable'}`} onClick={() => setThresholdsState(rows => rows.filter((_, i) => i !== index))}>Quitar</button></div>)}{!thresholds.length ? <p className="empty-copy">Este cultivo aún no tiene umbrales configurados.</p> : null}</div><button className="button" disabled={loading || !thresholds.length} onClick={() => void saveThresholds()}>{loading ? 'Guardando…' : 'Guardar umbrales'}</button></> : <p className="empty-copy">Crea o selecciona un cultivo para configurar sus umbrales.</p>}</article></section></>;
}

function Devices({ token, role }: { token: string; role: string }) {
  const [devices, setDevices] = useState<Device[]>([]); const [crops, setCrops] = useState<Crop[]>([]); const [notice, setNotice] = useState<Notice>(null); const [apiKey, setApiKey] = useState(''); const [form, setForm] = useState({ nombre: '', mac: '', zona_id: '', intervalo_seg: '60' });
  const refresh = useCallback(async () => { try { const [deviceList, cropList] = await Promise.all([getDevices(token), getCrops(token)]); setDevices(deviceList); setCrops(cropList); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudieron cargar los dispositivos.' }); } }, [token]);
  useEffect(() => { void refresh(); }, [refresh]);
  async function addDevice(event: FormEvent) { event.preventDefault(); try { const created = await createDevice(token, { nombre: form.nombre, mac: form.mac, ...(form.zona_id ? { zona_id: Number(form.zona_id) } : {}), intervalo_seg: Number(form.intervalo_seg) }); setApiKey(created.api_key); setForm({ nombre: '', mac: '', zona_id: '', intervalo_seg: '60' }); setNotice({ kind: 'ok', text: 'Dispositivo creado. Guarda la clave API ahora; solo se muestra una vez.' }); await refresh(); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo crear el dispositivo.' }); } }
  async function copyKey() { if (!window.confirm('¿Copiar la clave API al portapapeles? Después se ocultará y no podrás volver a verla.')) return; try { await navigator.clipboard.writeText(apiKey); setNotice({ kind: 'ok', text: 'Clave copiada. Se ocultará automáticamente en 8 segundos; pégala ahora en la configuración del ESP32.' }); window.setTimeout(() => setApiKey(''), 8000); } catch { setNotice({ kind: 'error', text: 'No se pudo copiar. Permite el acceso al portapapeles o copia la clave manualmente antes de ocultarla.' }); } }
  async function updateStatus(device: Device, estado: Device['estado']) { try { await updateDevice(token, device.id, { estado }); await refresh(); setNotice({ kind: 'ok', text: `Estado actualizado para ${device.nombre}.` }); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo actualizar el dispositivo.' }); } }
  async function setDeviceCrop(device: Device, value: string) { if (!device.zona_id) { setNotice({ kind: 'error', text: `${device.nombre} no tiene zona asignada; no se puede asociar un cultivo.` }); return; } try { await assignCrop(token, device.id, value === '0' || !value ? null : Number(value)); setNotice({ kind: 'ok', text: 'Cultivo asignado a la zona del dispositivo.' }); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo asignar el cultivo.' }); } }
  async function removeDevice(device: Device) { if (!window.confirm(`¿Desactivar y retirar ${device.nombre}?`)) return; try { await deleteDevice(token, device.id); await refresh(); setNotice({ kind: 'ok', text: 'Dispositivo retirado.' }); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo retirar el dispositivo.' }); } }
  const zones = [...new Set(devices.flatMap(device => device.zona_id ? [device.zona_id] : []))].sort((a, b) => a - b);
  return <><NoticeLine notice={notice} />{apiKey ? <section className="api-key-card"><div><strong>Clave API del dispositivo</strong><p>Guárdala en el ESP32 ahora. El backend no volverá a mostrarla.</p><code>{apiKey}</code></div><button className="button secondary-button" onClick={() => void copyKey()}>Copiar clave</button><button className="text-danger" onClick={() => { if (window.confirm('¿Ya guardaste la clave? Al ocultarla no podrás recuperarla desde esta pantalla.')) setApiKey(''); }}>Ocultar clave</button></section> : null}<section className="panel management-card"><h2>Registrar dispositivo</h2><form className="management-form device-form" onSubmit={event => void addDevice(event)}><label>Nombre<input required maxLength={60} value={form.nombre} onChange={event => setForm({ ...form, nombre: event.target.value })} /></label><label>Dirección MAC<input required pattern="([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}" placeholder="AA:BB:CC:DD:EE:FF" value={form.mac} onChange={event => setForm({ ...form, mac: event.target.value })} /></label><label>Zona existente (opcional)<select value={form.zona_id} onChange={event => setForm({ ...form, zona_id: event.target.value })}><option value="">Sin zona</option>{zones.map(id => <option key={id} value={id}>Zona {id}</option>)}</select></label><label>Intervalo (segundos)<input required type="number" min="5" max="86400" value={form.intervalo_seg} onChange={event => setForm({ ...form, intervalo_seg: event.target.value })} /></label><button className="button">Registrar</button></form><p className="empty-copy">Solo aparecen zonas que ya tienen un dispositivo asignado. La API disponible no permite crear zonas desde esta pantalla; el backend debe registrar la zona antes de asignarla.</p></section><section className="panel management-card"><h2>Dispositivos registrados</h2><div className="table-wrap"><table className="management-table"><thead><tr><th>Equipo</th><th>MAC</th><th>Zona</th><th>Última conexión</th><th>Estado</th><th>Cultivo de la zona</th>{role === 'admin' ? <th /> : null}</tr></thead><tbody>{devices.map(device => <tr key={device.id}><td>{device.nombre}<small>ID {device.id} · cada {device.intervalo_seg}s</small></td><td>{device.mac}</td><td>{device.zona_id ?? 'Sin zona'}</td><td>{device.ultima_conexion ? new Date(device.ultima_conexion).toLocaleString('es-MX') : 'Sin conexión'}</td><td><select value={device.estado} onChange={event => void updateStatus(device, event.target.value as Device['estado'])}><option value="activo">Activo</option><option value="inactivo">Inactivo</option><option value="mantenimiento">Mantenimiento</option></select></td><td><select aria-label={`Cultivo en zona de ${device.nombre}`} defaultValue="" onChange={event => void setDeviceCrop(device, event.target.value)}><option value="" disabled>Asignar cultivo…</option>{crops.map(crop => <option key={crop.id} value={crop.id}>{crop.nombre}</option>)}<option value="0">Quitar cultivo</option></select></td>{role === 'admin' ? <td><button className="text-danger" onClick={() => void removeDevice(device)}>Retirar</button></td> : null}</tr>)}</tbody></table>{!devices.length ? <p className="empty-copy">No hay dispositivos registrados.</p> : null}</div></section></>;
}

function Users({ token }: { token: string }) {
  const [users, setUsers] = useState<User[]>([]); const [notice, setNotice] = useState<Notice>(null); const [form, setForm] = useState({ nombre: '', correo: '', password: '', rol: 'visor' as User['rol'] });
  const refresh = useCallback(async () => { try { setUsers(await getUsers(token)); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudieron cargar las cuentas.' }); } }, [token]);
  useEffect(() => { void refresh(); }, [refresh]);
  async function addUser(event: FormEvent) { event.preventDefault(); try { await createUser(token, { nombre: form.nombre, correo: form.correo, password_hash: form.password, rol: form.rol }); setForm({ nombre: '', correo: '', password: '', rol: 'visor' }); setNotice({ kind: 'ok', text: 'Cuenta creada. La contraseña se guardó con hash en el backend.' }); await refresh(); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo crear la cuenta.' }); } }
  async function saveUser(user: User, patch: Partial<User>) { try { await updateUser(token, user.id, patch); setNotice({ kind: 'ok', text: `Se actualizaron los datos de ${user.nombre}.` }); await refresh(); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo actualizar la cuenta.' }); } }
  async function removeUser(user: User) { if (!window.confirm(`¿Desactivar y retirar la cuenta de ${user.nombre}?`)) return; try { await deleteUser(token, user.id); setNotice({ kind: 'ok', text: 'Cuenta retirada.' }); await refresh(); } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo retirar la cuenta.' }); } }
  return <><NoticeLine notice={notice} /><section className="panel management-card"><h2>Crear cuenta</h2><form className="management-form user-form" onSubmit={event => void addUser(event)}><label>Nombre<input required maxLength={80} value={form.nombre} onChange={event => setForm({ ...form, nombre: event.target.value })} /></label><label>Correo<input required type="email" maxLength={120} value={form.correo} onChange={event => setForm({ ...form, correo: event.target.value })} /></label><label>Contraseña temporal<input required name="password" type="password" minLength={10} maxLength={72} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{10,72}" value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} /><small>10 caracteres como mínimo, con mayúscula, minúscula, número y símbolo.</small></label><label>Rol<select value={form.rol} onChange={event => setForm({ ...form, rol: event.target.value as User['rol'] })}><option value="visor">Visor</option><option value="operador">Operador</option><option value="admin">Administrador</option></select></label><button className="button">Crear cuenta</button></form></section><section className="panel management-card"><h2>Usuarios</h2><div className="table-wrap"><table className="management-table"><thead><tr><th>Persona</th><th>Rol</th><th>Acceso</th><th>Acciones</th></tr></thead><tbody>{users.map(user => <UserRow key={user.id} user={user} onSave={patch => void saveUser(user, patch)} onDelete={() => void removeUser(user)} />)}</tbody></table></div></section></>;
}

function UserRow({ user, onSave, onDelete }: { user: User; onSave: (patch: Partial<User>) => void; onDelete: () => void }) {
  const [role, setRole] = useState(user.rol); const [active, setActive] = useState(user.activo);
  useEffect(() => { setRole(user.rol); setActive(user.activo); }, [user.rol, user.activo]);
  return <tr><td>{user.nombre}<small>{user.correo} · ID {user.id}</small></td><td><select value={role} onChange={event => setRole(event.target.value as User['rol'])}><option value="admin">Admin</option><option value="operador">Operador</option><option value="visor">Visor</option></select></td><td><select value={active ? 'true' : 'false'} onChange={event => setActive(event.target.value === 'true')}><option value="true">Activo</option><option value="false">Bloqueado</option></select></td><td className="row-actions"><button className="button compact-button" onClick={() => onSave({ rol: role, activo: active })}>Guardar</button><button className="text-danger" onClick={onDelete}>Retirar</button></td></tr>;
}

// El ESP32 solo confirma un "encender" cuando el pulso termina: tras cualquier confirmación la bomba está apagada.
const COMMAND_TEXT: Record<CommandState, string> = {
  pendiente: 'En espera de que el ESP32 la recoja',
  enviado: 'Entregada al ESP32; falta su confirmación',
  confirmado: 'Confirmada por el ESP32',
  fallido: 'No se completó: el ESP32 la rechazó, la interrumpió o caducó',
};
const CONFIRMED_TEXT: Record<IrrigationCommand['accion'], string> = {
  encender: 'Pulso completado; la bomba ya se apagó (según el ESP32)',
  apagar: 'Apagado confirmado por el ESP32 (orden lógica)',
};
const ACTION_TEXT: Record<IrrigationCommand['accion'], string> = { encender: 'Encender', apagar: 'Apagar' };
const ORIGIN_TEXT: Record<string, string> = { manual: 'Manual (desde la app)', automatico: 'Automático' };
const commandText = (c: Pick<IrrigationCommand, 'accion' | 'estado'>) => (c.estado === 'confirmado' ? CONFIRMED_TEXT[c.accion] : undefined) ?? COMMAND_TEXT[c.estado] ?? c.estado;
const inFlight = (c: IrrigationCommand | null | undefined) => c?.estado === 'pendiente' || c?.estado === 'enviado';
// Una orden en camino se considera reciente durante su caducidad más 2 min; después el sondeo vuelve a 15 s.
const isRecent = (c: IrrigationCommand, caducidadSeg = 60) => Date.now() - Date.parse(c.creado_en) < (caducidadSeg + 120) * 1000;
function timeAgo(iso: string) {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (Number.isNaN(s)) return '';
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 172800) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} días`;
}

function Irrigation({ token }: { token: string }) {
  const [pumps, setPumps] = useState<Device[]>([]); const [withoutPump, setWithoutPump] = useState<Device[]>([]); const [discovered, setDiscovered] = useState(false);
  // Dispositivos cuya comprobación falló (red, 502/503): siguen seleccionables para no bloquear "Apagar".
  const [unverified, setUnverified] = useState<Device[]>([]); const [checkFailed, setCheckFailed] = useState(false); const [attempt, setAttempt] = useState(0);
  const [deviceId, setDeviceId] = useState(''); const [state, setState] = useState<IrrigationState | null>(null); const [history, setHistory] = useState<IrrigationCommand[]>([]); const [notice, setNotice] = useState<Notice>(null); const [busy, setBusy] = useState(false);
  const maxDuration = state?.duracion_max_seg ?? 5; const [duration, setDuration] = useState('5');
  const lastRequest = useRef(0); const openRequests = useRef(0);

  // Descubre qué dispositivos activos tienen una bomba: /riego/estado responde 404 cuando no hay actuador.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = (await getDevices(token)).filter(device => device.estado !== 'inactivo');
        const results = await Promise.allSettled(list.map(device => getIrrigationState(token, device.id)));
        if (cancelled) return;
        const found: Device[] = []; const missing: Device[] = []; const failed: Device[] = [];
        results.forEach((result, i) => {
          if (result.status === 'fulfilled') found.push(list[i]);
          else if (result.reason instanceof ApiError && result.reason.status === 404) missing.push(list[i]);
          else failed.push(list[i]);
        });
        const selectable = [...found, ...failed];
        setPumps(found); setWithoutPump(missing); setUnverified(failed); setCheckFailed(failed.length > 0);
        setDeviceId(current => selectable.some(device => String(device.id) === current) ? current : selectable.length ? String(selectable[0].id) : '');
        if (failed.length) setNotice({ kind: 'error', text: `No se pudo consultar el riego de: ${failed.map(device => device.nombre).join(', ')}.` });
      } catch (e) { if (!cancelled) { setCheckFailed(true); setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudieron consultar los dispositivos.' }); } }
      finally { if (!cancelled) setDiscovered(true); }
    })();
    return () => { cancelled = true; };
  }, [token, attempt]);
  const retryDiscovery = () => { setNotice(null); setDiscovered(false); setAttempt(n => n + 1); };

  // Gana la consulta más reciente; los sondeos periódicos se saltan si ya hay una consulta abierta.
  const load = useCallback(async (showFeedback = false, poll = false) => {
    if (!deviceId || (poll && openRequests.current > 0)) return false;
    const request = ++lastRequest.current; openRequests.current++;
    try {
      const [current, commands] = await Promise.all([getIrrigationState(token, Number(deviceId)), getIrrigationHistory(token, Number(deviceId))]);
      if (request !== lastRequest.current) return false;
      setState(current); setHistory(commands);
      if (showFeedback) setNotice({ kind: 'ok', text: `Estado consultado. Hay ${current.comandos_pendientes} orden(es) sin confirmar por el ESP32.` });
      return true;
    } catch (e) { if (request === lastRequest.current) setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo consultar el estado del riego.' }); return false; }
    finally { openRequests.current--; }
  }, [token, deviceId]);

  useEffect(() => { setState(null); setHistory([]); void load(); }, [load]);
  // Mientras la última orden va en camino y es reciente se consulta cada 2 s; si no, cada 15 s. Nunca con la pestaña oculta.
  const last = state?.ultimo_comando ?? null;
  const waiting = inFlight(last);
  const fastPoll = waiting && !!last && isRecent(last, state?.caducidad_seg);
  useEffect(() => {
    if (!deviceId) return;
    const timer = window.setInterval(() => { if (!document.hidden) void load(false, true); }, fastPoll ? 2000 : 15000);
    return () => window.clearInterval(timer);
  }, [deviceId, load, fastPoll]);
  useEffect(() => { setDuration(String(Math.min(5, maxDuration))); }, [maxDuration]);

  const seconds = Number(duration);
  const durationError = duration.trim() === '' || !Number.isInteger(seconds) || seconds < 1 || seconds > maxDuration ? `Escribe un número entero de 1 a ${maxDuration} segundos.` : null;

  async function command(action: 'encender' | 'apagar') {
    if (!deviceId) return;
    if (action === 'encender') {
      if (durationError) { setNotice({ kind: 'error', text: durationError }); return; }
      if (!window.confirm('¿Enviar orden para encender el riego?')) return;
    }
    setBusy(true);
    try {
      const result = await sendIrrigationCommand(token, action, Number(deviceId), action === 'encender' ? seconds : undefined);
      setState(current => current ? { ...current, ultimo_comando: result } : current);
      await load();
      setNotice({ kind: result.estado === 'fallido' ? 'error' : 'ok', text: `Orden para ${action} registrada: ${commandText(result)}.` });
    } catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : `No se pudo enviar la orden para ${action} el riego.` }); }
    finally { setBusy(false); }
  }

  // Estado lógico: nunca se muestra "encendida" por una confirmación (el ESP32 confirma al terminar el pulso).
  // La única ventana en que la bomba puede estar regando es un "encender" entregado y aún sin confirmar.
  const commands = last ? [last, ...history] : history;
  const delivered = commands.find(c => c.accion === 'encender' && c.estado === 'enviado');
  const maybeRunning = delivered && !commands.some(c => c.accion === 'apagar' && c.estado === 'confirmado' && Date.parse(c.creado_en) > Date.parse(delivered.creado_en)) ? delivered : null;
  const pumpLabel = maybeRunning ? `Entregada al ESP32: si la ejecuta, riega como máximo ${maybeRunning.duracion_seg ?? maxDuration} s y se apaga sola` : state?.estado === 'error' ? 'Error informado por el backend' : 'Apagada (según el ESP32)';
  const onInFlight = commands.some(c => c.accion === 'encender' && inFlight(c));
  const selectable = [...pumps, ...unverified];
  return <><NoticeLine notice={notice} /><section className="panel management-card irrigation-panel">
    <div className="card-title-row"><div><h2>Control de riego</h2><p className="chart-description">Las órdenes se encolan; el ESP32 las recoge y confirma si las ejecutó.</p></div>{selectable.length ? <label>Dispositivo<select value={deviceId} disabled={busy} onChange={event => setDeviceId(event.target.value)}>{selectable.map(device => <option key={device.id} value={device.id}>{device.nombre} · ID {device.id}{unverified.includes(device) ? ' · sin verificar' : ''}</option>)}</select></label> : null}</div>
    {!discovered ? <p className="empty-copy">Buscando dispositivos con bomba…</p> : checkFailed ? <p className="empty-copy">No se pudo comprobar qué dispositivos tienen bomba. <button className="secondary-button" onClick={retryDiscovery}>Reintentar</button></p> : !pumps.length ? <p className="empty-copy">Ningún dispositivo activo tiene una bomba registrada. Registra el actuador en un dispositivo para poder enviar órdenes de riego.</p> : null}
    {withoutPump.length ? <p className="chart-description">Sin bomba registrada: {withoutPump.map(device => `${device.nombre} (ID ${device.id})`).join(', ')}.</p> : null}
    {state ? <div className="irrigation-state">
      <div><span>Actuador</span><strong>{state.nombre}</strong><span>{state.comandos_pendientes} orden(es) sin confirmar</span></div>
      <div><span>Bomba</span><strong>{pumpLabel}</strong><span>Estado lógico según las órdenes y confirmaciones del ESP32; no es una lectura de sensor</span></div>
      <div><span>Última orden</span>{last ? <><strong>{ACTION_TEXT[last.accion] ?? last.accion}{last.duracion_seg ? ` ${last.duracion_seg} s` : ''}</strong>{last.estado === 'fallido' ? <em className="state-error" style={{ fontSize: 12, fontStyle: 'normal' }}>{commandText(last)}</em> : <span>{commandText(last)}</span>}<span>{timeAgo(last.creado_en)}</span></> : <strong>—</strong>}</div>
    </div> : null}
    <div className="irrigation-controls">
      <label>Duración al encender (segundos)<input type="number" min="1" max={maxDuration} step="1" value={duration} onChange={event => setDuration(event.target.value)} aria-invalid={!!durationError} /><span className={durationError ? 'state-error' : undefined} role={durationError ? 'alert' : undefined}>{durationError ?? `De 1 a ${maxDuration} segundos`}</span></label>
      <button className="button" disabled={!deviceId || !state || busy || waiting || onInFlight || !!durationError} onClick={() => void command('encender')}>Encender riego</button>
      <button className="button danger-button" disabled={!deviceId} onClick={() => void command('apagar')}>Apagar riego</button>
      <button className="secondary-button" disabled={!deviceId || busy} onClick={() => void load(true)}>Consultar estado actual</button>
    </div>
    {waiting || onInFlight ? <p className="chart-description">{fastPoll || !waiting ? 'Hay una orden en camino; podrás encender de nuevo cuando el ESP32 responda.' : 'El ESP32 no ha respondido a la última orden; puede estar desconectado. Se seguirá consultando cada 15 s.'}</p> : null}
    <p className="chart-description">El ESP32 solo ejecuta el pulso si fue armado localmente y sus protecciones lo permiten; si no, la orden aparecerá como &apos;No se completó&apos;.</p>
  </section><section className="panel management-card"><h2>Historial de órdenes</h2><div className="table-wrap"><table className="management-table"><thead><tr><th>Fecha</th><th>Orden</th><th>Duración</th><th>Estado</th><th>Origen</th></tr></thead><tbody>{history.map(command => <tr key={command.id}><td>{new Date(command.creado_en).toLocaleString('es-MX')}</td><td>{ACTION_TEXT[command.accion] ?? command.accion}</td><td>{command.duracion_seg ? `${command.duracion_seg} s` : '—'}</td><td className={command.estado === 'fallido' ? 'state-error' : undefined}>{commandText(command)}</td><td>{ORIGIN_TEXT[command.origen] ?? command.origen}</td></tr>)}</tbody></table>{!history.length ? <p className="empty-copy">No hay órdenes de riego registradas para este equipo.</p> : null}</div></section></>;
}
