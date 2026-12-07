# Hierbabuena frontend

Sitio web de monitoreo y administración del invernadero. La interfaz está hecha con Next.js, React, TypeScript y CSS. El navegador llama por HTTPS al backend; no se conecta directamente a Supabase.

## Ubicación del proyecto

Carpeta local:

```text
C:\Users\JUSTIN.2\Documents\Codex\2026-10-23\https-www-figma-com-design-wijy6vebmmcoslkysrlm41\outputs\llervabuena
```

## URLs de producción

- Frontend en Vercel: <https://llervabuena.vercel.app>
- Backend NestJS en Render: <https://invernadero-backend-p4rl.onrender.com>
- Estado del backend: <https://invernadero-backend-p4rl.onrender.com/health>
- Base de datos: PostgreSQL en Supabase, conectado al backend por variables de entorno.

## Ejecutar en local

En PowerShell:

```powershell
cd "C:\Users\JUSTIN.2\Documents\Codex\2026-10-23\https-www-figma-com-design-wijy6vebmmcoslkysrlm41\outputs\llervabuena"
npm install
npm run dev
```

Abre <http://localhost:3000>. Para detener el servidor, pulsa `Ctrl+C` en PowerShell.

## Publicar en Vercel

El proyecto ya está asociado al proyecto Vercel `llervabuena` mediante la carpeta `.vercel`. Si usas otra computadora por primera vez, instala Vercel CLI con `npm install --global vercel`, autentícate con `vercel login` y asocia el proyecto con `vercel link`.

Para subir una versión desde esta carpeta:

```powershell
npm run build
vercel deploy --prod --yes
```

El comando de Vercel compila el proyecto, publica la salida de Next.js y asigna el dominio principal `https://llervabuena.vercel.app`. El despliegue anterior se conserva en el panel de Vercel para inspección o reversión.

## Cómo se conectan las partes

```text
Navegador → Vercel (frontend) → Render (API NestJS) → Supabase (PostgreSQL)
ESP32 → Render (mediciones y consulta de órdenes)
```

- El login usa `POST /auth/login`; el frontend conserva el token JWT localmente y lo manda como `Authorization: Bearer ...` en las llamadas privadas.
- Render atiende mediciones, alertas, historial, cultivos, usuarios, dispositivos y riego; TypeORM conecta Render con PostgreSQL en Supabase.
- Una visita directa a una ruta protegida como `/mediciones` puede responder `401 Unauthorized`. Es esperado sin JWT; entra desde el sitio web para que el navegador envíe la sesión.
- El servicio gratuito de Render puede dormir por inactividad y tardar en responder al primer acceso. El endpoint `/health` ayuda a confirmar que vuelve a estar disponible.
- No publiques contraseñas, tokens, claves API de dispositivos, `DATABASE_URL`, `JWT_SECRET` ni claves de Supabase en el frontend o este README.

## Pantallas

- `/`: tablero. Agrupa las lecturas por código de magnitud y muestra la más reciente en una tarjeta, con su gráfica histórica.
- `/historial`: serie por variable, rango de fechas, dispositivo o zona.
- `/alertas`: alertas y cambios de estado.
- `/gestion`: cultivos y umbrales, dispositivos, usuarios y riego, según permisos.

El frontend muestra las variables retornadas por el backend. Si en la base hay códigos de magnitud adicionales, deben confirmarse y agregarse al catálogo de la interfaz cuando se necesiten en Historial o validaciones.

## Archivos relevantes

- `src/components/greenhouse.tsx`: autenticación y páginas del tablero, historial y alertas.
- `src/components/management.tsx`: gestión de cultivos, dispositivos, cuentas y riego.
- `src/components/history-chart.tsx`: gráfica compartida por el tablero y el historial.
- `src/lib/invernadero-api.ts`: URL de Render, tipos y solicitudes HTTP.
- `src/app/globals.css`: estilos y diseño adaptable.
- `next.config.ts`: exportación estática de Next.js.
- `vercel.json`: configuración de build para Vercel.
- `DOCUMENTACION_FRONTEND.md`: explicación técnica ampliada de la arquitectura.

## Tecnologías

- Next.js 16, React 19 y TypeScript 5.
- CSS propio, Fetch API, JSON y eventos SSE para alertas.
- Vercel para alojar el frontend; Render para alojar la API; Supabase para PostgreSQL.
- ESP32 como clientes del backend para sensores y actuadores.
