# Hierbabuena Documentación Técnica del Frontend

**Actualizado:** 4 de diciembre de 2026  
**Alcance:** aplicación web, integración con la API y despliegue. Este documento describe la configuración visible en el proyecto; no contiene contraseñas, tokens ni claves privadas.

## 1. Resumen del proyecto

Hierbabuena es una aplicación web para consultar y administrar un invernadero inteligente. Permite ver lecturas de sensores, revisar su historial, atender alertas, configurar cultivos y umbrales, administrar dispositivos y usuarios, y enviar órdenes de riego.

El frontend está implementado en **Next.js, React y TypeScript**. El navegador se comunica por HTTPS con la API NestJS desplegada en Render. La API es quien accede a PostgreSQL administrado por Supabase. El frontend **no se conecta directamente a Supabase** y no guarda credenciales de base de datos.

## 2. Dónde está cada parte

| Parte | Servicio o ubicación | Función |
|---|---|---|
| Frontend | [llervabuena.vercel.app](https://llervabuena.vercel.app) | Interfaz web desplegada en Vercel. |
| Proyecto frontend local | `C:\Users\JUSTIN.2\Documents\Codex\2026-10-23\https-www-figma-com-design-wijy6vebmmcoslkysrlm41\outputs\llervabuena` | Código fuente de la interfaz y configuración de Vercel. |
| API / backend | [invernadero-backend-p4rl.onrender.com](https://invernadero-backend-p4rl.onrender.com) | API NestJS: autenticación, reglas, acceso a datos y órdenes. |
| Estado de la API | [invernadero-backend-p4rl.onrender.com/health](https://invernadero-backend-p4rl.onrender.com/health) | Comprobación de disponibilidad; cuando funciona responde `{"status":"ok"}`. |
| Base de datos | Supabase PostgreSQL | Persistencia consultada por el backend mediante TypeORM. |
| Dispositivos | ESP32 | Envían mediciones y consultan órdenes a través del backend con credenciales del dispositivo. |

La cuenta y el proyecto de Supabase son gestionados por el equipo. El frontend no contiene ni debe contener `DATABASE_URL`, la contraseña de PostgreSQL, `JWT_SECRET` ni las claves de servicio de Supabase.

## 3. Arquitectura e interacción

```mermaid
flowchart LR
    U[Usuario en navegador] -->|HTTPS, sitio web| V[Vercel · Next.js exportado]
    V -->|HTTPS · REST / JSON · JWT Bearer| R[Render · API NestJS]
    R -->|PostgreSQL · TypeORM| S[Supabase · PostgreSQL]
    E[ESP32] -->|Mediciones · clave del dispositivo| R
    R -->|Órdenes pendientes| E
```

1. El navegador carga la aplicación desde Vercel.
2. Al iniciar sesión, el frontend envía el correo y la contraseña a `POST /auth/login` en Render.
3. El backend valida la cuenta contra Supabase y devuelve un token JWT. Después, el frontend consulta `GET /auth/me` para obtener el perfil y rol.
4. Para las rutas privadas, el frontend envía `Authorization: Bearer <token>`. La API aplica autenticación y permisos de rol.
5. La API consulta o modifica Supabase y devuelve al frontend respuestas JSON. El navegador no ejecuta consultas SQL.
6. Los ESP32 reportan lecturas y consultan órdenes directamente en la API. El frontend muestra el estado reportado por el backend; enviar una orden no significa por sí solo que el actuador ya la ejecutó.

La API habilita CORS para aceptar las solicitudes del sitio web. La configuración de orígenes se controla en el backend mediante `CORS_ORIGIN`.

## 4. Tecnologías utilizadas

- **Next.js 16.4.3** con App Router y salida estática configurada mediante `output: 'export'`.
- **React 19.2** para los componentes y el estado interactivo.
- **TypeScript 5.9** para tipado de páginas, datos y respuestas de la API.
- **HTML y CSS propio** para estructura, estilos y adaptación a pantallas pequeñas; no se usa Tailwind.
- **Fetch API** para llamadas HTTPS REST con JSON; **Server-Sent Events (SSE)** para avisos de nuevas alertas.
- Gráfica de historial dibujada con SVG propio; no depende de una biblioteca de gráficas.
- **Vercel CLI / plataforma Vercel** para desplegar la web.

El backend relacionado es **NestJS 12**, Node.js, TypeScript, TypeORM y `pg`. Usa PostgreSQL de Supabase, JWT para sesiones y bcrypt para hashes de contraseñas. Esas tecnologías pertenecen al backend, no son dependencias del frontend.

## 5. Pantallas y funciones

Las páginas se resuelven con App Router y montan el componente principal `Greenhouse`:

| Ruta | Contenido |
|---|---|
| `/` | Tablero de mediciones actuales, resumen gráfico y alerta destacada. Consulta datos cada 30 segundos. |
| `/historial` | Gráficas por variable, periodo, dispositivo y zona. |
| `/alertas` | Lista filtrable, resumen por nivel, acciones para atender/eliminar según rol y escucha de eventos SSE. También refresca periódicamente. |
| `/gestion` | Secciones de cultivos y umbrales, dispositivos, riego y usuarios; el acceso depende del rol. |

La pantalla de inicio de sesión no permite el registro público. Después de iniciar sesión se muestra la animación de bienvenida. Al cerrar sesión se borra la sesión local y se vuelve al tablero/inicio de sesión.

## 6. Integración de API desde el frontend

La URL base está declarada en `src/lib/invernadero-api.ts`:

```text
https://invernadero-backend-p4rl.onrender.com
```

Ese archivo concentra los tipos de datos, la construcción de parámetros, la autorización Bearer y las funciones de acceso a la API. Las pantallas no acceden directamente a la base de datos.

Principales rutas consumidas por el frontend:

| Uso | Rutas de backend |
|---|---|
| Inicio/perfil | `POST /auth/login`, `GET /auth/me` |
| Tablero e historial | `GET /mediciones/actual`, `GET /mediciones/grafica` |
| Alertas | `GET /alertas`, `GET /alertas/resumen`, `PATCH /alertas/:id/atender`, `DELETE /alertas/:id`, `GET /alertas/stream` (SSE) |
| Cultivos y umbrales | `GET/POST /cultivos`, `GET/PATCH/DELETE /cultivos/:id`, `GET/PUT /cultivos/:id/umbrales` |
| Dispositivos | `GET/POST /dispositivos`, `PATCH/DELETE /dispositivos/:id`, `PATCH /dispositivos/:id/cultivo` |
| Usuarios | `GET/POST /usuarios`, `PATCH/DELETE /usuarios/:id` |
| Riego | `GET /riego/estado`, `GET /riego/historial`, `POST /riego/encender`, `POST /riego/apagar` |

Los errores de red y HTTP se convierten en mensajes visibles en la interfaz. El servicio gratuito de Render puede tardar en responder tras inactividad; la pantalla de inicio de sesión y el tablero explican que puede ser necesario esperar mientras despierta.

## 7. Sesión, roles y datos sensibles

- El token y el perfil de sesión se guardan en `localStorage` bajo la clave `hierbabuena-session-v1` para mantener la sesión durante la navegación/recarga.
- El frontend añade el token como encabezado `Authorization: Bearer …` en las llamadas privadas.
- El backend firma y valida el JWT y determina los permisos; ocultar una sección en la interfaz no sustituye a la autorización del backend.
- El backend verifica las contraseñas con bcrypt y almacena `password_hash`; no devuelve el hash en las respuestas públicas.
- Al crear usuarios desde Gestión, el frontend envía el valor de contraseña en el campo requerido por la API y el backend lo procesa con bcrypt. La contraseña nunca debe incluirse en documentación ni repositorios.
- La clave API de un dispositivo se muestra al crearlo para que se copie al ESP32; la interfaz la oculta automáticamente después de copiarla.
- No agregar secretos, JWT, claves de dispositivos ni variables de conexión de Supabase al código público del frontend.

## 8. Zonas y límites actuales de la integración

El esquema de datos incluye zonas, pero la API actualmente consumida por esta aplicación no expone una operación de creación o listado general de zonas. El formulario de dispositivos solo ofrece IDs de zonas ya observadas asociadas a dispositivos; no se debe inventar un ID como “zona 14”. El registro/administración de nuevas zonas debe habilitarse en el backend antes de ofrecerlo desde la página.

Las opciones de magnitud de los umbrales son un catálogo visual de códigos que aparecen en la documentación del backend (`hum_suelo`, `hum_aire`, `temp_aire`, `temp_suelo`, `luz`). La API sigue siendo la autoridad final: valida que el código exista en la tabla de magnitudes. Los límites del formulario sirven como validación de interfaz y deben ajustarse si cambian las magnitudes o unidades del invernadero.

## 9. Estructura relevante del frontend

```text
src/
├── app/
│   ├── page.tsx                 # Tablero
│   ├── historial/page.tsx       # Historial
│   ├── alertas/page.tsx         # Alertas
│   ├── gestion/page.tsx         # Gestión
│   ├── layout.tsx               # Layout y metadata
│   └── globals.css              # Estilos y responsive
├── components/
│   ├── greenhouse.tsx           # Sesión, login y vistas principales
│   ├── management.tsx           # Cultivos, umbrales, dispositivos, riego y usuarios
│   ├── history-chart.tsx        # Gráfica SVG
│   └── intro-screen.tsx         # Animación de bienvenida
└── lib/
    ├── invernadero-api.ts       # Tipos y cliente HTTP del backend
    └── mock-data.ts             # Tipos/datos auxiliares de presentación
```

## 10. Ejecutar localmente

Desde PowerShell, en la carpeta del frontend:

```powershell
cd "C:\Users\JUSTIN.2\Documents\Codex\2026-10-23\https-www-figma-com-design-wijy6vebmmcoslkysrlm41\outputs\llervabuena"
npm install
npm run dev
```

Abrir `http://localhost:3000`. Para generar la salida de producción, el proyecto tiene `npm run build`; Vercel ejecuta `npm run build` al desplegar.

## 11. Configuración de despliegue

- `next.config.ts` configura la exportación estática de Next.js.
- `vercel.json` identifica Next.js como framework y fija `npm run build` como comando de compilación.
- La URL pública principal es `https://llervabuena.vercel.app`.
- La URL base de Render está configurada en el cliente HTTP y apunta al servicio backend citado arriba.
- La conexión entre Render y Supabase se configura en el backend con variables de entorno como `DATABASE_URL` (o variables `DB_*`) y `JWT_SECRET`. Esos valores se configuran en el servicio de Render; no se escriben aquí ni se entregan al navegador.

## 12. Archivos de referencia

- Frontend: `src/components/greenhouse.tsx`, `src/components/management.tsx`, `src/lib/invernadero-api.ts`.
- Configuración web: `package.json`, `next.config.ts`, `vercel.json`.
- Backend que se revisó para documentar la integración: `C:\Users\JUSTIN.2\Downloads\invernadero_backend-main\invernadero_backend-main`.
- La conexión real de producción debe confirmarse en los paneles de Vercel, Render y Supabase; el código del frontend por sí solo no puede comprobar los valores secretos ni el estado administrativo de esos servicios.
