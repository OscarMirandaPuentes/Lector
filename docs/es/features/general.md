# Todas las categorías: funciones

Espejo en español de [docs/features/general.md](../../features/general.md). Si hay diferencias, vale la versión en inglés.

Funciones nuevas que son iguales en todas las categorías: para qué sirve cada una, sus reglas y lo que falta. Las de una sola categoría tienen su propio archivo, como [juegos](games.md) y [manga](manga.md). [ROADMAP.md](../ROADMAP.md) indica en qué iteración se hizo cada una.

Cada función tiene: objetivo, estado, reglas, datos y pendiente. Una función solo se construye después de que el usuario la aprueba.

## 1. Encabezado de la ficha

**Objetivo.** Reconocer un registro de un vistazo, con su estado y su calificación siempre en el mismo lugar.

**Estado.** Implementada (iteración 2N), aún sin probar en el teléfono.

**Reglas**
- La portada es el fondo de la parte superior de la pantalla y se desvanece hasta el color del tema. Sin portada, ese espacio es más corto y liso.
- Debajo, centrados: título, título original, autores, datos e ISBN.
- El estado es un botón redondeado con un icono por estado. Al tocarlo se abre el menú para cambiarlo.
- El cuadro de la calificación está junto al estado, solo en lo completado, al día o abandonado. Sin calificación, es un cuadro punteado.
- El botón redondo de arriba a la derecha cambia la portada, con la cámara o la galería.
- Cuando el título pasa por debajo de la barra, la barra se vuelve sólida y muestra el título.
- Los campos van en el mismo orden en todas las categorías: progreso, temporadas, plataformas, fechas, copia física y notas. Cada uno aparece solo donde tiene sentido.

**Datos**
- No se guarda nada nuevo. `largeCoverUrl` en `src/lib/covers.ts` pide a cada catálogo la versión más grande de la portada. Si no se puede cargar, queda la portada guardada.
- El fondo está en `src/components/cover-backdrop.tsx`, la barra en `src/components/detail-bar.tsx` y el estado en `src/components/status-pill.tsx`. La ficha está en `src/components/item-detail.tsx`, y la pantalla que la muestra en `src/app/item/[id].tsx` (sección 14).

**Pendiente**
- [ ] Probar en el teléfono (punto 26 de la lista del README).

## 2. Home

**Objetivo.** Continuar con un toque, y ver qué podría seguir.

**Estado.** Implementada (iteración 2O), aún sin probar en el teléfono.

**Reglas**
- Lo último que cambió es una tarjeta grande con su portada difuminada, su progreso y un botón con palabras: "+1 episode", "Update page" o "Complete".
- Debajo hay tres filas que se deslizan hacia los lados. Continue: lo demás en progreso. Up next: hasta 15 registros planeados, primero los más nuevos. Played recently: juegos de las últimas dos semanas que no están en progreso. Una fila vacía no se muestra.
- Cuando una serie llega a su último episodio, su botón pregunta si está Completed o Up to date (sección 15), porque la app no sabe si habrá otra temporada.
- Un juego descartado (sección 17) nunca se ofrece, aunque se haya jugado hace poco.
- Start pone un registro en progreso y lo convierte en la tarjeta grande. Un juego que está en Played recently no se repite en Up next.
- El orden solo cambia al abrir la pantalla, o cuando el usuario toca Start o Complete.
- El botón redondo de la esquina inferior derecha actualiza los juegos desde Steam (ver [juegos](games.md)). Solo se muestra si la clave y el perfil de Steam están guardados.

**Datos**
- No se guarda nada nuevo. Las reglas están en `src/lib/home.ts`.

**Pendiente**
- [ ] Probar en el teléfono (puntos 21, 23 y 27 de la lista del README).

## 3. Stats (estadísticas)

**Objetivo.** Ver los números de la colección en un solo lugar. Antes estaban en Settings.

**Estado.** Implementada (iteración 2O), aún sin probar en el teléfono.

**Reglas**
- Se abre desde el botón del gráfico en la barra de título de Home.
- Cada categoría muestra cuántos registros están completados y cuánto se jugó, vio o leyó. Algo completado sin progreso cuenta como terminado.
- Lo completado cada año cubre los últimos 8 años. Lo que se completó antes está justo debajo, en filas de 8 años con la misma escala (desde la iteración 2AG). Una fila sin registros no se muestra. Lo que no tiene fecha de fin no se puede contar. La pantalla dice cuántos son, y Assign years les pone una (ver la sección 7).
- Lo que está al día no cuenta como completado, porque no ha terminado.
- Lo descartado no está en los totales, así que no baja lo completado. La primera línea dice cuántos hay. Las horas jugadas sí cuentan.
- Las calificaciones son las que muestra la app: solo lo completado, al día o abandonado. Una serie puede mostrar el promedio de sus temporadas (sección 16).

