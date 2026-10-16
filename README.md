# AVG Wallpapers — Backend API & Panel de Administración

API de alto rendimiento y panel de control administrativo para **AVG Wallpapers**, construido con **Node.js, Express, TypeScript, SQLite (`better-sqlite3`), Tailwind CSS, Telegram Bot API y Google Gemini AI**.

---

## 🛠️ Sistema de Solicitudes de Archivos Manuales (.dark) & Sincronización con Temas de Telegram

### 📋 Concepto y Flujo de Trabajo
En la plataforma existen **wallpapers vinculados a configuraciones que requieren configuración manual** (archivos `.dark` personalizados y especializados que la API de Python no puede autogenerar automáticamente y el administrador debe preparar a medida para el usuario).

1. **Aviso de SLA al usuario**: Al solicitar un archivo manual, la app muestra un aviso obligatorio:
   > **"Por favor espere en el transcurso de 8 horas para que le den solución."**
2. **Regla de 1 solicitud activa a la vez**: Por políticas de servicio y prevención de spam, **solo se permite una (1) solicitud activa por usuario o dispositivo (`device_id`) a la vez**. Si el usuario intenta enviar otra solicitud mientras tiene una en curso, la API responderá con `409 Conflict`.
3. **Conversación guardada en Temas de Telegram (Forum Topics)**:
   - Para no sobrecargar el almacenamiento SQLite con miles de mensajes de chat, cada solicitud crea automáticamente un **Topic (Tema)** en un Supergrupo de Telegram:
     `[Usuario] - [DD/MM/AAAA] (#[ID])` (ejemplo: `Juanito - 15/10/2026 (#1)`).
   - Todos los mensajes enviados por el usuario desde la APK y las respuestas del administrador se sincronizan en ese Topic de Telegram.
4. **Entrega del archivo y cierre inmediato del chat**:
   - El administrador adjunta el archivo `.dark` terminado desde el panel administrativo (el archivo también se sube como documento al Topic de Telegram).
   - El usuario recibe la notificación en su app móvil y presiona **"Descargar Archivo"**.
   - **En cuanto el usuario confirma la descarga, de inmediato la solicitud pasa a estado `completado`, el chat se cierra y el Topic en Telegram se cierra automáticamente** (`closeForumTopic`).

---

## 🤖 Configuración del Bot y Supergrupo de Telegram con Temas

El sistema permite configurar un Bot y un Supergrupo dedicado exclusivamente a las solicitudes manuales:

