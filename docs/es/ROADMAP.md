# Hoja de ruta

Espejo en español de [ROADMAP.md](../../ROADMAP.md). Si hay diferencias, vale la versión en inglés.

Estado de cada iteración. Al terminar una, se marca con [x] y se anota lo pendiente.

## Fase 1: Libros (implementada, falta probar en el teléfono)
- [x] 1.0 Reglas del agente (CLAUDE.md) y hoja de ruta (este archivo).
- [x] 1.1 Proyecto base: Expo SDK 58 + expo-router, tema claro/oscuro, barra inferior con Scan, Library y Settings, script `npm run check`.
- [x] 1.2 APIs comprobadas: Open Library respondió con 3 ISBN reales (2 ediciones en español). Google Books sin clave respondió 429 (cuota agotada).
- [x] 1.3 Lógica central con pruebas: ISBN, consulta de APIs, base SQLite, formato de exportación y merge (36 pruebas).
- [x] 1.4 Pantalla Scan: cámara, guardado automático con Undo, avisos de duplicado, no es libro, no encontrado y sin conexión; campo para escribir el ISBN; linterna.
- [x] 1.5 Formulario para agregar un libro a mano.
- [x] 1.6 Library con buscador (ignora tildes) y ficha del libro (estado, notas, eliminar).
- [x] 1.7 Settings: exportar e importar la colección en JSON.
- [x] 1.8 Tomos rápidos: el formulario manual copia autor y editorial del último libro agregado a mano y sube el número de tomo ("Chainsaw Man 3" pasa a "Chainsaw Man 4").
- [x] 1.9 Foto de portada con la cámara, en el formulario manual y en la ficha de cualquier libro.

### Cobertura de datos (revisado el 2026-12-09)
- Los tomos de Ivrea Argentina (ISBN 978-84 registrados en España) y de Panini México (978-607) no están en Open Library, Google Books, la BNE, la Agencia del ISBN de España ni UPCitemdb. Para ellos se usa el alta manual rápida (1.8 y 1.9).

### Pendiente de la Fase 1
- [ ] Probar en un Android real con Expo Go (lista de verificación en el README).
- [x] Revisar en el teléfono que el teclado no tape el campo "Type ISBN". Ya no aplica: desde 2P el ISBN se escribe en la búsqueda, arriba.
- [ ] Opcional: crear la clave de Google Books y ponerla en .env.
- [ ] Opcional: icono y pantalla de inicio propios (hoy son los del template de Expo).

## Fase 2: Todos los hobbies
Videojuegos, anime, manga, libros, series y películas, con estado, progreso y calificación. Pausa después de cada parte para probarla en el teléfono.

- [x] 2A Inglés: interfaz, código y documentación en inglés, con un espejo en español en docs/es/.
- [x] 2B Modelo de datos e interfaz para todos los tipos: estado, progreso, calificación (0 a 100), formato de anime, fechas y si se posee; pestaña Add con selector de tipo; filtros en Library. Las películas de anime van con el anime. El manga se registra por serie; los tomos escaneados siguen siendo libros. Un script local convierte los diarios de Obsidian (360 registros) en un archivo de importación.
- [x] 2C Búsqueda en catálogos: TMDB (películas y series), IGDB (juegos) y AniList (anime y manga), con una pantalla para las claves y un aviso para los títulos que ya están en la biblioteca.
- [x] 2D Importaciones: Steam (API oficial), y relacionar con AniList el anime importado de Obsidian.

