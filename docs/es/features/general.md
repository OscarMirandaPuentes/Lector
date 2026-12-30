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
- El cuadro de la calificación está junto al estado, solo en lo completado o abandonado. Sin calificación, es un cuadro punteado.
- El botón redondo de arriba a la derecha cambia la portada, con la cámara o la galería.
- Cuando el título pasa por debajo de la barra, la barra se vuelve sólida y muestra el título.

**Datos**
- No se guarda nada nuevo. `largeCoverUrl` en `src/lib/covers.ts` pide a cada catálogo la versión más grande de la portada. Si no se puede cargar, queda la portada guardada.
- El fondo está en `src/components/cover-backdrop.tsx`, la barra en `src/components/detail-bar.tsx` y el estado en `src/components/status-pill.tsx`.

**Pendiente**
- [ ] Probar en el teléfono (punto 26 de la lista del README).

## 2. Home

**Objetivo.** Continuar con un toque, y ver qué podría seguir.

**Estado.** Implementada (iteración 2O), aún sin probar en el teléfono.

**Reglas**
- Lo último que cambió es una tarjeta grande con su portada difuminada, su progreso y un botón con palabras: "+1 episode", "Update page" o "Complete".
- Debajo hay tres filas que se deslizan hacia los lados. Continue: lo demás en progreso. Up next: hasta 15 registros planeados, primero los más nuevos. Played recently: juegos de las últimas dos semanas que no están en progreso. Una fila vacía no se muestra.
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
- Lo completado cada año cubre los últimos 8 años. Lo que no tiene fecha de fin no se puede contar. La pantalla dice cuántos son, y Assign years les pone una (ver la sección 7).
- Las calificaciones son las que muestra la app: solo lo completado o abandonado.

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
- Las series se dividen por temporada, sin los especiales. La lista se abre en el primer episodio sin ver.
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