**Datos**
- No se guarda nada nuevo. Los cálculos están en `src/lib/stats.ts`.

**Pendiente**
- [ ] Probar en el teléfono (punto 28 de la lista del README).

## 4. Backlog (pendientes)

**Objetivo.** Darle un nombre a lo que está en la colección y todavía no tiene una decisión.

**Estado.** Implementada (iteración 2O), aún sin probar en el teléfono.

**Reglas**
- Reemplaza a "No status". Todo lo que se agrega sin elegir un estado va al Backlog, también desde Steam o con un código de barras.
- Planned es distinto: es lo que el usuario quiere empezar pronto, y aparece en Up next.
- Pasar algo del Backlog a In progress llena su fecha de inicio con la de hoy, igual que desde Planned (desde la iteración 2P). Pasarlo a Completed no llena ninguna fecha, porque pudo ocurrir hace mucho.
- Un grupo cuyos registros tienen estados distintos no muestra ninguno.

**Datos**
- Se guarda como un estado vacío, así que lo que antes no tenía estado ya está en el Backlog y la exportación no cambia.

**Pendiente**
- [ ] Probar en el teléfono (puntos 29 y 32 de la lista del README).

## 5. Una sola búsqueda para todas las categorías

**Objetivo.** Encontrar cualquier cosa desde un solo campo, y nunca agregar algo equivocado por accidente.

**Estado.** Implementada (iteración 2P), aún sin probar en el teléfono.

**Reglas**
- La pestaña Add empieza en All categories. Busca cuando el usuario lo confirma, o cuando cambia la categoría después de una búsqueda.
- Primero va lo que ya está en la colección. Después hay una sección por categoría con tres resultados, y "Show all" muestra los demás.
- Se consultan todos los catálogos al mismo tiempo. Si uno falla, su mensaje aparece al final y los demás se muestran igual.
- Los libros se buscan por título en Google Books si hay clave, y si no en Open Library. Un ISBN solo busca ese libro, y si ya está en la colección no se consulta nada.
- En All categories, la animación japonesa de TMDB se oculta cuando AniList encontró anime, porque sería el mismo título dos veces. Sigue apareciendo cuando la categoría es Series o Movies.
- Tocar un resultado abre una vista previa, y no se guarda nada hasta tocar Add. El estado empieza en el Backlog. Un juego también pregunta sus plataformas.
- Un resultado que ya está en la colección tiene un visto, y al tocarlo se abre su ficha. Si solo coincide el título, como en un juego importado de Steam, la vista previa lo advierte y el botón dice "Add anyway".
- La vista previa de un manga también tiene "Add with my volumes" (ver [manga](manga.md)).
- La X dentro del campo borra el texto. Los resultados se quedan hasta la siguiente búsqueda.
- El botón del código de barras abre la cámara. Un libro escaneado se guarda enseguida, con Undo.

**Datos**
- No se guarda nada nuevo. La búsqueda está en `src/lib/search-all.ts`, y lo que pasa al agregar un resultado está en `src/lib/catalog.ts`.

**Pendiente**
- [ ] Probar en el teléfono (puntos 1, 4, 8, 10, 30, 31 y 33 de la lista del README).
- [ ] Open Library responde con obras, no con ediciones: un libro agregado desde ahí por título no tiene ISBN, y al escanearlo después se agrega otra vez.

## 6. Orden y portada de un grupo

**Objetivo.** Ver una saga o una colección en el orden correcto, con la portada que la representa.

**Estado.** Implementada (iteración 2T), aún sin probar en el teléfono.

