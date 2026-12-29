# Juegos: funciones

Espejo en español de [docs/features/games.md](../../features/games.md). Si hay diferencias, vale la versión en inglés.

Funciones nuevas para los videojuegos: para qué sirve cada una, sus reglas y lo que falta. [ROADMAP.md](../ROADMAP.md) indica en qué iteración se hizo cada una.

Cada función tiene: objetivo, estado, reglas, datos y pendiente. Una función solo se construye después de que el usuario la aprueba.

## 1. Plataformas

**Objetivo.** Saber en qué plataformas se compró un juego. Por ejemplo, Monster Hunter: World en Steam y en PlayStation.

**Estado.** Implementada (iteración 2I), todavía sin probar en el teléfono.

**Reglas**
- Hay una marca por fabricante: Steam, PlayStation y Nintendo. PS4 y PS5 son la misma marca.
- La ficha y el formulario manual muestran los tres logos. Al tocar uno, se marca o se desmarca.
- Un juego es un solo registro, con un estado, una calificación y un campo de horas, aunque se haya comprado dos veces.
- Marcar una plataforma también indica que el juego se posee. Al quitar la última marca, el juego se sigue poseyendo. La interfaz no muestra si un juego se posee desde la iteración 2J.
- "Other platform" es un texto para lo que no tiene logo, como Xbox o Epic Games.
- IGDB solo marca una plataforma si el juego salió para un único fabricante. Si hay varios, decide el usuario.
- La importación de Steam marca Steam. Si el juego ya estaba en la colección desde otra fuente, gana la marca en lugar de agregarse otra vez, y sus horas solo suben.

**Datos**
- `platforms`: lista con `steam`, `playstation` y `nintendo`, siempre en ese orden. `platform`: el texto de "Other platform".
- Las reglas están en `src/lib/platforms.ts` y los logos en `src/components/platform-picker.tsx`.
- La migración 5 y la importación de archivos hasta la versión 4 convierten el texto anterior en marcas: "PS4" pasa a PlayStation, y "PC" pasa a Steam en los juegos de Steam. Solo en los juegos que se poseen; cualquier otro texto se conserva.
- Los logos vienen de Material Design Icons (Apache 2.0) y están en `assets/images/platforms/`. Las marcas registradas son de sus dueños.

**Pendiente**
- [ ] Probar en el teléfono (punto 19 de la lista del README).
- Si un juego ya está guardado dos veces, una por plataforma, nada une los dos registros: hay que marcar ambas plataformas en uno y borrar el otro.

## Ideas, sin aprobar
- Filtrar Collection por plataforma.
- Logos pequeños de las plataformas en las filas de la lista de Collection.
- Logos de Xbox, Epic Games y GOG.
- Copia digital o física, por cada plataforma.
- Horas por cada plataforma.
