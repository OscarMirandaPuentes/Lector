# Hoja de ruta

Estado de cada iteración. Al terminar una, se marca con [x] y se anota lo pendiente.

## Fase 1: Libros (implementada, falta probar en el teléfono)
- [x] 1.0 Reglas del agente (CLAUDE.md) y hoja de ruta (este archivo).
- [x] 1.1 Proyecto base: Expo SDK 58 + expo-router, tema claro/oscuro, barra inferior con Escanear, Biblioteca y Ajustes, script `npm run check`.
- [x] 1.2 APIs comprobadas: Open Library respondió con 3 ISBN reales (2 ediciones en español). Google Books sin clave respondió 429 (cuota agotada).
- [x] 1.3 Lógica central con pruebas: ISBN, consulta de APIs, base SQLite, formato de exportación y merge (36 pruebas).
- [x] 1.4 Pantalla Escanear: cámara, guardado automático con Deshacer, avisos de duplicado, no es libro, no encontrado y sin conexión; campo para escribir el ISBN; linterna.
- [x] 1.5 Formulario para agregar un libro a mano.
- [x] 1.6 Biblioteca con buscador (ignora tildes) y ficha del libro (estado, notas, eliminar).
- [x] 1.7 Ajustes: exportar e importar la colección en JSON.

- [x] 1.8 Tomos rápidos: el formulario manual copia autor y editorial del último libro agregado a mano y sube el número de tomo ("Chainsaw Man 3" pasa a "Chainsaw Man 4").
- [x] 1.9 Foto de portada con la cámara, en el formulario manual y en la ficha de cualquier libro.

### Cobertura de datos (revisado el 2026-12-09)
- Los tomos de Ivrea Argentina (ISBN 978-84 registrados en España) y de Panini México (978-607) no están en Open Library, Google Books, la BNE, la Agencia del ISBN de España ni UPCitemdb. Para ellos se usa el alta manual rápida (1.8 y 1.9).

### Pendiente de la Fase 1
- [ ] Probar en un Android real con Expo Go (lista de verificación en el README).
- [ ] Revisar en el teléfono que el teclado no tape el campo "Escribir ISBN".
- [ ] Opcional: crear la clave de Google Books y ponerla en .env.
- [ ] Opcional: icono y pantalla de inicio propios (hoy son los del template de Expo).

## Fase 2: Videojuegos
- Código de barras a nombre con UPCitemdb (plan trial, unas 100 consultas al día).
- Nombre a ficha con IGDB (cuenta de desarrollador de Twitch).
- Tarjeta para confirmar el juego correcto, caché `barcode_cache` y búsqueda manual por título.

## Fase 3: Google Drive
- Respaldo y sincronización con un archivo visible `Lector/coleccion.json` (scope drive.file).
- Mezcla por id usando updated_at y respetando deleted_at (reutiliza src/lib/sync/merge.ts).
- Subir también las portadas tomadas con la cámara: hoy son archivos locales y el JSON solo guarda su ruta.
- Requiere una development build de la app (gratis en Android): el inicio de sesión con Google no funciona en Expo Go.

## Fase 4: Web / Windows
- La misma app exportada a web como PWA instalable en Windows.
- En la web, expo-sqlite necesita configuración adicional (wasm y cabeceras COOP/COEP); es viable porque todo el acceso a datos pasa por src/lib/db/.
- El ISBN se ingresa por teclado o con un lector USB (el campo "Escribir ISBN" ya lo admite).

## Ideas
- Lista de deseos.
- Préstamos.
- Precios de mercado (PriceCharting, de pago).