**Reglas**
- Los registros con un número en el título van en orden ascendente: "Vol. 2" antes que "Vol. 10", y "Rocky II" antes que "Rocky III". Un solo título sin número cuenta como el primero.
- Si dos registros tienen el mismo número, o más de uno no tiene, el orden es por año de estreno y después por título, como antes.
- Una saga de películas también sigue sus números: Star Wars Episode IV va después de Episode III.
- Change order muestra el lugar de cada registro, y al tocarlo se abre la lista de lugares. El cambio se guarda enseguida.
- Después de que el usuario cambia el orden, lo que entra en el grupo va al final. Sort automatically vuelve al orden automático.
- Change cover ofrece la cámara, la galería o la portada de un registro del grupo. Si no se elige ninguna, la portada es la del primer registro que tenga una.
- Un registro que sale del grupo olvida su lugar y la portada del grupo.

**Datos**
- `groupOrder` y `groupCoverUrl`, guardados en todos los registros del grupo (migración 6, versión 6 de la exportación). Las reglas están en `src/lib/groups.ts`, y los números de los títulos en `src/lib/text.ts`.
- Las fotos de portada no viajan dentro de la exportación, igual que las de los registros.

**Pendiente**
- [ ] Probar en el teléfono (puntos 34 y 35 de la lista del README).

## 7. Años

**Objetivo.** Decir en qué año se terminó algo, aunque haya sido hace mucho y sin recordar el día, y para muchos registros a la vez.

**Estado.** Implementada (iteración 2V), aún sin probar en el teléfono.

**Reglas**
- Una fecha de fin puede ser solo un año, como 2014. La app nunca inventa un día.
- Stats > Assign years: el usuario elige un año, toca las portadas de lo que terminó en él y las guarda juntas. Undo está disponible hasta la siguiente elección.
- Muestra lo completado sin fecha de fin. Primero va lo estrenado más cerca de ese año, y al final lo que no tiene año de estreno. Lo que se estrenó o se empezó después de ese año se oculta, y la pantalla dice cuántos son.
- Lo que ya tiene ese año aparece arriba. Al tocar uno se abre su ficha, igual que al mantener presionada cualquier portada.
- En la ficha, Finished pregunta solo el año o la fecha exacta.
- Cuando algo se agrega como Completed, la vista previa ofrece su año.
- El año es el de la primera vez. Las repeticiones tendrán su propia iteración.
- Los tomos de un manga no aparecen: el año lo tiene el manga.

**Datos**
- No se guarda nada nuevo: `finishedAt` también acepta cuatro dígitos (versión 7 de la exportación). Las reglas están en `src/lib/years.ts`.

**Pendiente**
- [ ] Probar en el teléfono (puntos 40 y 41 de la lista del README).

## 8. Episodios

**Objetivo.** Saber exactamente cuál fue el último episodio visto, en un anime o una serie.

**Estado.** Implementada (iteración 2W), aún sin probar en el teléfono.

**Reglas**
- Episodes, en la ficha de un anime o una serie, es una lista que solo tiene el número, el título y un visto. No hay portadas ni otros datos.
- El visto es el progreso del registro. Tocar el episodio 5 marca del 1 al 5, y tocar uno marcado lo deja sin visto, junto con los siguientes. Por eso no se pueden saltar episodios sueltos.
- No cambia el estado: completar algo sigue siendo una decisión del usuario.
- Las series se dividen por temporada, sin los especiales. La lista se abre en el primer episodio sin ver o, desde la lista de temporadas (sección 16), en la temporada que se tocó.
- Sin títulos, la lista solo tiene los números, hasta el total del registro. Sin un total, el usuario lo escribe en la ficha.
- La lista se guarda en el teléfono, así que también funciona sin conexión. Un anime completo no se vuelve a pedir. Lo demás se pide al abrir su lista, después de 1 día en un anime y de 7 en una serie.

**Datos**
- `episodes`: la lista guardada (migración 8). Viene de los catálogos, así que no se exporta ni cuenta como un cambio del registro. Se borra cuando se actualizan los datos del catálogo.
- Los títulos de una serie vienen de TMDB, y los de un anime de Kitsu, que conoce los ids de AniList. Solo se envía ese id. Las reglas están en `src/lib/episodes.ts`.

**Pendiente**
- [ ] Probar en el teléfono (punto 39 de la lista del README).
- [ ] Leer los términos de Kitsu: su documentación no se pudo leer automáticamente.
- Algunos anime no tienen títulos, o no todos.

## 9. Exportar al teléfono

**Objetivo.** Guardar un respaldo de la colección en el teléfono, sin pasar por otra app.

**Estado.** Implementada (iteración 2X), aún sin probar en el teléfono.