- [x] 2E Diseño: Collection como primera pestaña, con listas desplegables y una vista opcional por categoría; Add pregunta primero la categoría y tiene un solo diseño para todas; calificaciones como cuadros de color de 1 a 10; ficha más simple; saltos de línea LF.
- [x] 2F Vistas y grupos: Collection como lista, como portadas o por categoría, con las tres listas desplegables en una línea; temporadas de anime agrupadas en una entrada, siguiendo precuelas y secuelas directas, y las temporadas nuevas entran solas; solo se califica lo completado o abandonado, desde el cuadro junto a la portada. Versión 3 de la exportación.
- [x] 2G Progreso y logros: una barra fina para lo que está en progreso y un visto para lo completado; logros de Steam, con el total en cada juego y la lista completa al abrirla. Versión 4 de la exportación.
- [x] 2H Grupos a mano: elegir registros en Collection, revisar los que tienen un título parecido, y nombrar, editar o deshacer el grupo. Sirve para todos los tipos, un tipo por grupo. Calificaciones sobre las portadas.
- [x] 2I Plataformas de los juegos: logos de Steam, PlayStation y Nintendo en la ficha, para marcar dónde se compró cada juego. Versión 5 de la exportación. Las funciones nuevas ahora se documentan por categoría, empezando por los [juegos](features/games.md).
- [x] 2J Ficha: la portada es el botón para cambiarla, con la cámara o la galería; las fechas abren el calendario del teléfono; "I own it" ya no se muestra, y el estado físico está disponible para todos los libros y juegos.
- [x] 2K Home: nueva primera pestaña con todo lo que está en progreso como tarjetas grandes con portada, con un botón para sumar un episodio, escribir una página o completar; actualización rápida de horas y logros desde Steam, y sugerencias de juegos jugados hace poco.
- [x] 2L APK creado en esta computadora, sin subir el código: `npm run apk:setup` instala las herramientas y `npm run apk` compila y firma.
- [x] 2M Juegos compartidos por la familia de Steam: la importación de Steam y la actualización de Home incluyen los juegos jugados sin comprarlos, con horas y logros. Versión 1.1.0.
- [x] 2N Encabezado de la ficha: la portada es el fondo difuminado, con el estado como botón redondeado y la calificación al lado.
- [x] 2O Home con una tarjeta grande y filas, un botón flotante para Steam y una pantalla de estadísticas (Stats), que reemplaza los totales de Settings. Backlog reemplaza a "No status". La ficha ya no muestra el estado físico, la otra plataforma ni la fuente, y Achievements es un botón sencillo.
- [x] 2P Una sola búsqueda para todas las categorías, con vista previa antes de agregar. La cámara se abre desde un botón de la búsqueda, los libros también se pueden buscar por título, y empezar algo desde el Backlog llena su fecha de inicio. Versión 1.2.0.
- [x] 2T Orden y portada de un grupo: los registros con un número en el título van en orden ascendente, el usuario puede cambiar el lugar de cada uno, y el grupo tiene su propia portada, desde un registro, la cámara o la galería. Versión 6 de la exportación.
- [x] 2U Tomos de un manga: cada tomo es un registro que entra solo en su manga, y cuenta en Manga. Una lista por número dice cuáles tiene el usuario ("12 of 16 volumes"), y se pueden agregar tomos por rango, con sus portadas. Versión 7 de la exportación. Ver [manga](features/manga.md).
- [x] 2V Años: elegir un año y tocar lo que se completó en él. Una fecha de fin puede ser solo un año.
- [x] 2W Episodios de anime y series: una lista con número, título y visto, que cambia el progreso.
- [x] 2X Exportar al teléfono: la colección exportada se puede guardar en una carpeta del teléfono, además de compartirla. Versión 1.3.0.
- [x] 2Y Collection: una marca para cada estado y portadas en gris para lo pausado o abandonado, una página con todos los filtros y el orden, y una selección para eliminar o agrupar varios registros. Versión 1.4.0.
- [x] 2Z Copias físicas: el formato de cada una (tapa blanda, disco, Blu-ray...), que se pregunta antes de agregar y solo se marca por sí solo en los libros escaneados. Se puede filtrar, y se pueden marcar varios registros a la vez. Versión 8 de la exportación. Versión 1.4.1.
- [x] 2AA Xbox como plataforma de un juego, y la copia física debajo de las fechas en todas las categorías.
- [x] 2AB Deslizar hacia los lados en la ficha para pasar al registro siguiente, según la búsqueda, los filtros, el orden y los grupos.
- [x] 2AC Up to date (al día), un estado para lo que espera más episodios o capítulos, y una lista de temporadas en la ficha de series y anime, para marcar y calificar cada una. Versión 9 de la exportación. Versión 1.5.0.
- [x] 2AD Collection: un botón para borrar la búsqueda y otro para quitar los filtros, y el orden por año de estreno en los dos sentidos.
- [x] 2AE Skipped (descartado), un estado para lo que está en la colección y no se va a jugar, como los gachas y los juegos gratis. Versión 10 de la exportación.
- [x] 2AF Copias físicas una por una: con un formato en los filtros, un manga deja su lugar a sus tomos.
- [x] 2AG Stats: los años anteriores al gráfico, con la misma escala.
- [x] 2AH Fotos de los tomos en fila, desde el momento en que se agrega un manga. Versión 1.6.0.
- [x] 2AI Los sistemas de cada plataforma (PS5, PS4, Switch, Game Pass...), en cuáles un juego es físico, e insignias en las portadas y en las filas que distinguen lo digital de lo físico. Versión 11 de la exportación.
- [x] 2AJ "Finished in" muestra cada temporada por separado, y las temporadas de una serie tienen su propia fecha de fin. Versión 1.6.1.
- [ ] 2Q Resumen del año (después de 2V, que le da sus datos).
- [ ] 2R Historial de actividad.
- [ ] 2S Repeticiones: cada vez que algo se vuelve a jugar, leer o ver.

