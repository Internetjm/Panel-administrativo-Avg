-- ==============================================================================
-- AVG WALLPAPERS - SCHEMA SQLITE PRODUCCIÓN
-- ==============================================================================

-- 1. Administradores del panel web
CREATE TABLE IF NOT EXISTS usuarios_admin (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario       TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nombre        TEXT NOT NULL DEFAULT 'Administrador',
  email         TEXT NOT NULL DEFAULT '',
  rol           TEXT NOT NULL DEFAULT 'SUPERADMIN', -- 'SUPERADMIN', 'EDITOR', 'MODERATOR'
  activo        INTEGER NOT NULL DEFAULT 1,
  creado_en     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  ultimo_login  TEXT DEFAULT NULL
);

-- 2. Categorías de Wallpapers (sincronizadas con Foros / Topics de Telegram)
CREATE TABLE IF NOT EXISTS categorias (
  cod_categoria     INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre            TEXT NOT NULL UNIQUE,
  descripcion       TEXT DEFAULT '',
  icono             TEXT DEFAULT 'Sparkles',
  message_thread_id INTEGER NOT NULL DEFAULT 0,
  chat_id           TEXT NOT NULL DEFAULT '',
  activo            INTEGER NOT NULL DEFAULT 1,
  orden             INTEGER NOT NULL DEFAULT 0,
  creada_por        TEXT NOT NULL DEFAULT 'admin', -- Username del administrador que creó la categoría
  usuario_id        INTEGER DEFAULT NULL, -- ID del usuario administrador
  creado_en         TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 3. Wallpapers principales
CREATE TABLE IF NOT EXISTS wallpapers (
  cod_wallpaper           INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre                  TEXT NOT NULL,
  descripcion             TEXT DEFAULT '',
  categoria               TEXT NOT NULL,
  tags                    TEXT DEFAULT '', -- Tags separados por comas: cyberpunk, neon, tokyo
  url_imagen              TEXT NOT NULL,
  telegram_file_id        TEXT DEFAULT '',
  telegram_chat_id        TEXT DEFAULT '',
  telegram_message_id     TEXT DEFAULT '',
  telegram_file_unique_id TEXT DEFAULT '',
  es_premium              INTEGER NOT NULL DEFAULT 0, -- 0: Free, 1: Premium (Ad / Unlock)
  activo                  INTEGER NOT NULL DEFAULT 1, -- 0: Inactivo, 1: Activo
  orientacion             TEXT NOT NULL DEFAULT 'portrait', -- 'portrait', 'landscape', 'square'
  resolucion              TEXT DEFAULT '1080x1920',
  autor                   TEXT DEFAULT 'AVG Studios',
  creado_por              TEXT NOT NULL DEFAULT 'admin', -- Username del usuario que subió el fondo
  usuario_id              INTEGER DEFAULT NULL, -- ID del usuario administrador
  creado_en               TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  vistas                  INTEGER NOT NULL DEFAULT 0,
  descargas               INTEGER NOT NULL DEFAULT 0,
  favoritos               INTEGER NOT NULL DEFAULT 0
);

-- 4. Registro de vistas (con limitación para evitar conteo abusivo)
CREATE TABLE IF NOT EXISTS wallpaper_vistas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  wallpaper_id  INTEGER NOT NULL,
  ip_hash       TEXT NOT NULL,
  device_id     TEXT DEFAULT '',
  fecha         TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(cod_wallpaper) ON DELETE CASCADE
);

-- 5. Registro de descargas
CREATE TABLE IF NOT EXISTS wallpaper_descargas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  wallpaper_id  INTEGER NOT NULL,
  ip_hash       TEXT NOT NULL,
  device_id     TEXT DEFAULT '',
  fecha         TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(cod_wallpaper) ON DELETE CASCADE
);

-- 6. Favoritos de usuarios / dispositivos Flutter
CREATE TABLE IF NOT EXISTS wallpaper_favoritos (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  wallpaper_id  INTEGER NOT NULL,
  device_id     TEXT NOT NULL,
  user_id       INTEGER DEFAULT NULL,
  creado_en     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE(wallpaper_id, device_id),
  FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(cod_wallpaper) ON DELETE CASCADE
);