**Reglas**
- Settings > Export collection pregunta qué hacer con el archivo: Save to phone o Share.
- Save to phone abre el selector de carpetas de Android, que empieza en Documents. El usuario elige la carpeta cada vez, y la pantalla dice dónde quedó el archivo.
- Android no deja que una app use la carpeta principal de Downloads ni la raíz del almacenamiento. Cualquier otra carpeta sirve, también una nueva creada desde el selector.
- No se reemplaza nada: si ya hay un archivo con el mismo nombre, Android le agrega un número al nuevo.
- Cerrar el selector no hace nada. Si el archivo no se puede escribir, se borra, para que un archivo incompleto nunca parezca un respaldo.
- Import collection lee el archivo desde la misma carpeta.

**Datos**
- El mismo JSON en las dos opciones, con la fecha del teléfono en su nombre. Las fotos de portada no viajan en él. El código está en `src/lib/export-file.ts`.

**Pendiente**
- [ ] Probar en el teléfono (punto 42 de la lista del README).

## 10. Marcas de estado

**Objetivo.** Ver el estado de cualquier registro de un vistazo en Collection, sobre todo en la vista Covers, donde no hay texto.

**Estado.** Implementada (iteración 2Y), aún sin probar en el teléfono.

**Reglas**
- Cada registro tiene una sola marca, siempre en el mismo lugar: su calificación o, si no tiene, el icono de su estado en un cuadro neutro. Los colores quedan solo para las calificaciones.
- En progreso es un icono de reproducir, al día un reloj, planeado un marcador, pausado un reloj de arena, abandonado una cruz, descartado un icono de saltar, y completado sin calificación una marca de verificación. El botón de estado de la ficha usa los mismos iconos.
- Las portadas de lo pausado, abandonado o descartado se ven en gris, también con calificación.
- El Backlog no tiene marca: ahí está la mayoría de los juegos, y una marca en todos no diría nada. Un grupo cuyos registros tienen estados distintos tampoco tiene.
- En una fila de la lista, la verificación de lo completado aparece una sola vez: en el cuadro o, si la calificación ocupa ese lugar, junto al progreso.
- Los juegos también tienen insignias con sus plataformas, en la esquina opuesta ([juegos](games.md#1-plataformas)).
- Assign years no muestra marcas ni insignias, porque ahí todo está completado.

**Datos**
- No se guarda nada nuevo. Las marcas están en `src/components/status-badge.tsx`, e `isSetAside` en `src/lib/tracking.ts` dice qué portadas van en gris.

**Pendiente**
- [ ] Probar en el teléfono (punto 43 de la lista del README).

## 11. Filtros y orden de Collection

**Objetivo.** Encontrar cualquier parte de la colección, como los juegos pausados de Steam o lo que se terminó en 2014.

**Estado.** Implementada (iteración 2Y), aún sin probar en el teléfono.

**Reglas**
- El botón junto a la búsqueda abre la página de filtros. Ocupa el lugar del botón de agregar, que repetía la pestaña Add. Con filtros en uso, toma el color de acento y dice cuántos tipos hay. Su segunda mitad, una X, los quita todos sin abrir la página.
- La X dentro de la búsqueda borra su texto (las dos desde la iteración 2AD).
- La página tiene: orden, categoría, estado, calificación, plataforma de los juegos, copia física, década de estreno, año en que se terminó y datos faltantes. Solo ofrece las categorías, formatos, décadas y años que existen en la colección.
- Varias opciones del mismo filtro se suman: Paused y Dropped muestra los dos. Filtros distintos reducen la lista: Games y Paused muestra solo los juegos pausados.
- El botón de abajo dice cuántos registros habrá. Volver sin tocarlo no cambia nada. Clear quita los filtros y conserva el orden.
- Las tres listas desplegables de Collection siguen ahí para una categoría o un estado. Con varios, dicen cuántos: "2 statuses".
- Not rated es lo completado, al día o abandonado sin calificación. Completed without a date es lo mismo que ofrece Assign years.
- Con un año en "Finished in", nada se agrupa (desde la iteración 2AJ): cada temporada, película o tomo que se terminó ese año es una entrada, y el título las cuenta. Una serie deja su lugar a sus temporadas con fecha en ese año, con "S3" en la portada, la calificación de la temporada y Completed como estado. Si solo la serie tiene fecha, es una entrada. Las fechas se ponen en la lista de temporadas (sección 16).
- Con un año y un formato físico, las reglas del estante deciden qué tomos se muestran (sección 13).
- Sin juegos entre las categorías, las plataformas se ocultan y su filtro se quita. Lo mismo pasa con los formatos que las categorías elegidas no pueden tener.
- Los tomos de un manga aparecen cuando su manga pasa los filtros, y con un formato físico toman su lugar (sección 13). Los demás grupos muestran solo los registros que pasan.
- Un grupo se ordena por su propio título, su calificación promedio y sus fechas más recientes. Lo que no tiene calificación o año va al final. El año de estreno puede ir desde el más nuevo o desde el más viejo: un grupo usa su último año en el primer caso, y el primero en el segundo.
- Los filtros duran mientras la app está abierta. El orden se recuerda.

**Datos**
- No se guarda nada nuevo en los registros. Las reglas están en `src/lib/filters.ts`, la página en `src/app/filters.tsx`, y el orden se guarda en el teléfono (`src/lib/db/preferences.ts`).

**Pendiente**
- [ ] Probar en el teléfono (puntos 44, 62 y 63 de la lista del README).
- Stats sigue contando registros en su gráfico de cada año, así que ahí una serie es una sola, en el año de su propia fecha de fin.

## 12. Seleccionar y eliminar varios registros

**Objetivo.** Eliminar muchos registros a la vez, y agruparlos o marcar sus copias físicas desde el mismo lugar.

**Estado.** Implementada (iteración 2Y), aún sin probar en el teléfono.

**Reglas**
- El botón de verificación en la barra de título, o mantener presionado un registro, empieza la selección. El título dice cuántos hay elegidos.
- All elige todo lo que está en pantalla, así que sigue la búsqueda y los filtros. Tocarlo otra vez lo quita.
- Lo elegido sigue elegido cuando cambian la búsqueda o los filtros. La pregunta antes de eliminar dice cuántos no están en pantalla.
- Elegir un grupo elige los registros que muestra. Con un filtro, los ocultos no se tocan.
- Group funciona como antes, y solo está disponible para registros de la misma categoría, o un manga con libros.
- Physical marca el formato de todos ellos (sección 13). Si todos son juegos, el botón es Platforms ([juegos](games.md#1-plataformas)). Los juegos no se pueden marcar junto con otras categorías.
- Elegir una temporada que aparece por separado elige toda su serie, y la pregunta antes de eliminar lo dice.
- Undo, después de eliminar o marcar, está disponible hasta la siguiente selección o hasta que el usuario sale de la pestaña. Si uno de los registros eliminados se volvió a agregar mientras tanto, no se restaura nada.

**Datos**
- No se guarda nada nuevo: los registros se eliminan como antes, con `deletedAt`. `softDeleteItems` y `restoreItems` están en `src/lib/db/items.ts`, y el texto de la pregunta en `src/lib/selection.ts`.

**Pendiente**
- [ ] Probar en el teléfono (punto 45 de la lista del README).

## 13. Copias físicas

**Objetivo.** Saber qué hay en el estante y en qué formato, como las películas en Blu-ray o los juegos en cartucho.

**Estado.** Implementada (iteración 2Z), aún sin probar en el teléfono.

**Reglas**
- Cada categoría tiene sus formatos. Libros y tomos: Printed (impreso), Paperback (tapa blanda) y Hardcover (tapa dura). Juegos: Disc (disco) y Cartridge (cartucho), que se deducen de las plataformas donde la copia es física ([juegos](games.md#1-plataformas)). Películas, series y anime: DVD, Blu-ray y 4K.
- Un registro puede tener varios. Sin ninguno, no es físico.
- Printed es un libro cuyo tipo de tapa no se conoce. Elegir Paperback o Hardcover lo reemplaza.
- Solo un libro escaneado se marca por sí solo, como Printed, porque el código de barras no dice más. Si ningún catálogo tiene el libro escaneado, su formulario se abre con Printed elegido.
- Para todo lo demás la app pregunta: en la vista previa antes de agregar y en el formulario manual, sin nada elegido. También se pregunta por los libros que se encuentran por título o al escribir su ISBN. Las importaciones de Steam nunca marcan una copia.
- Algo con una copia física se posee. Quitar su último formato lo deja como propio, porque puede ser digital.
- Un manga no tiene formato propio: es físico si uno de sus tomos lo es. "Volumes I have" pregunta qué son los tomos nuevos, y propone el formato del último.
- El formato se cambia en la ficha, siempre justo debajo de las fechas (desde la iteración 2AA). En un manga, ese lugar tiene el botón de sus tomos. En la lista va con los demás datos ("Movie · Blu-ray · 1979"), y las portadas no lo muestran, salvo en las insignias de los juegos.
- En una selección, Physical ofrece los formatos que pueden tener todos los registros elegidos. Solo se guarda lo que el usuario cambia: un formato que solo tienen algunos se queda. Printed nunca reemplaza una tapa que ya se conoce.
- La página de filtros tiene Any format, cada formato de la colección y Not physical.
- Con un formato elegido, Collection muestra el estante: cada copia es una entrada, y nada se agrupa (desde la iteración 2AF). Un manga deja su lugar a los tomos que tienen ese formato, uno por uno y en orden. Cuentan como manga, y los filtros de estado, calificación, año y los demás miran su manga, porque es el que tiene esos datos. El formato, la portada faltante y, si tiene, la fecha de fin son los de cada tomo.
- Buscar el manga encuentra todas sus copias, y buscar un tomo encuentra solo ese. Elegir uno en una selección nunca toca el manga.

**Datos**
- `physical`: una lista, siempre en el mismo orden (migración 9, versión 8 de la exportación). Las reglas están en `src/lib/physical.ts`.
- La migración 9 y la importación de archivos hasta la versión 7 marcan como Printed los libros propios con ISBN. La app nunca guardó cómo se agregó un libro, así que uno agregado por título desde Google Books, que también tiene ISBN, queda marcado.

**Pendiente**
- [ ] Probar en el teléfono (puntos 46 a 49 de la lista del README).

## 14. Deslizar entre registros

**Objetivo.** Pasar de un registro al siguiente sin volver a la lista.

**Estado.** Implementada (iteración 2AB), aún sin probar en el teléfono.

**Reglas**
- En la ficha, deslizar hacia los lados lleva al registro siguiente o al anterior de la lista desde la que se abrió.
- Desde Collection, la lista es lo que estaba en pantalla, con su búsqueda, sus filtros y su orden. Pasa por cada registro de un grupo, en el orden del grupo, y después sigue con la entrada siguiente. Los tomos de un manga se saltan: solo aparece el manga. Con un formato físico en los filtros es al revés: está cada tomo, sin el manga.
- Desde un grupo, pasa por todos sus registros, también los tomos. Desde "Volumes I have", por los tomos de ese manga.
- Desde Home, pasa por la fila que se tocó. La tarjeta grande va con Continue.
- Add, el escáner y Assign years abren un solo registro, sin deslizar.
- La lista no cambia mientras la ficha está abierta: algo que sale de un filtro por un cambio sigue ahí cuando el usuario vuelve a deslizar.
- Deslizar cierra el teclado, y eso guarda lo que se estaba escribiendo.

**Datos**
- No se guarda nada: `openItem` (`src/components/open-item.ts`) tiene la lista en memoria. Si Android cierra la app en segundo plano, solo vuelve el registro abierto. El orden sale de `sequenceOf` en `src/lib/groups.ts`.
- Solo se dibujan la página que está en pantalla y las de los lados. Solo la que está en pantalla consulta los catálogos.

**Pendiente**
- [ ] Probar en el teléfono (punto 50 de la lista del README).

## 15. Up to date (al día)

**Objetivo.** Decir que el usuario vio todo lo que ha salido y que falta más, como House of the Dragon antes de su cuarta temporada. No es Planned, Paused ni Completed.

**Estado.** Implementada (iteración 2AC), aún sin probar en el teléfono.

**Reglas**
- Es un estado para series, anime y manga. Los libros, los juegos y las películas están terminados cuando salen, así que no lo tienen.
- Se puede calificar, su portada no se ve en gris y no está en Home. Stats no lo cuenta como completado.
- Al elegirlo en una serie, el progreso pasa al último episodio que ha salido. En un anime o un manga el progreso se queda, porque su total puede incluir lo que aún no sale.
- No llena ninguna fecha.
- En la lista dice "Up to date" y el número de episodios. Cuando el catálogo agrega una temporada, el total crece y vuelve la barra de progreso, que muestra que hay algo nuevo. El estado no cambia por sí solo.
- Un grupo cuyos registros están completados o al día está al día. Si otro de ellos está planeado, está en progreso.

**Datos**
- El estado `up_to_date` (versión 9 de la exportación). Las reglas están en `src/lib/tracking.ts`, y la pregunta de Home en `src/components/finish-dialog.tsx`.
- El total de una serie se actualiza cada 5 meses, o cuando el usuario lo corrige, así que la barra puede tardar eso en volver. La lista de temporadas es más reciente, porque se vuelve a pedir después de 7 días, y marcar ahí una temporada nueva también actualiza el total.

**Pendiente**
- [ ] Probar en el teléfono (puntos 51 y 52 de la lista del README).

## 16. Temporadas

**Objetivo.** Marcar el progreso por temporada y calificar cada una, con la misma lista para series y anime.

**Estado.** Implementada (iteración 2AC), aún sin probar en el teléfono.

**Reglas**
- La lista está en la ficha, debajo del progreso. Cada fila tiene el nombre de la temporada, su año, sus episodios y sus botones.
- Una temporada terminada también tiene un calendario, para elegir cuándo: solo el año o una fecha exacta (desde la iteración 2AJ). La fila dice entonces "finished 2026". En una serie la fecha es de la temporada, y en un anime es la de su registro. La app nunca llena la fecha de una temporada de una serie, porque marcarla no dice cuándo se vio.
- Una temporada sin terminar tiene un círculo para marcarla como vista. Una terminada tiene su calificación, o un cuadro punteado para elegirla. Una que no ha salido no tiene botón.
- Una serie es un solo registro, y su lista viene de TMDB, sin los especiales. Marcar una temporada también marca las anteriores, como en Episodes. Tocar su nombre abre Episodes en esa temporada.
- En un anime, cada temporada es un registro de su grupo, así que marcar una completa solo esa, y la calificación es la suya. Tocar su nombre abre su ficha. La temporada abierta lleva el color de acento. La lista también tiene las películas y los especiales del grupo.
- Marcar las temporadas de una serie nunca cambia su estado: solo el usuario sabe si terminó.
- La calificación de una serie es el promedio de sus temporadas, salvo que el usuario elija una. En su menú, "Average" vuelve al promedio.
- Las temporadas de una serie abandonada se pueden calificar si se empezaron.
- Mientras una temporada está al aire, marcarla llega solo hasta el último episodio que ha salido.
- Con más de seis filas, la lista muestra cinco y "Show all".
- Una serie agregada a mano, o sin la clave de TMDB, no tiene lista.

**Datos**
- `seasonRatings`: las calificaciones de las temporadas de una serie, de 0 a 100 (migración 10, versión 9 de la exportación).
- `seasonFinishes`: cuándo se terminó cada temporada de una serie, como fecha o solo un año (migración 11, versión 11 de la exportación). La fecha de toda la serie sigue siendo `finishedAt`.
- `seasons`: una copia de las temporadas de TMDB. Como los episodios, no se exporta, no cuenta como un cambio del registro, se vuelve a pedir después de 7 días y se borra cuando se actualizan los datos del catálogo.
- Las reglas están en `src/lib/seasons.ts` y la lista en `src/components/season-list.tsx`.

**Pendiente**
- [ ] Probar en el teléfono (puntos 51 a 53 y 63 de la lista del README).
- TMDB todavía no tiene la cuarta temporada de House of the Dragon (revisado el 2026-12-30), así que la app no la puede mostrar.

## 17. Skipped (descartado)

**Objetivo.** Conservar en la colección lo que el usuario tiene y no va a jugar, como gachas, juegos como servicio o juegos gratis de Steam, sin mezclarlo con el Backlog.

**Estado.** Implementada (iteración 2AE), aún sin probar en el teléfono.

**Reglas**
- Es un estado para todas las categorías. No es Dropped, que es algo que se empezó y se dejó.
- No tiene calificación, y no llena ninguna fecha. Las horas y los logros se quedan, y Steam los sigue actualizando.
- Sigue en Collection, con la portada en gris, y el filtro Status lo encuentra. Home nunca lo ofrece, y Stats lo deja fuera de los totales.
- Un registro descartado dentro de un grupo no cuenta para el estado ni el progreso del grupo, salvo que todo en él esté descartado.
- La app nunca marca nada como Skipped por sí sola.

**Datos**
- El estado `skipped` (versión 10 de la exportación). Las reglas están en `src/lib/tracking.ts` y `src/lib/groups.ts`.

**Pendiente**
- [ ] Probar en el teléfono (punto 56 de la lista del README).
- El estado se cambia de a un registro: la selección de Collection todavía no puede hacerlo.