### Pendiente de 2B
- [ ] Probar en el teléfono (puntos 8 y 9 de la lista del README).
- [x] Importar el archivo de Obsidian en el teléfono.

### Pendiente de 2C
- [x] Probar TMDB, IGDB, Google Books y Steam con claves reales desde el computador.
- [ ] Probar en el teléfono (punto 10 de la lista del README).
- [x] Clave de TMDB (gratis para uso no comercial; exige mostrar su logo y aviso, y no permite guardar datos en caché más de 6 meses).
- [x] App de desarrollador de Twitch para IGDB (gratis para uso no comercial, 4 consultas por segundo).
- [ ] Leer los términos de AniList: https://docs.anilist.co/guide/terms-of-use (la página no se pudo leer automáticamente).

### Hecho de 2D
- [x] Importar de Steam: juegos nuevos, tiempo de juego y portadas faltantes, con una revisión antes de guardar. Probado con la biblioteca real.
- [x] Relacionar el anime con AniList, con una revisión antes de guardar. En una prueba con los 76 títulos, 57 coincidieron solo por el título.
- Descartado: importar de Playnite y PlayStation, porque necesitan un plugin con la cookie de sesión de la cuenta; los juegos de consola se agregan a mano. Listas de anime y películas, porque no se usa ningún servicio.

### Pendiente de 2D
- [ ] Relacionar el anime en el teléfono (punto 11 de la lista del README).

### Pendiente de 2E
- [ ] Probar en el teléfono (puntos 8, 9 y 12 de la lista del README).

### Pendiente de 2F
- [ ] Probar en el teléfono (puntos 9, 12, 13 y 14 de la lista del README).
- [ ] Relacionar antes el anime con AniList: solo se puede agrupar el anime relacionado.

### Pendiente de 2G
- [ ] Probar en el teléfono con la clave real de Steam (puntos 15 y 16 de la lista del README). La prueba en el computador usó una cuenta simulada. El servicio que da los totales (IPlayerService/GetAchievementsProgress) no tiene documentación oficial; si falla, abrir la lista de un juego igual da su total.

### Pendiente de 2H
- [ ] Probar en el teléfono (puntos 17 y 18 de la lista del README).
- [ ] Elegir cómo tratar OVAs, especiales y sagas de películas (ideas entregadas al usuario).

### Pendiente de 2I
- [ ] Probar en el teléfono (punto 19 de la lista del README).

### Pendiente de 2J
- [ ] Probar en el teléfono (punto 20 de la lista del README).

### Pendiente de 2K
- [x] Probar la actualización de Steam y sus sugerencias con la cuenta real.
- [ ] Probar lo demás en el teléfono (puntos 21 y 22 de la lista del README).

### Pendiente de 2L
- [x] Instalar Java y las herramientas de Android, y crear el primer APK (40 MB).
- [ ] Hacer un respaldo de la clave de firma (`local/android/`).
- [x] Instalar el APK y usarlo en el teléfono.
- [ ] Instalar una versión nueva encima de la anterior y comprobar que los datos se conservan (punto 24 de la lista del README).
- [x] Medir la próxima compilación: la versión 1.3.0 tardó 8.8 minutos. Las dos primeras tardaron 27.5 y 28.9; desde entonces se conserva la carpeta `android` y Gradle tiene 4 GB en vez de 2.

Tiempos de compilación del APK, en minutos. `npm run apk` dice el tiempo al final; agregar una fila por cada versión nueva.

| Versión | Fecha | Minutos | Carpeta android |
|---|---|---|---|
| 1.0.0 | 2026-12-29 | 27.5 | desde cero |
| 1.1.0 | 2026-12-29 | 28.9 | desde cero |
| 1.2.0 | 2026-12-29 | 11.1 | conservada |
| 1.3.0 | 2026-12-30 | 8.8 | conservada |
| 1.4.0 | 2026-12-30 | 9.2 | conservada |
| 1.4.1 | 2026-12-30 | 10.4 | conservada |
| 1.5.0 | 2026-12-30 | 7.3 | conservada |

### Pendiente de 2M
- [ ] Probar en el teléfono (punto 25 de la lista del README).

### Pendiente de 2N
- [ ] Probar en el teléfono (punto 26 de la lista del README).
- [x] Decidir con el usuario qué campos de la ficha ocultar o mover (hecho en 2O).

### Pendiente de 2O
- [ ] Probar en el teléfono (puntos 21, 23 y 27 a 29 de la lista del README).

### Pendiente de 2P
- [ ] Probar en el teléfono (puntos 1, 4, 8, 10 y 30 a 33 de la lista del README).

### Pendiente de 2T
- [ ] Probar en el teléfono (puntos 34 y 35 de la lista del README).

### Pendiente de 2U
- [ ] Probar en el teléfono (puntos 36 a 38 de la lista del README).

