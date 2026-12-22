-- Base de datos para "Dulce Hogar — Casita de Jengibre en Pareja"
-- Importa este archivo desde phpMyAdmin en XAMPP o Hostinger (opcional: room.php también crea la tabla automáticamente si ya existe la BD).

CREATE DATABASE IF NOT EXISTS dulce_hogar
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE dulce_hogar;

CREATE TABLE IF NOT EXISTS gingerbread_rooms (
  code VARCHAR(12) NOT NULL PRIMARY KEY,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  state_json LONGTEXT NOT NULL,
  created_at BIGINT UNSIGNED NOT NULL,
  updated_at BIGINT UNSIGNED NOT NULL,
  INDEX idx_updated_at (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