1. **Crear el Bot**:
   - En Telegram, abre una conversación con [@BotFather](https://t.me/BotFather) y envía `/newbot`.
   - Asigna un nombre y un username (ej. `AvgManualFilesBot`).
   - Copia el **HTTP API Token** generado.
2. **Crear el Supergrupo y Activar Temas (Topics)**:
   - Crea un nuevo grupo en Telegram (ej: `AVG - Solicitudes de Archivos .dark`).
   - Ve a los ajustes del grupo y activa la opción **"Temas" (Topics / Forum)**.
   - Agrega tu bot al grupo y asígnalo como **Administrador** con permisos para **Administrar Temas** (`can_manage_topics`).
   - Obtén el Chat ID del grupo (generalmente inicia con `-100`, ej. `-1002345678901`).
3. **Configuración en el Panel**:
   - Ingresa al Panel Administrativo > Pestaña **Archivos .dark** > Subpestaña **Solicitudes Manuales**.
   - En la tarjeta **"Sincronización con Temas en Telegram"**, ingresa el Bot Token y el Chat ID.
   - Haz clic en **"Probar Conexión"** para verificar que el bot y el supergrupo tengan soporte para foros/temas activo.
   - Guarda los ajustes.

---

## 📡 Endpoints de la API Creados

### 1. Clientes Públicos (App Móvil Flutter / APK)

Prefijos disponibles: `/api/public/files/manual-requests` y `/api/archivos/solicitudes`

#### `GET /api/public/files/manual-requests/manual-options`
Obtiene la lista de configuraciones manuales activas, wallpapers vinculados que requieren archivo personalizado, operadores móviles y los textos de compromiso SLA.
- **Respuesta (200 OK)**:
```json
{
  "codigo": 0,
  "mensaje": "Opciones de configuraciones manuales recuperadas.",
  "data": {
    "wallpapers": [
      {
        "cod_wallpaper": 11,
        "nombre": "Cyberpunk Neon Dark VIP",
        "categoria": "Anime",
        "url_imagen": "https://...",
        "configuracion_id": 1,
        "configuracion_nombre": "Movistar VIP Ultra",
        "tiempo_espera_horas": 8,
        "operador_nombre": "Movistar Colombia",
        "operador_bandera": "🇨🇴",
        "operador_pais": "Colombia"
      }
    ],
    "configuraciones": [
      {
        "id": 1,
        "nombre": "Movistar VIP Ultra",
        "es_manual": 1,
        "tiempo_espera_horas": 8,
        "operador_nombre": "Movistar Colombia"
      }
    ],
    "operadores": [
      { "id": 1, "nombre": "Movistar Colombia", "bandera": "🇨🇴", "pais": "Colombia" }
    ],
    "aviso_espera": "Por favor espere en el transcurso de 8 horas para que le den solución.",
    "tiempo_espera_horas_default": 8,
    "regla_solicitud": "Solo se permite una (1) solicitud de archivo personalizada a la vez por dispositivo."
  }
}
```

#### `GET /api/public/files/manual-requests/active?device_id={DEVICE_ID}`
Consulta si el dispositivo actual tiene una solicitud activa (`pendiente`, `en_proceso` o `entregado`) y recupera su estado, archivo listo y mensajes del chat.
- **Parámetros Query o Header**: `device_id` o Header `x-device-id`.
- **Respuesta (200 OK con solicitud)**:
```json
{
  "codigo": 0,
  "mensaje": "Solicitud activa recuperada.",
  "data": {
    "id": 1,
    "device_id": "DEVICE-APK-1234",
    "usuario_nombre": "Juanito",
    "estado": "pendiente",
    "aviso_espera": "Por favor espere en el transcurso de 8 horas para que le den solución.",
    "tiempo_espera_horas": 8,
    "tiene_archivo_listo": false,
    "mensajes": [
      { "id": 1, "remitente": "usuario", "mensaje": "Solicitud inicial", "creado_en": "2026-10-15 12:00:00" }
    ]
  }
}
```
- **Respuesta (200 OK sin solicitud activa)**: `data: null`.

#### `POST /api/public/files/manual-requests`
Crea una nueva solicitud de archivo manual. **Aplica validación estricta de 1 solicitud a la vez**. Si el supergrupo de Telegram está configurado, crea automáticamente el Tema en Telegram.
- **Cuerpo de la Petición**:
```json
{
  "device_id": "DEVICE-APK-1234",
  "usuario_nombre": "Juanito",
  "contacto": "+57 300 123 4567",
  "configuracion_id": 1,
  "wallpaper_id": 11,
  "operador_id": 1,
  "detalles_usuario": "Necesito archivo para zona rural en puerto 443"
}
```
- **Respuesta (201 Created)**:
```json
{
  "codigo": 0,
  "mensaje": "Solicitud enviada con éxito. Por favor espera en el transcurso de 8 horas para que le den solución.",
  "data": {
    "id": 1,
    "estado": "pendiente",
    "aviso_espera": "Por favor espere en el transcurso de 8 horas para que le den solución.",
    "telegram_topic_creado": true
  }
}
```
- **Respuesta si ya tiene una solicitud activa (409 Conflict)**:
```json
{
  "codigo": 2,
  "mensaje": "Solo se permite una solicitud activa a la vez. Ya tienes una solicitud en proceso. Por favor espera a que te den solución y descargues tu archivo."
}
```

#### `GET /api/public/files/manual-requests/:id/messages`
Obtiene los mensajes del chat de la solicitud. Requiere `device_id` o `x-device-id`.

#### `POST /api/public/files/manual-requests/:id/message`
El usuario envía un mensaje dentro del chat de su solicitud activa. Se sincroniza de inmediato con el Topic de Telegram correspondiente.
- **Headers**: `x-device-id: {DEVICE_ID}`
- **Cuerpo**: `{ "mensaje": "Hola admin, ¿cómo va mi archivo?" }`

#### `GET /api/public/files/manual-requests/:id/download`
Descarga directa del archivo binario/texto `.dark` entregado por el administrador.

#### `POST /api/public/files/manual-requests/:id/download-confirm`
El usuario confirma la descarga de su archivo. **Finaliza la solicitud de inmediato (pasa a `completado`), cierra el chat y cierra el Topic en Telegram**.
- **Headers**: `x-device-id: {DEVICE_ID}`
- **Respuesta (200 OK)**:
```json
{
  "codigo": 0,
  "mensaje": "¡Archivo descargado con éxito! Tu solicitud ha sido finalizada y el chat ha sido cerrado.",
  "data": {
    "id": 1,
    "estado": "completado",
    "archivo_nombre": "juanito_movistar_1.dark",
    "descargado_en": "2026-10-15T15:30:00.000Z"
  }
}
```

---

### 2. Panel Administrativo (Protected via Bearer JWT)

Prefijos: `/api/admin/files/manual-requests` y `/api/admin/archivos/solicitudes`

#### `GET /api/admin/files/manual-requests`
Lista las solicitudes con paginación, filtros por estado (`all`, `pendiente`, `en_proceso`, `entregado`, `completado`, `cancelado`) y búsqueda `q`. Incluye contadores de resumen.

#### `GET /api/admin/files/manual-requests/:id`
Obtiene el detalle completo de la solicitud con el historial de mensajes de chat y datos del wallpaper y operador.

#### `POST /api/admin/files/manual-requests/:id/message`
El administrador envía un mensaje al usuario. Se sincroniza automáticamente con el Topic de Telegram de la conversación.
- **Cuerpo**: `{ "mensaje": "Tu archivo está casi listo, estoy probando la latencia en el VPS." }`

#### `POST /api/admin/files/manual-requests/:id/deliver`
El administrador adjunta el archivo `.dark` terminado, coloca notas opcionales y lo marca como `entregado`. **Sube el archivo como documento descargable al Topic de Telegram** y habilita la descarga para el usuario.
- **Cuerpo**:
```json
{
  "archivo_resultado": "{\"custom\":\"encrypted-dark-content\"}",
  "archivo_nombre": "juanito_movistar_vip.dark",
  "notas_admin": "Archivo optimizado para puerto 443 con SNI activo."
}
```

#### `POST /api/admin/files/manual-requests/:id/close`
Cierra o cancela manualmente una solicitud y cierra el Topic de Telegram.
- **Cuerpo**: `{ "estado": "completado" | "cancelado", "motivo": "Motivo opcional" }`

#### `GET /api/admin/files/telegram-settings`
Recupera los ajustes actuales del bot de Telegram para solicitudes manuales (token enmascarado, chat_id y estado activo).

#### `PUT /api/admin/files/telegram-settings`
Actualiza el token del bot, supergrupo chat_id y el switch de habilitación.

#### `POST /api/admin/files/telegram-settings/test`
Ejecuta una prueba de diagnóstico en tiempo real contra la API de Telegram: valida el token (`getMe`), comprueba que el bot esté en el supergrupo (`getChat`) y verifica que los temas de foro (`is_forum`) y permisos de administración (`can_manage_topics`) estén habilitados.

---

## ⚙️ Variables de Entorno (.env)

Copia el archivo `.env.example` a `.env` y configura tus credenciales:

```env
PORT=3000
NODE_ENV=production
DB_PATH=./data/avg_wallpapers.db

# Seguridad JWT
JWT_KEY=clave-secreta-jwt-de-produccion-min-32-caracteres
JWT_ISSUER=AvgWallpapersApi
JWT_AUDIENCE=AvgWallpapersClients
JWT_ACCESS_MINUTES=60
JWT_REFRESH_DAYS=14

# Bootstrap Admin
ADMIN_USER=admin_avg
ADMIN_INITIAL_PASSWORD=AvgSecure_Admin_2026!

# Telegram Bot API (General / Wallpapers)
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN
TELEGRAM_CHAT_ID=-1001234567890
TELEGRAM_STORAGE_MODE=document

# Telegram Bot API para Solicitudes Manuales y Chat (Opcional, puede usar el bot general)
TELEGRAM_MANUAL_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrsTUVwxyz_SAMPLE_TOKEN
TELEGRAM_MANUAL_CHAT_ID=-1002345678901
TELEGRAM_MANUAL_ENABLED=true

# Google Gemini AI
GEMINI_API_KEY=AIzaSyTuClaveDeGoogleGemini

# API Python Externa para Dark Tunnel en VPS
DARKTUNNEL_API_URL=http://127.0.0.1:8000
DARKTUNNEL_API_KEY=

# CORS y Límites
CORS_ORIGINS=https://admin.avgwallpapers.com,https://avgwallpapers.com
MAX_FILE_SIZE_MB=15
```

---

## 🏃 Ejecución y Despliegue

### Desarrollo
```bash
npm run dev
```

### Compilación para Producción
```bash
npm run build
```

### Iniciar en Producción
```bash
npm start
```
