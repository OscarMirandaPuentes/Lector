# Juegos: funciones

Espejo en español de [docs/features/games.md](../../features/games.md). Si hay diferencias, vale la versión en inglés.

Funciones nuevas para los videojuegos: para qué sirve cada una, sus reglas y lo que falta. [ROADMAP.md](../ROADMAP.md) indica en qué iteración se hizo cada una.

Cada función tiene: objetivo, estado, reglas, datos y pendiente. Una función solo se construye después de que el usuario la aprueba.

## 1. Plataformas

**Objetivo.** Saber en qué plataformas se compró un juego. Por ejemplo, Monster Hunter: World en Steam y en PlayStation.

**Estado.** Implementada (iteración 2I, y Xbox en la 2AA), todavía sin probar en el teléfono.

**Reglas**
- Hay una marca por fabricante: Steam, PlayStation, Nintendo y Xbox. PS4 y PS5 son la misma marca, igual que Xbox One y Xbox Series.
- La ficha, la vista previa y el formulario manual muestran los cuatro logos, dos por línea. Al tocar uno, se marca o se desmarca.
- Un juego es un solo registro, con un estado, una calificación y un campo de horas, aunque se haya comprado dos veces.
- Marcar una plataforma también indica que el juego se posee. Al quitar la última marca, el juego se sigue poseyendo. La interfaz no muestra si un juego se posee desde la iteración 2J.
- "Other platform" es un texto para lo que no tiene logo, como Epic Games o GOG. Se escribe en el formulario manual; desde la iteración 2O la ficha no lo muestra, pero se conserva y se exporta.
- IGDB solo marca una plataforma si el juego salió para un único fabricante. Si hay varios, decide el usuario.
- La importación de Steam marca Steam. Si el juego ya estaba en la colección desde otra fuente, gana la marca en lugar de agregarse otra vez, y sus horas solo suben.

**Datos**
- `platforms`: lista con `steam`, `playstation`, `nintendo` y `xbox`, siempre en ese orden. `platform`: el texto de "Other platform".
- Las reglas están en `src/lib/platforms.ts` y los logos en `src/components/platform-picker.tsx`.
- La migración 5 y la importación de archivos hasta la versión 4 convierten el texto anterior en marcas: "PS4" pasa a PlayStation, y "PC" pasa a Steam en los juegos de Steam. Solo en los juegos que se poseen; cualquier otro texto se conserva. La migración 10 y la importación de archivos hasta la versión 8 hacen lo mismo con Xbox.
- Los logos vienen de Material Design Icons (Apache 2.0) y están en `assets/images/platforms/`. Las marcas registradas son de sus dueños.

**Pendiente**
- [ ] Probar en el teléfono (puntos 19 y 49 de la lista del README).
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
- Logos pequeños de las plataformas en las filas de la lista de Collection.
- Logos de Epic Games y GOG.
- La plataforma de cada copia física. Hoy un juego solo dice que está en disco o en cartucho ([copias físicas](general.md#13-copias-físicas)).
- Horas por cada plataforma.
