<?php
/**
 * Configuración de Base de Datos MySQL para XAMPP (local) y Hostinger (producción).
 *
 * RECOMENDADO PARA PRODUCCIÓN EN HOSTINGER (evita perder tu contraseña al actualizar archivos):
 * Opción A (Más segura): Crea un archivo llamado `dulce_hogar_config.php` UN NIVEL ARRIBA
 *   de `public_html/` (en la raíz de tu hosting) con tus constantes DB_*.
 * Opción B: Copia `config.local.example.php` como `config.local.php` dentro de `api/`.
 */

$externalConfig = dirname(__DIR__, 2) . '/dulce_hogar_config.php';
$localConfig = __DIR__ . '/config.local.php';

if (is_file($externalConfig)) {
    require_once $externalConfig;
} elseif (is_file($localConfig)) {
    require_once $localConfig;
}

if (!defined('DB_HOST')) define('DB_HOST', '127.0.0.1');
if (!defined('DB_PORT')) define('DB_PORT', '3306');
if (!defined('DB_NAME')) define('DB_NAME', 'dulce_hogar');
if (!defined('DB_USER')) define('DB_USER', 'root');
if (!defined('DB_PASS')) define('DB_PASS', '');
if (!defined('DB_CHARSET')) define('DB_CHARSET', 'utf8mb4');
if (!defined('APP_DEBUG')) define('APP_DEBUG', false);
