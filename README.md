# Dulce Hogar

[![Pruebas](https://github.com/adanharem/dulce-hogar/actions/workflows/pruebas.yml/badge.svg)](https://github.com/adanharem/dulce-hogar/actions/workflows/pruebas.yml)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6)
![Three.js](https://img.shields.io/badge/Three.js-0.176-black)
![PHP 8](https://img.shields.io/badge/PHP-8-777BB4)

Juego web en 3D para dos personas: cada quien desde su celular o computadora
construye y decora la misma casita de jengibre, y ambos ven los cambios casi al
instante.

**Demo en vivo:** [dulcehogar.stylecraft.website](https://dulcehogar.stylecraft.website/)

![Sala con dos jugadores](docs/capturas/sala.png)

## Funciones principales

- **Salas para dos:** una persona crea la sala y la otra entra con un código o
  un enlace.
- **Casita personalizable:** 6 estilos, 6 sabores de galleta, 5 techos, puertas,
  ventanas, clima e iluminación.
- **32 adornos en 3D:** se pegan sobre paredes, techo o jardín, y se mueven,
  giran y escalan con un control táctil propio.
- **Manga pastelera:** dibuja glaseado 3D sobre la casita con cinco boquillas.
- **Foto del recuerdo:** exporta la escena como polaroid o postal.
- **Modo práctica:** se puede jugar sin compañía y sin conexión a una sala.

## Capturas

| Inicio | La misma sala en el celular |
|---|---|
| ![Pantalla de inicio](docs/capturas/inicio.png) | <img src="docs/capturas/sala-movil.png" alt="Sala en el celular" width="260"> |

Los nombres que aparecen en las capturas son ficticios.

## Cómo funciona

```
Jugador A ─┐                              ┌─ MySQL (InnoDB)
           ├─ operaciones y versión ─ API ─┤
Jugador B ─┘        cada 850 ms      PHP   └─ estado de la sala en JSON
```

- **Sin WebSockets:** el hosting compartido no los permite, así que cada cliente
  pregunta por la versión de la sala. Si no cambió, la respuesta solo trae la
  presencia de los jugadores.
- **Interfaz optimista:** la acción se ve de inmediato y después se confirma con
  el servidor.
- **Sin cambios perdidos:** se envían operaciones pequeñas, como `add_decor` o
  `add_stroke`, y el servidor las aplica dentro de una transacción con
  `SELECT ... FOR UPDATE`.
- **Datos validados en el servidor:** posiciones, colores, tamaños y límites de
  piezas, además de un tope de salas nuevas por IP.
- **Todo el 3D se genera por código:** no hay modelos ni texturas externas. Las
  perlas y chispas del glaseado usan `InstancedMesh`.

## Stack

| Capa | Tecnología |
|---|---|
| Interfaz | React 19 · TypeScript · Tailwind CSS 4 |
| 3D | Three.js |
| API | PHP 8 con PDO |
| Base de datos | MySQL (InnoDB) |
| Herramientas | Vite 6 · pruebas con `node --test` |

## Ejecutar en local

Necesitas Node.js 24 o posterior. El modo de desarrollo incluye una API
simulada, así que no hace falta PHP ni MySQL:

```bash
npm install
npm run dev
```

Para jugar con dos personas en la misma computadora, abre la sala en dos
pestañas.

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas de la lógica de sincronización |
| `npm run build` | Revisa los tipos y compila en `dist/` |

La instalación con PHP y MySQL, en XAMPP o Hostinger, está en
[README_HOSTINGER.md](README_HOSTINGER.md).

## Autor

**Adán Harem Zenea Olguín** · [Portafolio](https://adanharem.github.io/) ·
[GitHub](https://github.com/adanharem)
