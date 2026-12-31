# Juegos: funciones

Espejo en español de [docs/features/games.md](../../features/games.md). Si hay diferencias, vale la versión en inglés.

Funciones nuevas para los videojuegos: para qué sirve cada una, sus reglas y lo que falta. [ROADMAP.md](../ROADMAP.md) indica en qué iteración se hizo cada una.

Cada función tiene: objetivo, estado, reglas, datos y pendiente. Una función solo se construye después de que el usuario la aprueba.

## 1. Plataformas

**Objetivo.** Saber en qué plataformas tiene el usuario un juego, y en cuáles la copia es física. Por ejemplo, Resident Evil 4 en digital en Steam y en disco para PS5.

**Estado.** Implementada (iteración 2I, Xbox en la 2AA, y los sistemas, las copias físicas y las insignias en la 2AI), todavía sin probar en el teléfono.

**Reglas**
- Hay cuatro fabricantes: Steam, PlayStation, Nintendo y Xbox. La ficha, la vista previa y el formulario manual muestran sus logos, dos por línea. Al tocar uno, se marca; al tocarlo otra vez, se quita todo lo que el juego tiene de ese fabricante.
- Debajo de los logos, cada fabricante marcado muestra sus sistemas, y se pueden elegir varios. Steam no tiene.
  - PlayStation: PS5, PS4, PS3, PS2, PS1, PS Vita y PSP.
  - Nintendo: Switch 2, Switch, 3DS, DS, GBA, Game Boy, Wii U, Wii, GameCube, N64, SNES y NES.
  - Xbox: Series X|S, Xbox One, Xbox 360, Original Xbox (la primera) y Game Pass.
- El fabricante solo significa que no se sabe el sistema, como en los juegos marcados antes de la iteración 2AI. Elegir un sistema ocupa su lugar, con su copia física si la tenía. La app nunca adivina el sistema. "Console without its model", en Missing data de los filtros, encuentra estos juegos.
- Game Pass es una suscripción: no tiene copia física y, por sí solo, no indica que el juego se posee.
- "Physical copy", justo debajo de las fechas, ofrece las plataformas del juego. Las que no se eligen son digitales. El disco o el cartucho se deduce del sistema.
- Un juego que ya estaba en disco o en cartucho lo conserva. Si tenía una sola consola, la copia queda ahí. Si no, la app pregunta: "You have it on a disc. Choose on which platform."
- Las insignias dicen dónde tiene el usuario el juego: una copia digital es un contorno, y una física es sólida y lleva una caja. Están en la esquina inferior izquierda de las portadas de Collection y Home, y antes de los datos de cada fila. Hay hasta tres; con más, la última dice cuántas faltan. Un grupo muestra solo las que tienen todos sus juegos.
- Para marcar muchos juegos a la vez, elegirlos en Collection y tocar Platforms. Solo se guarda lo que el usuario cambia: una plataforma que solo tienen algunos se queda.
- En los filtros, un fabricante encuentra los juegos de todos sus sistemas, y solo se ofrecen los sistemas que existen en la colección. Junto con un formato físico, la copia tiene que ser de la plataforma elegida: PS5 y Disc no encuentra un juego que es digital en PS5 y está en disco para PS4.
- Un juego es un solo registro, con un estado, una calificación y un campo de horas, aunque se haya comprado dos veces.
- Marcar una plataforma, salvo Game Pass, también indica que el juego se posee. Al quitar la última marca, el juego se sigue poseyendo. La interfaz no muestra si un juego se posee desde la iteración 2J.
- "Other platform" es un texto para lo que no tiene logo, como Epic Games o GOG. Se escribe en el formulario manual; desde la iteración 2O la ficha no lo muestra, pero se conserva y se exporta. También tiene insignia, y "Steam Family" dice "Family".
- IGDB marca el sistema si el juego salió en uno solo, y el fabricante si todos sus sistemas son del mismo. Si hay varios fabricantes, decide el usuario.
- La importación de Steam marca Steam. Si el juego ya estaba en la colección desde otra fuente, gana la marca en lugar de agregarse otra vez, y sus horas solo suben.