-- 7. Refresh Tokens para JWT seguro
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL,
  token_hash    TEXT NOT NULL UNIQUE,
  tipo          TEXT NOT NULL DEFAULT 'ADMIN', -- 'ADMIN', 'FLUTTER_USER'
  expiracion    TEXT NOT NULL,
  revocado      INTEGER NOT NULL DEFAULT 0,
  creado_en     TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 8. Auditoría de acciones administrativas
CREATE TABLE IF NOT EXISTS auditoria (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  accion        TEXT NOT NULL,
  usuario       TEXT NOT NULL,
  ip            TEXT NOT NULL,
  detalles      TEXT DEFAULT '',
  creado_en     TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 9. Configuración global clave/valor
CREATE TABLE IF NOT EXISTS configuracion (
  clave           TEXT PRIMARY KEY,
  valor           TEXT NOT NULL,
  descripcion     TEXT DEFAULT '',
  actualizado_en  TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 10. Tablas heredadas para soporte y login móvil previo
CREATE TABLE IF NOT EXISTS usuarios (
  cod_usuario   INTEGER PRIMARY KEY AUTOINCREMENT,
  ide_usuario   TEXT NOT NULL UNIQUE,
  pas_usuario   TEXT NOT NULL DEFAULT '',
  nom_usuario   TEXT NOT NULL DEFAULT '',
  cor_usuario   TEXT NOT NULL DEFAULT '',
  cod_empresa   INTEGER NOT NULL DEFAULT 1,
  nom_empresa   TEXT NOT NULL DEFAULT 'AVG Wallpapers',
  ima_usuario   TEXT NOT NULL DEFAULT '',
  ide_devices   TEXT NOT NULL DEFAULT '',
  est_usuario   TEXT NOT NULL DEFAULT 'A',
  cod_rolusua   INTEGER NOT NULL DEFAULT 2
);

CREATE TABLE IF NOT EXISTS plantillas_correo (
  cod_corplan   INTEGER PRIMARY KEY AUTOINCREMENT,
  nom_corplan   TEXT NOT NULL UNIQUE,
  bod_corplan   TEXT NOT NULL DEFAULT '',
  rec_corplan   TEXT NOT NULL DEFAULT '',
  cop_corplan   TEXT NOT NULL DEFAULT '',
  emi_corplan   TEXT NOT NULL DEFAULT '',
  nom_emiplan   TEXT NOT NULL DEFAULT '',
  asu_corplan   TEXT NOT NULL DEFAULT '',
  pas_emiplan   TEXT NOT NULL DEFAULT '',
  smt_corplan   TEXT NOT NULL DEFAULT '',
  pue_corplan   INTEGER NOT NULL DEFAULT 587,
  ssl_corplan   TEXT NOT NULL DEFAULT '',
  adj_corplan   TEXT NOT NULL DEFAULT '',
  est_corplan   TEXT NOT NULL DEFAULT 'A',
  nom_estplan   TEXT NOT NULL DEFAULT 'Activo'
);

CREATE TABLE IF NOT EXISTS codigos_verificacion (
  cod_plancod   INTEGER PRIMARY KEY AUTOINCREMENT,
  tip_proceso   TEXT NOT NULL,
  cod_correos   TEXT NOT NULL,
  fec_enviado   TEXT NOT NULL,
  fec_expirar   TEXT NOT NULL,
  num_intento   INTEGER NOT NULL DEFAULT 0,
  est_plancor   TEXT NOT NULL DEFAULT 'P',
  usu_correos   TEXT NOT NULL DEFAULT '',
  usu_telegra   TEXT NOT NULL DEFAULT '',
  cod_usuario   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vinculacion_telegram (
  ide_registr   INTEGER PRIMARY KEY AUTOINCREMENT,
  usu_telegra   TEXT NOT NULL UNIQUE,
  ide_chatbot   TEXT NOT NULL
);

-- ==============================================================================
-- 11. CATEGORÍAS DE CUENTAS (GRUPO APARTE EXCLUSIVO PARA CUENTAS DE REGALO)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS categorias_cuentas (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre        TEXT NOT NULL UNIQUE,
  descripcion   TEXT DEFAULT '',
  icono         TEXT DEFAULT 'Gift', -- 'Tv', 'Music', 'Gamepad2', 'Film', 'Sparkles', 'Shield', 'Gift'
  color         TEXT DEFAULT '#f43f5e', -- Color hex decorativo
  activo        INTEGER NOT NULL DEFAULT 1,
  orden         INTEGER NOT NULL DEFAULT 0,
  creada_por    TEXT NOT NULL DEFAULT 'admin',
  creado_en     TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- ==============================================================================
-- 12. CUENTAS DE REGALO ASOCIADAS / PREMIOS PARA WALLPAPERS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS cuentas_regalo (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  categoria_cuenta_id   INTEGER NOT NULL,
  categoria_nombre      TEXT NOT NULL DEFAULT '',
  correo                TEXT NOT NULL,
  password              TEXT NOT NULL,
  pin                   TEXT DEFAULT '', -- PIN opcional solicitado por el usuario
  notas                 TEXT DEFAULT '',
  wallpaper_id          INTEGER DEFAULT NULL, -- Si se asocia a un wallpaper específico (legacy)
  limite_entregas       INTEGER NOT NULL DEFAULT 1, -- Límite configurable de personas a las que se puede entregar
  total_entregas        INTEGER NOT NULL DEFAULT 0, -- Cantidad de personas a las que ya se entregó
  estado                TEXT NOT NULL DEFAULT 'DISPONIBLE', -- 'DISPONIBLE', 'AGOTADA', 'ENTREGADA', 'RESERVADA'
  entregada_a_email     TEXT DEFAULT NULL,
  entregada_en          TEXT DEFAULT NULL,
  creado_por            TEXT NOT NULL DEFAULT 'admin',
  creado_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  activo                INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (categoria_cuenta_id) REFERENCES categorias_cuentas(id) ON DELETE CASCADE,
  FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(cod_wallpaper) ON DELETE SET NULL
);

-- ==============================================================================
-- 12.1 ASOCIACIÓN N:M ENTRE CUENTAS Y WALLPAPERS PREMIUM
-- ==============================================================================
CREATE TABLE IF NOT EXISTS cuentas_wallpapers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  cuenta_id     INTEGER NOT NULL,
  wallpaper_id  INTEGER NOT NULL,
  creado_en     TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE(cuenta_id, wallpaper_id),
  FOREIGN KEY (cuenta_id) REFERENCES cuentas_regalo(id) ON DELETE CASCADE,
  FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(cod_wallpaper) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_cw_cuenta ON cuentas_wallpapers(cuenta_id);
CREATE INDEX IF NOT EXISTS idx_cw_wallpaper ON cuentas_wallpapers(wallpaper_id);

-- ==============================================================================
-- 13. HISTORIAL DE ENTREGAS / RECLAMOS DE PREMIOS ENVIADOS POR CORREO
-- ==============================================================================
CREATE TABLE IF NOT EXISTS historial_entregas_cuentas (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  cuenta_id           INTEGER NOT NULL,
  categoria_nombre    TEXT NOT NULL,
  correo_cuenta       TEXT NOT NULL,
  wallpaper_id        INTEGER DEFAULT NULL,
  wallpaper_nombre    TEXT DEFAULT '',
  email_destinatario  TEXT NOT NULL,
  ip_hash             TEXT DEFAULT '',
  device_id           TEXT DEFAULT '',
  estado_envio        TEXT NOT NULL DEFAULT 'ENVIADO', -- 'ENVIADO', 'SIMULADO', 'ERROR'
  detalles            TEXT DEFAULT '',
  enviado_en          TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- --- ÍNDICES PARA ALTO RENDIMIENTO EN CONSULTAS FLUTTER ---
CREATE INDEX IF NOT EXISTS idx_wallpapers_categoria ON wallpapers(categoria);
CREATE INDEX IF NOT EXISTS idx_wallpapers_activo ON wallpapers(activo);
CREATE INDEX IF NOT EXISTS idx_wallpapers_es_premium ON wallpapers(es_premium);
CREATE INDEX IF NOT EXISTS idx_wallpapers_creado_en ON wallpapers(creado_en);
CREATE INDEX IF NOT EXISTS idx_wallpapers_vistas ON wallpapers(vistas);
CREATE INDEX IF NOT EXISTS idx_wallpapers_descargas ON wallpapers(descargas);
CREATE INDEX IF NOT EXISTS idx_wallpapers_favoritos ON wallpapers(favoritos);
CREATE INDEX IF NOT EXISTS idx_categorias_nombre ON categorias(nombre);
CREATE INDEX IF NOT EXISTS idx_categorias_orden ON categorias(orden);
CREATE INDEX IF NOT EXISTS idx_favoritos_device ON wallpaper_favoritos(device_id);
CREATE INDEX IF NOT EXISTS idx_vistas_hash ON wallpaper_vistas(wallpaper_id, ip_hash);
CREATE INDEX IF NOT EXISTS idx_descargas_hash ON wallpaper_descargas(wallpaper_id, ip_hash);

-- ==============================================================================
-- 14. MÓDULO ARCHIVOS (.DARK) / DARK TUNNEL CONFIGS
-- ==============================================================================

-- 14.1 Operadores Móviles (Tigo, Movistar, Wom, Claro, Telcel, etc. clasificados por país)
CREATE TABLE IF NOT EXISTS operadores_moviles (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre      TEXT NOT NULL UNIQUE,
  color       TEXT DEFAULT '#6366f1',
  icono       TEXT DEFAULT 'Radio',
  pais        TEXT DEFAULT 'Colombia',
  pais_codigo TEXT DEFAULT 'CO',
  bandera     TEXT DEFAULT '🇨🇴',
  activo      INTEGER NOT NULL DEFAULT 1,
  orden       INTEGER NOT NULL DEFAULT 0,
  creado_en   TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 14.2 Tipos de Configuración (V2RAY_VMESS, SSH, etc.) con sus campos editables dinámicos
CREATE TABLE IF NOT EXISTS tipos_configuracion (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo            TEXT NOT NULL UNIQUE,
  nombre            TEXT NOT NULL,
  descripcion       TEXT DEFAULT '',
  campos_editables  TEXT NOT NULL DEFAULT '[]',
  activo            INTEGER NOT NULL DEFAULT 1,
  creado_en         TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 14.3 Configuraciones Dark (.dark) completas en formato JSON
CREATE TABLE IF NOT EXISTS configuraciones_dark (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre            TEXT NOT NULL,
  tipo_id           INTEGER NOT NULL,
  operador_id       INTEGER DEFAULT NULL,
  config_json       TEXT NOT NULL,
  notas             TEXT DEFAULT '',
  activo            INTEGER NOT NULL DEFAULT 1,
  es_manual         INTEGER NOT NULL DEFAULT 0,
  tiempo_espera_horas INTEGER NOT NULL DEFAULT 8,
  limite_entregas   INTEGER NOT NULL DEFAULT 0,
  total_entregas    INTEGER NOT NULL DEFAULT 0,
  creado_por        TEXT NOT NULL DEFAULT 'admin',
  creado_en         TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  actualizado_en    TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (tipo_id) REFERENCES tipos_configuracion(id) ON DELETE RESTRICT,
  FOREIGN KEY (operador_id) REFERENCES operadores_moviles(id) ON DELETE SET NULL
);

-- 14.4 Asociación N:M entre Configuraciones y Wallpapers Premium con Horas de Duración
CREATE TABLE IF NOT EXISTS configuraciones_wallpapers (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  configuracion_id  INTEGER NOT NULL,
  wallpaper_id      INTEGER NOT NULL,
  horas_duracion    INTEGER NOT NULL DEFAULT 4,
  creado_en         TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE(configuracion_id, wallpaper_id),
  FOREIGN KEY (configuracion_id) REFERENCES configuraciones_dark(id) ON DELETE CASCADE,
  FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(cod_wallpaper) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_cw_config ON configuraciones_wallpapers(configuracion_id);
CREATE INDEX IF NOT EXISTS idx_cw_wall ON configuraciones_wallpapers(wallpaper_id);

-- 14.5 Historial de entregas / generación de archivos .dark a usuarios de Flutter
CREATE TABLE IF NOT EXISTS historial_entregas_dark (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  configuracion_id      INTEGER NOT NULL,
  configuracion_nombre  TEXT NOT NULL,
  wallpaper_id          INTEGER NOT NULL,
  wallpaper_nombre      TEXT NOT NULL,
  operador_nombre       TEXT DEFAULT '',
  horas_duracion        INTEGER NOT NULL DEFAULT 4,
  expira_en             INTEGER NOT NULL,
  device_id             TEXT NOT NULL DEFAULT '',
  ip_hash               TEXT NOT NULL DEFAULT '',
  estado                TEXT NOT NULL DEFAULT 'ENTREGADO',
  detalles              TEXT DEFAULT '',
  creado_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE INDEX IF NOT EXISTS idx_hist_dark_device ON historial_entregas_dark(device_id, wallpaper_id);
CREATE INDEX IF NOT EXISTS idx_hist_dark_expira ON historial_entregas_dark(expira_en);

-- 14.6 Solicitudes Manuales de Archivos .dark Personalizados y Chat con Temas en Telegram
CREATE TABLE IF NOT EXISTS solicitudes_manuales (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id             TEXT NOT NULL,
  usuario_nombre        TEXT NOT NULL DEFAULT 'Usuario',
  contacto              TEXT DEFAULT '',
  configuracion_id      INTEGER DEFAULT NULL,
  wallpaper_id          INTEGER DEFAULT NULL,
  operador_id           INTEGER DEFAULT NULL,
  pais                  TEXT DEFAULT 'Colombia',
  bandera               TEXT DEFAULT '🇨🇴',
  detalles_usuario      TEXT DEFAULT '',
  telegram_topic_id     INTEGER DEFAULT NULL,
  telegram_chat_id      TEXT DEFAULT NULL,
  estado                TEXT NOT NULL DEFAULT 'pendiente', -- 'pendiente', 'en_proceso', 'entregado', 'completado', 'cancelado'
  archivo_resultado     TEXT DEFAULT '',
  archivo_nombre        TEXT DEFAULT '',
  notas_admin           TEXT DEFAULT '',
  entregado_en          TEXT DEFAULT NULL,
  descargado_en         TEXT DEFAULT NULL,
  creado_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  actualizado_en        TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (configuracion_id) REFERENCES configuraciones_dark(id) ON DELETE SET NULL,
  FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(cod_wallpaper) ON DELETE SET NULL,
  FOREIGN KEY (operador_id) REFERENCES operadores_moviles(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_sol_man_device ON solicitudes_manuales(device_id, estado);
CREATE INDEX IF NOT EXISTS idx_sol_man_topic ON solicitudes_manuales(telegram_topic_id);

-- 14.7 Mensajes de chat de la solicitud sincronizados con el tema de Telegram
CREATE TABLE IF NOT EXISTS mensajes_solicitud (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  solicitud_id          INTEGER NOT NULL,
  remitente             TEXT NOT NULL, -- 'usuario' | 'admin'
  mensaje               TEXT NOT NULL,
  telegram_message_id   INTEGER DEFAULT NULL,
  creado_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (solicitud_id) REFERENCES solicitudes_manuales(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_msg_solicitud ON mensajes_solicitud(solicitud_id);

-- ==============================================================================
-- 15. MÓDULO ARCHIVOS AVG (.AVG) - JAVA PROPERTIES XML / 9 PROTOCOLOS
-- ==============================================================================

-- 15.1 Plantillas de Archivos .avg
CREATE TABLE IF NOT EXISTS plantillas_avg (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre                TEXT NOT NULL,
  protocolo             TEXT NOT NULL, -- 'SSH Direct', 'SSH Proxy / Inject', 'SSL', 'Payload + SSL', 'SlowDNS', 'UDP / Hysteria', 'V2Ray / Xray', 'BHTTP', 'HCR'
  tunnel_type           INTEGER NOT NULL DEFAULT 7, -- 1..9
  operador_id           INTEGER DEFAULT NULL,
  operador_nombre       TEXT DEFAULT '',
  operador_bandera      TEXT DEFAULT '',
  flag                  TEXT DEFAULT 'co', -- Código ISO minúscula
  info                  TEXT DEFAULT '',
  file_msg              TEXT DEFAULT '',
  server_ip             TEXT DEFAULT '',
  server_port           INTEGER DEFAULT 0,
  server_user           TEXT DEFAULT '',
  server_pass           TEXT DEFAULT '',
  proxy_ip              TEXT DEFAULT '',
  proxy_port            INTEGER DEFAULT 0,
  ssl_port              INTEGER DEFAULT 0,
  payload               TEXT DEFAULT '',
  sni                   TEXT DEFAULT '',
  slowdns               TEXT DEFAULT '',
  slowchave             TEXT DEFAULT '',
  nameserver            TEXT DEFAULT '',
  udp_server            TEXT DEFAULT '',
  udp_port              INTEGER DEFAULT 0,
  udp_auth              TEXT DEFAULT '',
  udp_obfs              TEXT DEFAULT '',
  udp_up                TEXT DEFAULT '',
  udp_down              TEXT DEFAULT '',
  json_v2ray            TEXT DEFAULT '',
  is_v2ray              INTEGER NOT NULL DEFAULT 0,
  app_version_code      INTEGER NOT NULL DEFAULT 1,
  proteger              INTEGER NOT NULL DEFAULT 1,
  pedir_login           INTEGER NOT NULL DEFAULT 0,
  bloquear_root         INTEGER NOT NULL DEFAULT 0,
  validade_original     INTEGER DEFAULT NULL,
  contenido_xml         TEXT NOT NULL,
  notas                 TEXT DEFAULT '',
  activo                INTEGER NOT NULL DEFAULT 1,
  total_entregas        INTEGER NOT NULL DEFAULT 0,
  creado_por            TEXT NOT NULL DEFAULT 'admin',
  creado_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  actualizado_en        TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (operador_id) REFERENCES operadores_moviles(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_pavg_activo ON plantillas_avg(activo);
CREATE INDEX IF NOT EXISTS idx_pavg_tunnel ON plantillas_avg(tunnel_type);
CREATE INDEX IF NOT EXISTS idx_pavg_operador ON plantillas_avg(operador_id);

-- 15.2 Asociación N:M entre Plantillas AVG y Wallpapers Premium
CREATE TABLE IF NOT EXISTS plantillas_wallpapers (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  plantilla_id          INTEGER NOT NULL,
  wallpaper_id          INTEGER NOT NULL,
  horas_duracion        INTEGER NOT NULL DEFAULT 24,
  creado_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE(plantilla_id, wallpaper_id),
  FOREIGN KEY (plantilla_id) REFERENCES plantillas_avg(id) ON DELETE CASCADE,
  FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(cod_wallpaper) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_pw_plantilla ON plantillas_wallpapers(plantilla_id);
CREATE INDEX IF NOT EXISTS idx_pw_wallpaper ON plantillas_wallpapers(wallpaper_id);

-- 15.3 Cuentas Generadas por Dispositivo (Validez 24h & Puntos de Enganche para Bot)
CREATE TABLE IF NOT EXISTS cuentas_dispositivo (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  device_uuid           TEXT NOT NULL,
  plantilla_id          INTEGER NOT NULL,
  usuario               TEXT NOT NULL,
  clave                 TEXT NOT NULL,
  expira_en             INTEGER NOT NULL, -- Epoch en milisegundos
  estado                TEXT NOT NULL DEFAULT 'activa', -- 'pendiente', 'activa', 'error', 'vencida'
  creada_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  provisionada_en       TEXT DEFAULT NULL,
  error_mensaje         TEXT DEFAULT NULL,
  meta_json             TEXT DEFAULT '{}',
  ultimo_entregado_en   TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  veces_entregada       INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (plantilla_id) REFERENCES plantillas_avg(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_cuentas_device_plantilla ON cuentas_dispositivo(device_uuid, plantilla_id, estado);
CREATE INDEX IF NOT EXISTS idx_cuentas_expira ON cuentas_dispositivo(expira_en);
CREATE INDEX IF NOT EXISTS idx_cuentas_estado ON cuentas_dispositivo(estado);

-- 15.4 Historial de Entregas / Descargas de Archivos .avg
CREATE TABLE IF NOT EXISTS historial_entregas_avg (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  plantilla_id          INTEGER NOT NULL,
  plantilla_nombre      TEXT NOT NULL,
  protocolo             TEXT NOT NULL,
  operador_nombre       TEXT DEFAULT '',
  device_uuid           TEXT NOT NULL,
  usuario               TEXT NOT NULL,
  expira_en             INTEGER NOT NULL,
  es_reentrega          INTEGER NOT NULL DEFAULT 0,
  ip_hash               TEXT NOT NULL DEFAULT '',
  creado_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
CREATE INDEX IF NOT EXISTS idx_hist_avg_device ON historial_entregas_avg(device_uuid);
CREATE INDEX IF NOT EXISTS idx_hist_avg_plantilla ON historial_entregas_avg(plantilla_id);