### Pendiente de 2V
- [ ] Probar en el teléfono (puntos 40 y 41 de la lista del README).

### Pendiente de 2W
- [ ] Probar en el teléfono (punto 39 de la lista del README).
- [ ] Leer los términos de Kitsu (su documentación no se pudo leer automáticamente).

### Pendiente de 2X
- [ ] Probar en el teléfono (punto 42 de la lista del README).

### Pendiente de 2Y
- [ ] Probar en el teléfono (puntos 12, 17, 18 y 43 a 45 de la lista del README). La prueba en el computador no puede mostrar las portadas en gris de Android.

### Pendiente de 2Z
- [ ] Probar en el teléfono (puntos 46 a 48 de la lista del README).

### Pendiente de 2AA
- [ ] Probar en el teléfono (puntos 19 y 49 de la lista del README).

### Pendiente de 2AB
- [ ] Probar en el teléfono (punto 50 de la lista del README). El computador no puede probar el gesto.

### Pendiente de 2AC
- [ ] Probar en el teléfono (puntos 22 y 51 a 53 de la lista del README).

### Pendiente de 2AD a 2AH
- [ ] Probar en el teléfono (puntos 54 a 58 de la lista del README). La cámara de 2AH no se pudo probar en el computador.

### Pendiente de 2AI y 2AJ
- [ ] Probar en el teléfono (puntos 59 a 63 de la lista del README).
- [ ] Los juegos marcados antes solo dicen PlayStation, Nintendo o Xbox: hay que elegir sus sistemas, varios a la vez desde Collection.

### Episodios y tomos en los catálogos (revisado el 2026-12-30)
El estudio en el que se basan 2U y 2W.
- Series: TMDB tiene todo. Los detalles dan las temporadas con su número de episodios y el último y el próximo episodio; cada temporada da sus episodios con número, título, fecha, duración e imagen. Es una consulta por temporada.
- Anime: AniList da el total de episodios y, si está en emisión, el número y la fecha del próximo. Los títulos vienen de sitios de streaming y no están completos: de los 50 anime de TV más populares, 33 los tienen todos, 11 algunos y 6 ninguno.
- Títulos de anime: Kitsu conoce los ids de AniList y tiene los títulos de cada temporada. De los 50 anime más populares, tiene los 50, y 49 con el mismo número de episodios. Algunos no tienen títulos (Horimiya) o no todos. Es la fuente que usa 2W, porque los títulos de AniList muchas veces son de otra temporada.
- Manga: AniList da el total de tomos y capítulos, pero solo cuando el manga terminó: 49 de los 50 terminados más populares tienen los tomos, y ninguno de los 50 más populares en publicación. Dimension W tiene 16 tomos y 116 capítulos. No hay una lista de tomos.
- Libros: Google Books y Open Library responden por un tomo, con su número en el título ("Dimension W, Vol. 2", "DIMENSION W 10"). No dicen cuántos hay.
- Otros: Kitsu da los mismos totales que AniList para Dimension W. MangaDex da el último tomo (29 en Vinland Saga) y el id de AniList, pero no encontró Dimension W y no permite usar sus imágenes directamente. Jikan (MyAnimeList) no respondió en dos intentos.
- Portadas de los tomos: una búsqueda por título y autor en Google Books y Open Library, que solo conserva el nombre exacto. Encontró las 16 de Dimension W, 32 de 34 de Attack on Titan y 24 de 37 de Vagabond.

### Siguiente
- [ ] Documentar las funciones nuevas de las demás categorías, un archivo por categoría en docs/features/ (por definir con el usuario).

## Fase 3: Google Drive
- Respaldo y sincronización con un archivo visible `Lector/collection.json` (scope drive.file).
- Mezcla por id usando updated_at y respetando deleted_at (reutiliza src/lib/sync/merge.ts).
- Subir también las portadas tomadas con la cámara: hoy son archivos locales y el JSON solo guarda su ruta.
- Requiere una development build de la app (gratis en Android): el inicio de sesión con Google no funciona en Expo Go.

## Fase 4: Web / Windows
- La misma app exportada a web como PWA instalable en Windows.
- En la web, expo-sqlite necesita configuración adicional (wasm y cabeceras COOP/COEP); es viable porque todo el acceso a datos pasa por src/lib/db/.
- El ISBN se ingresa por teclado o con un lector USB (la búsqueda de la pestaña Add ya lo admite).

## Ideas
- Una fila en Home con lo que está al día y tiene episodios nuevos.
- Exportar a Obsidian: una nota Markdown por registro, con propiedades.
- Códigos de barras de juegos con UPCitemdb (plan trial, unas 100 consultas al día).
- Lista de deseos.
- Préstamos.
- Precios de mercado (PriceCharting, de pago).
