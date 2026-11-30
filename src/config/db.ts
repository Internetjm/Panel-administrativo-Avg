import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import { env } from './env';

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    const dbPath = env.DB_PATH;
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    // Run schema
    initializeSchema(db);

    // Seed default administrative user & initial categories
    bootstrapDatabase(db);
  }
  return db;
}

function initializeSchema(database: Database.Database) {
  const schemaSqlPath = path.join(process.cwd(), 'src', 'db', 'schema.sql');
  if (fs.existsSync(schemaSqlPath)) {
    const sql = fs.readFileSync(schemaSqlPath, 'utf8');
    database.exec(sql);
  } else {
    console.error('schema.sql file not found at:', schemaSqlPath);
  }

  // Safe migrations for table alterations
  try {
    database.exec("ALTER TABLE wallpapers ADD COLUMN creado_por TEXT DEFAULT 'admin'");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE wallpapers ADD COLUMN usuario_id INTEGER DEFAULT 1");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE wallpapers ADD COLUMN cuenta_id INTEGER DEFAULT NULL");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE wallpapers ADD COLUMN tiene_regalo INTEGER DEFAULT 0");
  } catch (_) {}
  try {
    database.exec("UPDATE wallpapers SET tiene_regalo = 0, cuenta_id = NULL WHERE es_premium = 0");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE categorias ADD COLUMN creada_por TEXT DEFAULT 'admin'");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE categorias ADD COLUMN usuario_id INTEGER DEFAULT 1");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE categorias_cuentas ADD COLUMN message_thread_id INTEGER DEFAULT 0");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE categorias_cuentas ADD COLUMN chat_id TEXT DEFAULT ''");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE cuentas_regalo ADD COLUMN telegram_message_id TEXT DEFAULT ''");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE cuentas_regalo ADD COLUMN telegram_chat_id TEXT DEFAULT ''");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE cuentas_regalo ADD COLUMN telegram_thread_id INTEGER DEFAULT 0");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE cuentas_regalo ADD COLUMN limite_entregas INTEGER DEFAULT 1");
  } catch (_) {}
  try {
    database.exec("ALTER TABLE cuentas_regalo ADD COLUMN total_entregas INTEGER DEFAULT 0");
  } catch (_) {}
  try {
    database.exec(`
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
    `);
  } catch (_) {}
  try {
    database.exec(`
      INSERT OR IGNORE INTO cuentas_wallpapers (cuenta_id, wallpaper_id)
      SELECT id, wallpaper_id FROM cuentas_regalo WHERE wallpaper_id IS NOT NULL AND wallpaper_id > 0;
    `);
  } catch (_) {}
  try {
    database.exec(`
      UPDATE cuentas_regalo SET total_entregas = (
        SELECT COUNT(*) FROM historial_entregas_cuentas WHERE cuenta_id = cuentas_regalo.id AND estado_envio != 'ERROR'
      ) WHERE total_entregas = 0;
    `);
  } catch (_) {}

  // Safe migrations for Archivos .dark module
  try {
    database.exec(`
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
    `);
  } catch (_) {}

  try {
    database.exec(`ALTER TABLE operadores_moviles ADD COLUMN pais TEXT DEFAULT 'Colombia';`);
  } catch (_) {}
  try {
    database.exec(`ALTER TABLE operadores_moviles ADD COLUMN pais_codigo TEXT DEFAULT 'CO';`);
  } catch (_) {}
  try {
    database.exec(`ALTER TABLE operadores_moviles ADD COLUMN bandera TEXT DEFAULT '🇨🇴';`);
  } catch (_) {}

  try {
    database.exec(`
      CREATE TABLE IF NOT EXISTS tipos_configuracion (
        id                INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo            TEXT NOT NULL UNIQUE,
        nombre            TEXT NOT NULL,
        descripcion       TEXT DEFAULT '',
        campos_editables  TEXT NOT NULL DEFAULT '[]',
        activo            INTEGER NOT NULL DEFAULT 1,
        creado_en         TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
    `);
  } catch (_) {}

  try {
    database.exec(`
      CREATE TABLE IF NOT EXISTS configuraciones_dark (
        id                INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre            TEXT NOT NULL,
        tipo_id           INTEGER NOT NULL,
        operador_id       INTEGER DEFAULT NULL,
        config_json       TEXT NOT NULL,
        notas             TEXT DEFAULT '',
        activo            INTEGER NOT NULL DEFAULT 1,
        limite_entregas   INTEGER NOT NULL DEFAULT 0,
        total_entregas    INTEGER NOT NULL DEFAULT 0,
        creado_por        TEXT NOT NULL DEFAULT 'admin',
        creado_en         TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        actualizado_en    TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (tipo_id) REFERENCES tipos_configuracion(id) ON DELETE RESTRICT,
        FOREIGN KEY (operador_id) REFERENCES operadores_moviles(id) ON DELETE SET NULL
      );
    `);
  } catch (_) {}

  try {
    database.exec(`ALTER TABLE configuraciones_dark ADD COLUMN es_manual INTEGER NOT NULL DEFAULT 0;`);
  } catch (_) {}
  try {
    database.exec(`ALTER TABLE configuraciones_dark ADD COLUMN tiempo_espera_horas INTEGER NOT NULL DEFAULT 8;`);
  } catch (_) {}

  try {
    database.exec(`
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
    `);
  } catch (_) {}

  try {
    database.exec(`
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
    `);
  } catch (_) {}

  // Safe migrations for Solicitudes Manuales y Chat con Temas en Telegram
  try {
    database.exec(`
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
    `);
  } catch (_) {}

  try {
    database.exec(`
      CREATE TABLE IF NOT EXISTS reportes_soporte (
        id                    INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id             TEXT NOT NULL,
        descripcion           TEXT NOT NULL,
        imagen_url            TEXT DEFAULT NULL,
        telegram_topic_id     INTEGER DEFAULT NULL,
        telegram_chat_id      TEXT DEFAULT NULL,
        estado                TEXT NOT NULL DEFAULT 'pendiente', -- 'pendiente', 'en_atencion', 'resuelto', 'cerrado'
        ip                    TEXT DEFAULT NULL,
        user_agent            TEXT DEFAULT NULL,
        creado_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        actualizado_en        TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
      CREATE INDEX IF NOT EXISTS idx_rep_soporte_device ON reportes_soporte(device_id, estado);
      CREATE INDEX IF NOT EXISTS idx_rep_soporte_topic ON reportes_soporte(telegram_topic_id);

      CREATE TABLE IF NOT EXISTS mensajes_soporte (
        id                    INTEGER PRIMARY KEY AUTOINCREMENT,
        reporte_id            INTEGER NOT NULL,
        remitente             TEXT NOT NULL, -- 'usuario' | 'admin'
        mensaje               TEXT NOT NULL,
        imagen_url            TEXT DEFAULT NULL,
        telegram_message_id   INTEGER DEFAULT NULL,
        creado_en             TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        FOREIGN KEY (reporte_id) REFERENCES reportes_soporte(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_msg_soporte ON mensajes_soporte(reporte_id);
    `);
  } catch (_) {}

  // Safe migration: mark old .dark configs as legacy = 1
  try {
    database.exec(`ALTER TABLE configuraciones_dark ADD COLUMN legacy INTEGER NOT NULL DEFAULT 0;`);
  } catch (_) {}
  try {
    database.exec(`UPDATE configuraciones_dark SET legacy = 1 WHERE legacy = 0;`);
  } catch (_) {}

  // Safe creation of new .avg tables
  try {
    database.exec(`
      CREATE TABLE IF NOT EXISTS plantillas_avg (
        id                    INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre                TEXT NOT NULL,
        protocolo             TEXT NOT NULL,
        tunnel_type           INTEGER NOT NULL DEFAULT 7,
        operador_id           INTEGER DEFAULT NULL,
        operador_nombre       TEXT DEFAULT '',
        operador_bandera      TEXT DEFAULT '',
        flag                  TEXT DEFAULT 'co',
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

      CREATE TABLE IF NOT EXISTS cuentas_dispositivo (
        id                    INTEGER PRIMARY KEY AUTOINCREMENT,
        device_uuid           TEXT NOT NULL,
        plantilla_id          INTEGER NOT NULL,
        usuario               TEXT NOT NULL,
        clave                 TEXT NOT NULL,
        expira_en             INTEGER NOT NULL,
        estado                TEXT NOT NULL DEFAULT 'activa',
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

      -- 17. Multi-VPS AVG VPN Catalog & Orchestrator tables (jm_api.py integration)
      CREATE TABLE IF NOT EXISTS avg_vps_servers (
        id              TEXT PRIMARY KEY,
        name            TEXT NOT NULL,
        url             TEXT NOT NULL,
        api_key_enc     TEXT NOT NULL DEFAULT '',
        api_key_hint    TEXT NOT NULL DEFAULT '',
        enabled         INTEGER NOT NULL DEFAULT 1,
        weight          INTEGER NOT NULL DEFAULT 1,
        notes           TEXT NOT NULL DEFAULT '',
        last_info_json  TEXT DEFAULT NULL,
        last_checked_at TEXT DEFAULT NULL,
        created_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        updated_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
      CREATE INDEX IF NOT EXISTS idx_avg_vps_enabled ON avg_vps_servers(enabled);

      CREATE TABLE IF NOT EXISTS avg_vpn_profiles (
        id              TEXT PRIMARY KEY,
        name            TEXT NOT NULL,
        country         TEXT NOT NULL,
        carrier         TEXT NOT NULL,
        method          TEXT NOT NULL,
        enabled         INTEGER NOT NULL DEFAULT 1,
        vps_ids_json    TEXT NOT NULL DEFAULT '[]',
        strategy        TEXT NOT NULL DEFAULT 'round_robin',
        rr_cursor       INTEGER NOT NULL DEFAULT 0,
        front           TEXT NOT NULL DEFAULT '{DOMAIN}',
        port            INTEGER NOT NULL DEFAULT 443,
        sni             TEXT NOT NULL DEFAULT '',
        payload         TEXT NOT NULL DEFAULT '',
        proxy_host      TEXT NOT NULL DEFAULT '',
        proxy_port      INTEGER NOT NULL DEFAULT 0,
        dns_resolver    TEXT NOT NULL DEFAULT '',
        udp_up          TEXT NOT NULL DEFAULT '',
        udp_down        TEXT NOT NULL DEFAULT '',
        v2_json         TEXT NOT NULL DEFAULT '{}',
        notes           TEXT NOT NULL DEFAULT '',
        created_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        updated_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
      );
      CREATE INDEX IF NOT EXISTS idx_avg_prof_country_carrier ON avg_vpn_profiles(country, carrier);
      CREATE INDEX IF NOT EXISTS idx_avg_prof_method ON avg_vpn_profiles(method);
      CREATE INDEX IF NOT EXISTS idx_avg_prof_enabled ON avg_vpn_profiles(enabled);

      CREATE TABLE IF NOT EXISTS avg_generation_history (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at      TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        profile_id      TEXT NOT NULL,
        profile_name    TEXT NOT NULL,
        country         TEXT NOT NULL,
        carrier         TEXT NOT NULL,
        method          TEXT NOT NULL,
        vps_id          TEXT NOT NULL,
        vps_name        TEXT NOT NULL,
        username        TEXT NOT NULL,
        expires_at      TEXT NOT NULL DEFAULT '',
        source          TEXT NOT NULL DEFAULT 'public_api'
      );
      CREATE INDEX IF NOT EXISTS idx_avg_gen_hist_created ON avg_generation_history(created_at);
      CREATE INDEX IF NOT EXISTS idx_avg_gen_hist_profile ON avg_generation_history(profile_id);
      CREATE INDEX IF NOT EXISTS idx_avg_gen_hist_vps ON avg_generation_history(vps_id);
    `);
  } catch (_) {}

  // 18. Strict 1-to-1 association between wallpapers and avg_vpn_profiles (avg_profile_id)
  try {
    const wallCols = database.prepare("PRAGMA table_info(wallpapers)").all() as any[];
    const hasAvgProfileId = wallCols.some(c => c.name === 'avg_profile_id');
    if (!hasAvgProfileId) {
      database.exec('ALTER TABLE wallpapers ADD COLUMN avg_profile_id TEXT DEFAULT NULL');
    }
    database.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_wallpapers_avg_profile_id_unique
      ON wallpapers(avg_profile_id)
      WHERE avg_profile_id IS NOT NULL AND avg_profile_id != '';
    `);
  } catch (_) {}
}

function bootstrapDatabase(database: Database.Database) {
  // 1. Check if an admin user exists
  const adminCount = database.prepare('SELECT COUNT(*) as count FROM usuarios_admin').get() as { count: number };
  if (adminCount.count === 0) {
    const adminUser = env.ADMIN_USER;
    let passwordHash = env.ADMIN_PASSWORD_HASH;

    if (!passwordHash) {
      const initialPassword = env.ADMIN_INITIAL_PASSWORD || 'admin123';
      const salt = bcrypt.genSaltSync(12);
      passwordHash = bcrypt.hashSync(initialPassword, salt);
      console.log(`[BOOTSTRAP] Usuario admin inicial creado: "${adminUser}" con contraseña por defecto.`);
    }

    const insertAdmin = database.prepare(`
      INSERT INTO usuarios_admin (usuario, password_hash, nombre, email, rol, activo)
      VALUES (?, ?, ?, ?, 'SUPERADMIN', 1)
    `);
    insertAdmin.run(adminUser, passwordHash, 'Super Administrador AVG', 'admin@avgwallpapers.com');
  }

  // 2. Categories and accounts start completely blank (created by admin from scratch)

  // 3. Default configuration parameters
  const insertConfig = database.prepare(`
    INSERT OR IGNORE INTO configuracion (clave, valor, descripcion)
    VALUES (?, ?, ?)
  `);
  insertConfig.run('app_name', 'AVG WALLPAPERS', 'Nombre oficial de la aplicación móvil');
  insertConfig.run('min_app_version', '1.0.0', 'Versión mínima requerida de la app Flutter');
  insertConfig.run('ads_enabled', 'true', 'Habilitar o deshabilitar anuncios recompensados para wallpapers premium');
  insertConfig.run('telegram_storage_active', env.TELEGRAM_BOT_TOKEN ? 'true' : 'false', 'Estado de sincronización con Telegram');
  insertConfig.run('telegram_bot_token', env.TELEGRAM_BOT_TOKEN || '', 'Token del Bot de Telegram (@BotFather)');
  insertConfig.run('telegram_chat_id', env.TELEGRAM_CHAT_ID || '', 'Chat ID del Supergrupo con Temas de Telegram');
  insertConfig.run('telegram_storage_mode', env.TELEGRAM_STORAGE_MODE || 'document', 'Modo de almacenamiento en Telegram (document o photo)');
  insertConfig.run('telegram_accounts_chat_id', env.TELEGRAM_CHAT_ID || '', 'Chat ID del Supergrupo con Foros para Cuentas & Regalos');
  insertConfig.run('telegram_accounts_bot_token', env.TELEGRAM_BOT_TOKEN || '', 'Token del Bot para Cuentas (o usar el bot principal)');
  insertConfig.run('telegram_accounts_sync_active', 'true', 'Publicar automáticamente cuentas en los temas del supergrupo');
  insertConfig.run('gemini_api_key', env.GEMINI_API_KEY || '', 'Clave de Google Gemini API para análisis y descripciones automáticas');
  insertConfig.run('darktunnel_api_url', 'http://127.0.0.1:8000', 'URL de la API externa en Python para cifrado/descifrado de archivos .dark');
  insertConfig.run('darktunnel_api_key', '', 'API Key opcional para header X-API-Key en peticiones a la API VPS');
  insertConfig.run('telegram_manual_bot_token', '8694556189:AAEjzMCjVGj1JJe5Fg7Wv460ULNzNBATV4w', 'Token de Telegram para el bot de Solicitudes Manuales y Chat');
  insertConfig.run('telegram_manual_chat_id', '-1004303816573', 'Chat ID del Supergrupo con Temas/Foros para Solicitudes Manuales');
  insertConfig.run('telegram_manual_enabled', 'true', 'Crear tema en Telegram para cada solicitud manual de archivo personalizado');

  // 4. Seed default configuration types (V2Ray/VMESS, SSH, SSL, Direct, HCR, BHTTP, UDP, SlowDNS)
  const defaultTypes = [
    {
      codigo: 'V2RAY_VMESS',
      nombre: 'V2Ray / VMESS WebSocket TLS',
      descripcion: 'Plantilla para túneles V2Ray/VMESS con soporte para WebSocket, TLS y CDN/SNI.',
      campos: [
        { clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (Timestamp ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' },
        { clave: 'address', etiqueta: 'IP / Dominio Servidor (address)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.V2RayConfig.EncryptedConfig.outbounds[0].settings.vnext[0].address', tipo: 'text' },
        { clave: 'id', etiqueta: 'UUID de Usuario (id)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.V2RayConfig.EncryptedConfig.outbounds[0].settings.vnext[0].users[0].id', tipo: 'text' },
        { clave: 'serverName', etiqueta: 'SNI (serverName)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.V2RayConfig.EncryptedConfig.outbounds[0].streamSettings.tlsSettings.serverName', tipo: 'text' },
        { clave: 'Host', etiqueta: 'Header Host WS (Host)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.V2RayConfig.EncryptedConfig.outbounds[0].streamSettings.wsSettings.headers.Host', tipo: 'text' }
      ]
    },
    {
      codigo: 'SSH',
      nombre: 'SSH Direct / Proxy',
      descripcion: 'Túnel SSH tradicional con host, puerto, credenciales de usuario y proxy HTTP/Squid.',
      campos: [
        { clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (Timestamp ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' },
        { clave: 'ssh_host', etiqueta: 'Host / IP Servidor SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedHost', tipo: 'text' },
        { clave: 'ssh_port', etiqueta: 'Puerto SSH (ej. 22 o 80)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPort', tipo: 'text' },
        { clave: 'ssh_username', etiqueta: 'Usuario SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedUsername', tipo: 'text' },
        { clave: 'ssh_password', etiqueta: 'Contraseña SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPassword', tipo: 'password' },
        { clave: 'proxy_host', etiqueta: 'Host Proxy Remoto (Opcional)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedProxyHost', tipo: 'text' },
        { clave: 'proxy_port', etiqueta: 'Puerto Proxy Remoto', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedProxyPort', tipo: 'text' }
      ]
    },
    {
      codigo: 'SSL',
      nombre: 'SSH SSL / TLS (Stunnel)',
      descripcion: 'Túnel SSH encapsulado en SSL/TLS mediante SNI y certificado seguro (Stunnel).',
      campos: [
        { clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (Timestamp ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' },
        { clave: 'sni', etiqueta: 'SNI / Spoof Server Name', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedServerNameIndication', tipo: 'text' },
        { clave: 'ssh_host', etiqueta: 'Host Servidor SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedHost', tipo: 'text' },
        { clave: 'ssh_port', etiqueta: 'Puerto SSL/SSH (ej. 443)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPort', tipo: 'text' },
        { clave: 'ssh_username', etiqueta: 'Usuario SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedUsername', tipo: 'text' },
        { clave: 'ssh_password', etiqueta: 'Contraseña SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPassword', tipo: 'password' }
      ]
    },
    {
      codigo: 'DIRECT',
      nombre: 'Direct Inject (Payload)',
      descripcion: 'Conexión directa mediante inyección de cabecera HTTP Payload sin proxy intermedio.',
      campos: [
        { clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (Timestamp ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' },
        { clave: 'payload', etiqueta: 'Payload HTTP Custom Inject', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedPayload', tipo: 'textarea' },
        { clave: 'ssh_host', etiqueta: 'Host Servidor SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedHost', tipo: 'text' },
        { clave: 'ssh_port', etiqueta: 'Puerto SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPort', tipo: 'text' },
        { clave: 'ssh_username', etiqueta: 'Usuario SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedUsername', tipo: 'text' },
        { clave: 'ssh_password', etiqueta: 'Contraseña SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPassword', tipo: 'password' }
      ]
    },
    {
      codigo: 'HCR',
      nombre: 'HTTP Custom (HCR)',
      descripcion: 'Formato estándar HTTP Custom / HCR Tunnel con Payload, Proxy Remoto y SNI.',
      campos: [
        { clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (Timestamp ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' },
        { clave: 'payload', etiqueta: 'Payload HTTP Custom', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedPayload', tipo: 'textarea' },
        { clave: 'proxy_host', etiqueta: 'Proxy Remoto Host', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedProxyHost', tipo: 'text' },
        { clave: 'proxy_port', etiqueta: 'Proxy Remoto Puerto', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedProxyPort', tipo: 'text' },
        { clave: 'sni', etiqueta: 'SNI SSL / TLS', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedServerNameIndication', tipo: 'text' },
        { clave: 'ssh_host', etiqueta: 'Host Servidor SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedHost', tipo: 'text' },
        { clave: 'ssh_port', etiqueta: 'Puerto SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPort', tipo: 'text' },
        { clave: 'ssh_username', etiqueta: 'Usuario SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedUsername', tipo: 'text' },
        { clave: 'ssh_password', etiqueta: 'Contraseña SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPassword', tipo: 'password' }
      ]
    },
    {
      codigo: 'BHTTP',
      nombre: 'BHTTP (Bug HTTP Tunnel)',
      descripcion: 'Túnel optimizado para aprovechamiento de bugs de operadoras móviles mediante cabeceras HTTP.',
      campos: [
        { clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (Timestamp ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' },
        { clave: 'payload', etiqueta: 'Bug / Payload HTTP', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedPayload', tipo: 'textarea' },
        { clave: 'proxy_host', etiqueta: 'Host Proxy Bug CDN', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedProxyHost', tipo: 'text' },
        { clave: 'proxy_port', etiqueta: 'Puerto Proxy Bug', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedProxyPort', tipo: 'text' },
        { clave: 'ssh_host', etiqueta: 'Host Servidor SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedHost', tipo: 'text' },
        { clave: 'ssh_port', etiqueta: 'Puerto SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPort', tipo: 'text' },
        { clave: 'ssh_username', etiqueta: 'Usuario SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedUsername', tipo: 'text' },
        { clave: 'ssh_password', etiqueta: 'Contraseña SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPassword', tipo: 'password' }
      ]
    },
    {
      codigo: 'UDP',
      nombre: 'UDP Custom / BadVPN',
      descripcion: 'Túnel UDP para aplicaciones de baja latencia, gaming, llamadas VoIP y streaming.',
      campos: [
        { clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (Timestamp ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' },
        { clave: 'udp_server', etiqueta: 'Servidor UDP Host / IP', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedHost', tipo: 'text' },
        { clave: 'udp_port', etiqueta: 'Puerto UDP (ej. 7300)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPort', tipo: 'text' },
        { clave: 'udp_auth', etiqueta: 'Token / Clave de Autorización', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPassword', tipo: 'text' }
      ]
    },
    {
      codigo: 'SLOWDNS',
      nombre: 'SlowDNS / DNSTT Tunnel',
      descripcion: 'Túnel DNS para conexión libre sin saldo mediante consultas al puerto 53 (DNSTT).',
      campos: [
        { clave: 'ExpiredAtTimestamp', etiqueta: 'Expiración Base (Timestamp ms)', ruta: 'encryptedLockedConfig.LockedAppConfig.ExpiredAtTimestamp', tipo: 'number' },
        { clave: 'dns_host', etiqueta: 'DNS Host / Servidor (ej. 1.1.1.1 u 8.8.8.8)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedDnsttDnsHost', tipo: 'text' },
        { clave: 'dns_port', etiqueta: 'Puerto DNS (53)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedDnsttDnsPort', tipo: 'text' },
        { clave: 'dns_nameserver', etiqueta: 'Dominio NameServer (NS)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedDnsttServerName', tipo: 'text' },
        { clave: 'dns_pubkey', etiqueta: 'Clave Pública DNSTT (PubKey)', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.InjectConfig.EncryptedDnsttPubkey', tipo: 'text' },
        { clave: 'ssh_host', etiqueta: 'Host Servidor SSH Interno', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedHost', tipo: 'text' },
        { clave: 'ssh_port', etiqueta: 'Puerto SSH Interno', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPort', tipo: 'text' },
        { clave: 'ssh_username', etiqueta: 'Usuario SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedUsername', tipo: 'text' },
        { clave: 'ssh_password', etiqueta: 'Contraseña SSH', ruta: 'encryptedLockedConfig.EncryptedLockedConfig.SshConfig.EncryptedPassword', tipo: 'password' }
      ]
    }
  ];

  const insertTypeStmt = database.prepare(`
    INSERT INTO tipos_configuracion (codigo, nombre, descripcion, campos_editables, activo)
    VALUES (?, ?, ?, ?, 1)
  `);

  for (const t of defaultTypes) {
    const exists = database.prepare("SELECT id FROM tipos_configuracion WHERE codigo = ?").get(t.codigo);
    if (!exists) {
      insertTypeStmt.run(t.codigo, t.nombre, t.descripcion, JSON.stringify(t.campos));
    }
  }

  // 5. Seed default mobile operators classified by country (Colombia, México, Argentina, Chile, Perú, etc.)
  try {
    // Backfill any missing country/flag in existing operators
    database.exec(`
      UPDATE operadores_moviles SET pais = 'Colombia', pais_codigo = 'CO', bandera = '🇨🇴' WHERE pais IS NULL OR pais = '';
      UPDATE operadores_moviles SET nombre = 'Movistar Colombia' WHERE nombre = 'Movistar';
      UPDATE operadores_moviles SET nombre = 'Claro Colombia' WHERE nombre = 'Claro';
      UPDATE operadores_moviles SET nombre = 'Tigo Colombia' WHERE nombre = 'Tigo';
      UPDATE operadores_moviles SET nombre = 'WOM Colombia' WHERE nombre = 'Wom';
    `);
  } catch (_) {}

  const defaultOperators = [
    // Colombia 🇨🇴
    { nombre: 'Movistar Colombia', pais: 'Colombia', pais_codigo: 'CO', bandera: '🇨🇴', color: '#00a9e0', orden: 1 },
    { nombre: 'Claro Colombia', pais: 'Colombia', pais_codigo: 'CO', bandera: '🇨🇴', color: '#e60000', orden: 2 },
    { nombre: 'Tigo Colombia', pais: 'Colombia', pais_codigo: 'CO', bandera: '🇨🇴', color: '#0033a0', orden: 3 },
    { nombre: 'WOM Colombia', pais: 'Colombia', pais_codigo: 'CO', bandera: '🇨🇴', color: '#800080', orden: 4 },

    // México 🇲🇽
    { nombre: 'MOVISTAR MX', pais: 'México', pais_codigo: 'MX', bandera: '🇲🇽', color: '#00a9e0', orden: 10 },
    { nombre: 'Telcel México', pais: 'México', pais_codigo: 'MX', bandera: '🇲🇽', color: '#0033a0', orden: 11 },
    { nombre: 'AT&T México', pais: 'México', pais_codigo: 'MX', bandera: '🇲🇽', color: '#009fdb', orden: 12 },
    { nombre: 'Bait México', pais: 'México', pais_codigo: 'MX', bandera: '🇲🇽', color: '#1b365d', orden: 13 },

    // Argentina 🇦🇷
    { nombre: 'Movistar Argentina', pais: 'Argentina', pais_codigo: 'AR', bandera: '🇦🇷', color: '#00a9e0', orden: 20 },
    { nombre: 'Personal Argentina', pais: 'Argentina', pais_codigo: 'AR', bandera: '🇦🇷', color: '#0099ff', orden: 21 },
    { nombre: 'Claro Argentina', pais: 'Argentina', pais_codigo: 'AR', bandera: '🇦🇷', color: '#e60000', orden: 22 },

    // Chile 🇨🇱
    { nombre: 'Entel Chile', pais: 'Chile', pais_codigo: 'CL', bandera: '🇨🇱', color: '#002f6c', orden: 30 },
    { nombre: 'Movistar Chile', pais: 'Chile', pais_codigo: 'CL', bandera: '🇨🇱', color: '#00a9e0', orden: 31 },
    { nombre: 'WOM Chile', pais: 'Chile', pais_codigo: 'CL', bandera: '🇨🇱', color: '#800080', orden: 32 },
    { nombre: 'Claro Chile', pais: 'Chile', pais_codigo: 'CL', bandera: '🇨🇱', color: '#e60000', orden: 33 },

    // Perú 🇵🇪
    { nombre: 'Claro Perú', pais: 'Perú', pais_codigo: 'PE', bandera: '🇵🇪', color: '#e60000', orden: 40 },
    { nombre: 'Movistar Perú', pais: 'Perú', pais_codigo: 'PE', bandera: '🇵🇪', color: '#00a9e0', orden: 41 },
    { nombre: 'Entel Perú', pais: 'Perú', pais_codigo: 'PE', bandera: '🇵🇪', color: '#002f6c', orden: 42 },
    { nombre: 'Bitel Perú', pais: 'Perú', pais_codigo: 'PE', bandera: '🇵🇪', color: '#ffd100', orden: 43 },

    // Ecuador 🇪🇨
    { nombre: 'Claro Ecuador', pais: 'Ecuador', pais_codigo: 'EC', bandera: '🇪🇨', color: '#e60000', orden: 50 },
    { nombre: 'Movistar Ecuador', pais: 'Ecuador', pais_codigo: 'EC', bandera: '🇪🇨', color: '#00a9e0', orden: 51 },

    // Estados Unidos 🇺🇸
    { nombre: 'T-Mobile US', pais: 'Estados Unidos', pais_codigo: 'US', bandera: '🇺🇸', color: '#ea0a8e', orden: 60 },
    { nombre: 'Verizon US', pais: 'Estados Unidos', pais_codigo: 'US', bandera: '🇺🇸', color: '#cd040b', orden: 61 },
    { nombre: 'AT&T US', pais: 'Estados Unidos', pais_codigo: 'US', bandera: '🇺🇸', color: '#009fdb', orden: 62 },

    // Global / Otros 🌐
    { nombre: 'Global / Multi-País', pais: 'Global', pais_codigo: 'GLOBAL', bandera: '🌐', color: '#6366f1', orden: 99 },
  ];

  const insertOpStmt = database.prepare(`
    INSERT INTO operadores_moviles (nombre, color, icono, pais, pais_codigo, bandera, activo, orden)
    VALUES (?, ?, 'Radio', ?, ?, ?, 1, ?)
  `);

  for (const op of defaultOperators) {
    const existing = database.prepare('SELECT id FROM operadores_moviles WHERE UPPER(nombre) = UPPER(?)').get(op.nombre);
    if (!existing) {
      insertOpStmt.run(op.nombre, op.color, op.pais, op.pais_codigo, op.bandera, op.orden);
    } else {
      // Ensure country and flag are up to date
      database.prepare(`
        UPDATE operadores_moviles 
        SET pais = COALESCE(pais, ?), pais_codigo = COALESCE(pais_codigo, ?), bandera = COALESCE(bandera, ?)
        WHERE id = ?
      `).run(op.pais, op.pais_codigo, op.bandera, (existing as any).id);
    }
  }

  // 4. Seed initial default .avg templates if empty
  try {
    const pCount = database.prepare('SELECT COUNT(*) as count FROM plantillas_avg').get() as { count: number };
    if (pCount.count === 0) {
      const womOp = database.prepare("SELECT id, nombre, bandera FROM operadores_moviles WHERE nombre LIKE '%WOM%' LIMIT 1").get() as any;
      const movistarOp = database.prepare("SELECT id, nombre, bandera FROM operadores_moviles WHERE nombre LIKE '%Movistar%' LIMIT 1").get() as any;

      const v2rayJsonSample = JSON.stringify({
        dns: { hosts: { "domain:googleapis.cn": "googleapis.com" }, servers: ["1.1.1.1"] },
        inbounds: [
          { listen: "127.0.0.1", port: 10808, protocol: "socks", settings: { auth: "noauth", udp: true, userLevel: 8 }, sniffing: { destOverride: ["http", "tls"], enabled: false }, tag: "socks" },
          { listen: "127.0.0.1", port: 10809, protocol: "http", settings: { userLevel: 8 }, tag: "http" }
        ],
        log: { loglevel: "warning" },
        outbounds: [
          {
            tag: "proxy",
            protocol: "vmess",
            mux: { concurrency: 8, enabled: false },
            settings: {
              vnext: [{
                address: "wom.co.proxy.net",
                port: 443,
                users: [{ alterId: 0, encryption: "auto", id: "00000000-0000-0000-0000-000000000000", flow: "", level: 8, security: "auto" }]
              }]
            },
            streamSettings: {
              network: "ws",
              security: "tls",
              tlsSettings: { serverName: "free.wom.co" },
              wsSettings: { headers: { Host: "free.wom.co" }, path: "/wom-vmess" }
            }
          },
          { tag: "direct", protocol: "freedom", settings: {} },
          { tag: "block", protocol: "blackhole", settings: { response: { type: "http" } } }
        ],
        policy: { levels: { "8": { connIdle: 300, downlinkOnly: 1, handshake: 4, uplinkOnly: 1 } }, system: { statsOutboundUplink: true, statsOutboundDownlink: true } },
        routing: { domainStrategy: "IPIfNonMatch", rules: [{ type: "field", ip: ["1.1.1.1"], port: "53", outboundTag: "proxy" }] },
        stats: {}
      });

      const escapeXmlText = (str: string) => (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

      const v2rayXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE properties SYSTEM "http://java.sun.com/dtd/properties.dtd">
<properties>
<entry key="file.appVersionCode">1</entry>
<entry key="file.validade">1792632935665</entry>
<entry key="file.proteger">1</entry>
<entry key="file.pedirLogin">0</entry>
<entry key="bloquearRoot">0</entry>
<entry key="file.msg">🇨🇴 WOM ~ Vmess WS TLS</entry>
<entry key="Name">🇨🇴 WOM ~ Vmess WS TLS</entry>
<entry key="Info">Vmess WS TLS Port 443</entry>
<entry key="FLAG">co</entry>
<entry key="tunnelType">7</entry>
<entry key="isV2ray">true</entry>
<entry key="ServerIP">wom.co.proxy.net</entry>
<entry key="ServerPort">443</entry>
<entry key="ServerUser"></entry>
<entry key="ServerPass"></entry>
<entry key="ProxyIP"></entry>
<entry key="ProxyPort"></entry>
<entry key="SSLPort"></entry>
<entry key="Payload"></entry>
<entry key="SNI">free.wom.co</entry>
<entry key="Slowdns"></entry>
<entry key="Slowchave"></entry>
<entry key="Nameserver"></entry>
<entry key="UdpServer"></entry>
<entry key="UdpPort"></entry>
<entry key="UdpAuth"></entry>
<entry key="UdpObfs"></entry>
<entry key="UdpUp"></entry>
<entry key="UdpDown"></entry>
<entry key="Json">${escapeXmlText(v2rayJsonSample)}</entry>
<entry key="v2rayJson">${escapeXmlText(v2rayJsonSample)}</entry>
<entry key="ZYuHTCH">${escapeXmlText(v2rayJsonSample)}</entry>
</properties>`;

      const sshXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE properties SYSTEM "http://java.sun.com/dtd/properties.dtd">
<properties>
<entry key="file.appVersionCode">1</entry>
<entry key="file.validade">1792632935665</entry>
<entry key="file.proteger">1</entry>
<entry key="file.pedirLogin">0</entry>
<entry key="bloquearRoot">0</entry>
<entry key="file.msg">🇨🇴 Movistar ~ SSH Direct</entry>
<entry key="Name">🇨🇴 Movistar ~ SSH Direct</entry>
<entry key="Info">SSH Direct Port 22</entry>
<entry key="FLAG">co</entry>
<entry key="tunnelType">1</entry>
<entry key="isV2ray">false</entry>
<entry key="ServerIP">movistar.server.net</entry>
<entry key="ServerPort">22</entry>
<entry key="ServerUser">demo_user</entry>
<entry key="ServerPass">demo_pass</entry>
<entry key="ProxyIP"></entry>
<entry key="ProxyPort"></entry>
<entry key="SSLPort"></entry>
<entry key="Payload"></entry>
<entry key="SNI"></entry>
<entry key="Slowdns"></entry>
<entry key="Slowchave"></entry>
<entry key="Nameserver"></entry>
<entry key="UdpServer"></entry>
<entry key="UdpPort"></entry>
<entry key="UdpAuth"></entry>
<entry key="UdpObfs"></entry>
<entry key="UdpUp"></entry>
<entry key="UdpDown"></entry>
<entry key="Json"></entry>
<entry key="v2rayJson"></entry>
<entry key="ZYuHTCH"></entry>
</properties>`;

      const insStmt = database.prepare(`
        INSERT INTO plantillas_avg (
          nombre, protocolo, tunnel_type, operador_id, operador_nombre, operador_bandera,
          flag, info, file_msg, server_ip, server_port, server_user, server_pass,
          sni, json_v2ray, is_v2ray, app_version_code, proteger, pedir_login,
          bloquear_root, validade_original, contenido_xml, notas, activo, total_entregas
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, 1, 1, 0,
          0, 1792632935665, ?, ?, 1, 0
        )
      `);

      insStmt.run(
        '🇨🇴 WOM ~ Vmess WS TLS', 'V2Ray / Xray', 7, womOp?.id || null, womOp?.nombre || 'WOM Colombia', womOp?.bandera || '🇨🇴',
        'co', 'Vmess WS TLS Port 443', '🇨🇴 WOM ~ Vmess WS TLS', 'wom.co.proxy.net', 443, '', '',
        'free.wom.co', v2rayJsonSample, 1, v2rayXml, 'Plantilla inicial V2Ray Xray 26.x'
      );

      insStmt.run(
        '🇨🇴 Movistar ~ SSH Direct', 'SSH Direct', 1, movistarOp?.id || null, movistarOp?.nombre || 'Movistar Colombia', movistarOp?.bandera || '🇨🇴',
        'co', 'SSH Direct Port 22', '🇨🇴 Movistar ~ SSH Direct', 'movistar.server.net', 22, 'demo_user', 'demo_pass',
        '', '', 0, sshXml, 'Plantilla inicial SSH Direct'
      );

      console.log('[BOOTSTRAP] 2 Plantillas iniciales .avg sembradas con éxito.');
    }
  } catch (err: any) {
    console.error('[BOOTSTRAP] Error seeding plantillas_avg:', err.message);
  }
}