**Datos**
- `platforms`: lista de sistemas (`ps5`, `switch`, `game_pass`...) o de fabricantes sin sistema (`playstation`), siempre en el mismo orden. `platform`: el texto de "Other platform".
- `physicalPlatforms`: las de `platforms` donde la copia es física (migración 11, versión 11 de la exportación). `physical` conserva los formatos, disco o cartucho, y se deduce de ella.
- Las reglas están en `src/lib/platforms.ts`, los selectores en `src/components/platform-picker.tsx` y `src/components/game-copy-picker.tsx`, y las insignias en `src/lib/badges.ts` y `src/components/platform-badges.tsx`.
- La migración 11 y la importación de archivos hasta la versión 10 ponen el disco o el cartucho de un juego en su consola, si solo tiene una además de Steam.
- La migración 5 y la importación de archivos hasta la versión 4 convierten el texto anterior en marcas: "PS4" pasa a PlayStation, y "PC" pasa a Steam en los juegos de Steam. Solo en los juegos que se poseen; cualquier otro texto se conserva. La migración 10 y la importación de archivos hasta la versión 8 hacen lo mismo con Xbox.
- Los logos vienen de Material Design Icons (Apache 2.0) y están en `assets/images/platforms/`. Las marcas registradas son de sus dueños.

**Pendiente**
- [ ] Probar en el teléfono (puntos 19, 49 y 59 a 62 de la lista del README).
- Si un juego ya está guardado dos veces, una por plataforma, nada une los dos registros: hay que marcar ambas plataformas en uno y borrar el otro.

## 2. Actualización rápida desde Steam

**Objetivo.** Poner al día las últimas sesiones de juego desde Home, sin abrir la importación completa de Steam.

**Estado.** Implementada (iteración 2K) y probada en el teléfono con la cuenta real.

**Reglas**
- El botón redondo de Home le pide a Steam la biblioteca completa, así que también encuentra sesiones de hace más de dos semanas.
- Se guarda sin revisión, porque solo cambia las horas y los logros de los juegos ya relacionados con Steam. Las horas solo suben. Nunca agrega juegos ni cambia estado, marcas, calificación o notas.
- "Played recently" muestra los juegos de las últimas dos semanas que no están en progreso. Start los pone en progreso. Los completados, abandonados y descartados no aparecen.
- Un juego jugado hace poco que no está relacionado con ningún registro solo se menciona, con un botón a Import from Steam. Un juego que el usuario borró no se menciona.
- En Home, un juego relacionado con Steam no tiene botón para sumar horas. Todavía se pueden escribir en su ficha.

**Datos**
- La hora de la última actualización y los ids de los juegos jugados hace poco se guardan en el teléfono (`src/lib/db/preferences.ts`) y no se exportan.
- La actualización está en `src/lib/import/steam-refresh.ts` y las reglas de Home en `src/lib/home.ts`.

## 3. Juegos compartidos por la familia de Steam

**Objetivo.** Incluir los juegos jugados con Steam Families que el usuario no compró, como Sekiro.

**Estado.** Implementada (iteración 2M). La consulta se probó con la cuenta real: 18 juegos compartidos, con sus horas. Falta probar la app en el teléfono.

**Reglas**
- Se incluyen por defecto en Import from Steam, que los muestra en la revisión con el texto "Steam Family", y en la actualización de Home una vez relacionados.
- No llevan la marca de Steam, porque el usuario no los compró. El texto de "Other platform" es "Steam Family". Si el usuario compra el juego después, la siguiente importación cambia ese texto por la marca de Steam.
- Un juego agregado a mano o desde IGDB se relaciona si su título es igual sin símbolos ni mayúsculas. Gana horas, logros y la portada si le faltaba, y conserva su estado, calificación y notas. El texto solo se agrega si el juego no tenía plataforma.
- Un título parecido no basta: "Hades" no es "Hades II".
- De Steam solo vienen los juegos que el usuario jugó, no toda la biblioteca de la familia.

**Datos**
- `include_family_licenses` y `family_shared` están en los mensajes de Steam, pero no en su documentación pública. Si Steam los quita, la importación sigue trayendo los juegos propios.
- El servicio rápido de totales de logros rechaza estos juegos, así que se piden uno por uno (`fetchSharedCounts`).

**Pendiente**
- [ ] Probar en el teléfono (punto 25 de la lista del README).

## Ideas, sin aprobar
- Logos de Epic Games y GOG.
- Horas por cada plataforma.
