# Dulce Hogar — Guía de Producción (Hostinger y XAMPP) 🎄❤️

Aplicación web 3D interactiva (React + TypeScript + Three.js + Tailwind CSS + PHP 8 + MySQL) lista para uso público en Hostinger o pruebas locales en XAMPP.

---

## 1. Requisitos en Hostinger (y checklist antes de publicar)
- **SSL / HTTPS activo:** Activa el certificado SSL gratuito de Hostinger para tu dominio. Esto es indispensable para que en celulares iPhone y Android funcionen el botón **Copiar código** y **Compartir / Guardar foto en galería**.
- **PHP 8.0+** con extensión `pdo_mysql` habilitada (activa por defecto en Hostinger).
- **Base de datos MySQL** creada en *hPanel → Bases de datos → Bases de datos MySQL*.

---

## 2. Configurar credenciales SIN riesgo de sobrescribirlas al actualizar
Cuando vuelvas a compilar con `npm run build` en el futuro, la carpeta `dist/` se regenera. Para no perder nunca tu contraseña de MySQL en Hostinger:

1. **Opción recomendada (fuera de `public_html`):**
   - En el Administrador de Archivos de Hostinger, ve a la carpeta raíz **un nivel arriba** de `public_html/`.
   - Crea ahí un archivo llamado `dulce_hogar_config.php` usando la plantilla de `public/api/config.local.example.php`:
     ```php
     <?php
     define('DB_HOST', 'localhost');
     define('DB_PORT', '3306');
     define('DB_NAME', 'u123456789_dulcehogar');
     define('DB_USER', 'u123456789_admin');
     define('DB_PASS', 'TuPasswordDeHostinger');
     define('DB_CHARSET', 'utf8mb4');
     define('APP_DEBUG', false);
     ```
2. **Opción alternativa (dentro de `api/`):**
   - Crea `api/config.local.php` en el servidor (este archivo está en `.gitignore` y no viene en `dist/`).

---

## 3. Subir a Hostinger paso a paso
1. Importa [schema.sql](public/api/schema.sql) desde phpMyAdmin de Hostinger (opcional: `room.php` crea la tabla automáticamente si la BD ya existe).
2. Ejecuta en tu computadora:
   ```bash
   npm install
   npm run build
   ```
3. Sube **todo el contenido dentro de `dist/`** (`index.html`, `manifest.webmanifest`, `icon.svg`, `assets/`, `api/` y `.htaccess`) a la carpeta `public_html/` de tu dominio.
4. En `.htaccess` (en `public_html/`), descomenta las 2 líneas de redirección `HTTPS` una vez que tu SSL esté activo.
5. Verifica entrando a `https://tudominio.com/api/room.php?action=health` — debe responder `{"ok":true,"backend":"php-mysql"}`.

---

## 4. Probar localmente con XAMPP o Vite
- **Modo rápido de desarrollo (Vite):**
  ```bash
  npm run dev
  ```
- **Modo XAMPP + MySQL:**
  1. Inicia Apache y MySQL en XAMPP.
  2. Crea la base de datos `dulce_hogar` (o importa `public/api/schema.sql`) y configura tu clave en `public/api/config.local.php` si tu usuario `root` tiene contraseña.
  3. Ejecuta `npm run build` y copia el contenido de `dist/` a `C:\xampp\htdocs\casita\`.
  4. Abre `http://localhost/casita/`.
