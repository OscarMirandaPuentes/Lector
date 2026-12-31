# Lector: reglas del proyecto

Espejo en español de [CLAUDE.md](../../CLAUDE.md). Si hay diferencias, vale la versión en inglés.

App para llevar el registro de hobbies: libros, videojuegos, anime, manga, series y películas. Todo se agrega desde una sola búsqueda, a mano o, en el caso de los libros, escaneando el código de barras; ROADMAP.md indica qué está implementado.
Stack: Expo SDK 58 (React Native) + TypeScript + expo-router + expo-sqlite. Plataforma de prueba: Android con Expo Go, y un APK creado en esta computadora.

## Idioma
El usuario está practicando inglés, así que este proyecto se trabaja en inglés.
- Responder al usuario solo en inglés.
- Si un mensaje no está en inglés, no ejecutarlo: pedir al usuario que lo escriba de nuevo en inglés y ayudar con el vocabulario si hace falta.
- Cuando un mensaje tenga un error de inglés notable, terminar la respuesta con una corrección corta. Ignorar los errores de tecleo menores.
- Los textos de la interfaz, el código, los comentarios, la documentación y los commits van en inglés.
- La documentación tiene un espejo en español en docs/es/: README.md, ROADMAP.md, features/ y CLAUDE.es.md (este archivo). Todo cambio en uno de estos documentos actualiza su espejo en la misma tarea. La versión en inglés es la que manda.
- docs/features/ tiene un archivo por categoría (hoy, games.md y manga.md), más general.md para lo que comparten todas, con sus funciones nuevas: objetivo, estado, reglas, datos y pendiente. Todo cambio en una función actualiza su archivo.
- AGENTS.md viene de Expo y no tiene espejo.

## Interfaz
- Nunca usar emojis: ni en la interfaz, ni en textos, código, comentarios, commits o documentación.
- Iconos: solo Ionicons en variante "-outline" de @expo/vector-icons, a través del componente src/components/ui/icon.tsx (su tipo solo admite nombres "-outline"). Tamaño 24 en la barra de pestañas, 20 dentro de las pantallas y 36 en los cuadros con opciones de un diálogo (IconSize en el tema). Ningún icono decorativo: cada icono corresponde a una acción o a un estado. Los botones que solo tienen icono llevan accessibilityLabel. La única excepción a Ionicons son los logos de las plataformas (src/components/platform-picker.tsx), archivos SVG de una sola forma en assets/images/platforms/ que toman el color del tema.
- Diseño sencillo y elegante: tipografía del sistema, paleta neutra con un único color de acento (más el verde, ámbar y rojo de las calificaciones), sin ilustraciones, con sombras mínimas o ninguna. Los únicos degradados son el de una portada que se desvanece en el fondo (src/components/cover-backdrop.tsx) y la sombra detrás de los botones que van sobre ella (src/components/detail-bar.tsx). Solo se usan las animaciones nativas de navegación, salvo el icono del botón flotante, que gira mientras trabaja.
- Todos los colores y espaciados salen de src/constants/theme.ts (tema claro y oscuro según el sistema, vía src/hooks/use-theme.ts). Prohibido escribir colores sueltos en los componentes.
- Navegación principal: barra de pestañas inferior (Tabs de expo-router) con icono y etiqueta corta. El orden es Home, Collection, Add, Settings, y la app abre en Home. Sin menú hamburguesa. El único botón flotante es el de Home que actualiza desde Steam (FloatingButton), y solo se muestra si la clave de Steam está guardada. Stats se abre desde la barra de título de Home. Las acciones secundarias van dentro de la pantalla como filas o botones de texto.
- Reutilizar los componentes de src/components/ui/ (AppText, TextButton, IconButton, ListRow, Banner, TextField, SavedField, Select, Chips, DateField, Dialog, ScoreBadge, ProgressLine, ColumnChart, FloatingButton) antes de crear otros. Para elegir de una lista siempre se usa Select, la lista desplegable; para elegir varias opciones a la vez, Chips. Dos o tres acciones para elegir, como el origen de una portada, van en un Dialog como cuadros con un icono (DialogOptions). Para las fechas siempre se usa DateField, que abre el calendario del teléfono (@react-native-community/datetimepicker) y no permite fechas futuras. La fecha de fin usa FinishField (src/components/finish-field.tsx), que también acepta solo un año.
- Cada registro tiene una sola marca (ItemMark en src/components/status-badge.tsx): su calificación o, si no tiene, el icono de su estado en un cuadro neutro. El Backlog no tiene. Solo las calificaciones llevan color. Las portadas de lo pausado o abandonado se ven en gris (isSetAside, la propiedad muted de ItemCover).
- La ficha de un registro está en src/components/item-detail.tsx, una página de la lista horizontal de src/app/item/[id].tsx. Solo se abre con openItem (src/components/open-item.ts), que recibe la lista por la que se desliza; sin ella no se puede deslizar. Solo la página que está en pantalla (isActive) usa la red o cambia la barra de estado. La copia física siempre va justo debajo de las fechas.
- Textos de la interfaz cortos y directos. Áreas táctiles de al menos 44 px.

## Rendimiento
- Pocas dependencias: preferir los módulos de Expo. Justificar cualquier librería nueva antes de añadirla. Instalar con `npx expo install` (desde bash, las de desarrollo con `npx expo install paquete -- --dev`).
- Listas con FlatList y altos de fila fijos (getItemLayout). Collection tiene tres vistas: lista, portadas y categorías (src/lib/categories.ts). La vista y el orden elegidos se guardan en src/lib/db/preferences.ts. Collection lee todos los registros una vez y los filtra en memoria (src/lib/filters.ts); solo la búsqueda vuelve a leer la base. Portadas con expo-image y caché en disco, como miniaturas pequeñas. Solo una portada usada como fondo pide su versión más grande (largeCoverUrl en src/lib/covers.ts).
- Home muestra lo último que cambió como una tarjeta grande con su portada difuminada (src/components/hero-card.tsx). Debajo, filas que se deslizan hacia los lados, con tarjetas de tamaño fijo (src/components/cover-row.tsx): Continue (lo demás en progreso), Up next (lo planeado) y Played recently. El orden solo cambia al abrir la pantalla, nunca mientras el usuario está tocando.
- La cámara solo está montada mientras el escáner está visible (src/app/scan.tsx), que se abre con el botón del código de barras de la búsqueda.
- Consultar primero la base local y después la API. Toda llamada de red lleva un timeout de 8 s y nunca se reintenta en bucle.

## Datos y arquitectura (preparado para sincronización)
- Estructura: rutas en src/app/, componentes en src/components/, lógica en src/lib/. La lógica no importa componentes; las pantallas llaman a src/lib/.
- SQLite solo se usa a través de src/lib/db/. Ninguna pantalla escribe SQL.
- Cada registro tiene id UUID (expo-crypto), created_at, updated_at (ISO 8601 en UTC) y deleted_at (borrado lógico). Nunca se borran filas físicamente, y toda modificación actualiza updated_at. La única excepción es Settings > Delete all data (eraseAllItems), para poder importar de nuevo un respaldo.
- El esquema cambia mediante migraciones numeradas en src/lib/db/migrations.ts (PRAGMA user_version). Una migración ya aplicada no se edita nunca.
- Las reglas de seguimiento (estado, progreso, calificación, fechas) están en src/lib/tracking.ts. El progreso se guarda en páginas, capítulos, episodios o, para los juegos, minutos. La calificación se guarda de 0 a 100 y se muestra como un número entero de 1 a 10 (scoreOf). Solo se califica lo completado, al día o abandonado (canScore); en cualquier otro estado la calificación se oculta, pero se conserva. La calificación que se muestra siempre es ratingOf, que da el promedio de las temporadas a una serie sin calificación propia. finishedAt es una fecha o solo un año ("2014", isFinishDate): nunca se inventa un día. Cómo se ven el estado y el progreso en una línea lo decide summarizeTracking y lo dibuja src/components/tracking-line.tsx. Pasar algo a In progress desde el Backlog o desde Planned llena su fecha de inicio con la de hoy, también cuando se agrega con ese estado (withStatus). "up_to_date" es para lo que tendrá más después de todo lo que ha salido: solo lo ofrecen series, anime y manga (statusChoices), y no cuenta como completado. Un estado vacío es el Backlog: ahí va todo lo que se agrega sin estado. Se guarda como null y nunca se adivina. Un grupo cuyos registros tienen estados distintos es "mixed" y no muestra ninguno.
- Las reglas de Home (el botón de cada registro, el orden, lo que sigue y los juegos sugeridos) están en src/lib/home.ts. Los números de Stats están en src/lib/stats.ts, y lo que ofrece la pantalla de años en src/lib/years.ts.
- Los cambios que una pantalla muestra al instante se guardan con useItemSaver, que usa la única cola de src/lib/db/save-queue.ts. Una pantalla que lee registros justo después de un cambio espera antes a pendingSaves.
- Un juego es un solo registro aunque se haya comprado en varias plataformas: "platforms" tiene una marca por fabricante (Steam, PlayStation, Nintendo, Xbox) y "platform" es un texto para las demás, que solo se escribe en el formulario manual. Las reglas están en src/lib/platforms.ts y docs/features/games.md. Un juego con una marca siempre se posee.
- "physical" es la lista de formatos que el usuario tiene en su estante (src/lib/physical.ts, docs/features/general.md). Solo un libro escaneado se marca por sí solo ("print"); todo lo demás se pregunta y nunca se adivina, y las importaciones nunca lo marcan. Un formato también activa "owned". Un manga no tiene formato propio: lo tienen sus tomos.
- "owned" se guarda y se exporta, pero la interfaz no lo muestra desde la iteración 2J. Se conserva para una posible lista de deseos. Lo mismo pasa con "condition" (el estado físico) desde la iteración 2O.
- Las películas de anime son registros de anime con el formato "movie". El manga se registra por serie.
- Los tomos de un manga son libros en su grupo, con su número en "volume" (src/lib/volumes.ts, docs/features/manga.md). Aparecen y cuentan en Manga: en Collection, filterItems los muestra cuando su manga pasa los filtros; la búsqueda de Add los encuentra con followSeries; y splitVolumes los saca de los totales. "volume" solo se llena dentro de un grupo. El total del manga es volumesTotal. Todo lo nuevo se guarda con saveInSeries, que encuentra el grupo y completa un tomo que se marcó a mano.
- Los episodios (src/lib/episodes.ts) son solo un número y un título. Lo visto es el progreso del registro, nunca una marca por episodio. La lista es una copia del catálogo en la columna "episodes": no se exporta y no toca updated_at.
- Las temporadas (src/lib/seasons.ts, src/components/season-list.tsx): una sola lista para dos clases de datos, que nunca se convierten una en la otra. Una serie es un solo registro, con sus temporadas en la columna "seasons" (una copia de TMDB con las reglas de "episodes") y sus calificaciones en "seasonRatings", que se exporta. Las temporadas de un anime son los registros de su grupo. Marcar una temporada de una serie solo mueve su progreso, nunca su estado.
- Collection tiene una sola selección para toda acción sobre varios registros (src/components/selection-bar.tsx, src/lib/selection.ts). Eliminar varios siempre pregunta antes y ofrece Undo (softDeleteItems, restoreItems).
- Dos registros activos nunca comparten código de barras ni, salvo los libros, el mismo tipo, fuente e id de la fuente.
- El JSON de exportación (src/lib/sync/format.ts) es el formato de sincronización y lleva schemaVersion. Si cambia, se sube la versión y se siguen aceptando las anteriores. La mezcla de colecciones está en src/lib/sync/merge.ts.
- La búsqueda en catálogos está en src/lib/catalog.ts, con un parser por fuente en src/lib/lookup/: TMDB (películas, series), IGDB (juegos), AniList (anime, manga) y, para los libros, Google Books u Open Library. Kitsu solo da los títulos de los episodios de anime, a partir del id de AniList. Solo busca cuando el usuario lo confirma o cambia la categoría, nunca con cada tecla.
- La pestaña Add tiene una sola búsqueda para todas las categorías (src/lib/search-all.ts, src/components/catalog-search.tsx). Muestra primero la colección y después una sección por categoría, con una petición por catálogo. Un catálogo que falla no oculta a los demás.
- Un resultado de búsqueda nunca se guarda con un solo toque: abre una vista previa (src/components/add-preview.tsx) donde el usuario elige el estado y lo agrega. Un libro escaneado se guarda enseguida con Undo, porque un ISBN es exacto.
- Las importaciones de tiendas están en src/lib/import/. planImport decide los cambios y el usuario los confirma antes de guardarlos. A lo ya registrado solo le agregan tiempo de juego, logros de Steam, el id de la app de Steam, la marca de Steam y portadas faltantes, y nunca tocan estado, calificación ni notas.
- Los juegos jugados con Steam Families sin comprarlos también vienen de Steam (include_family_licenses en src/lib/import/steam.ts). No llevan la marca de Steam, porque las marcas dicen dónde se compró un juego: "platform" dice "Steam Family". Steam los rechaza en los totales rápidos de logros, así que fetchSharedCounts los pide uno por uno.
- Los títulos solo coinciden cuando son iguales sin símbolos, mayúsculas ni acentos (titleKey), nunca por parecido: "Hades" no es "Hades II".
- La única importación sin revisión es la actualización de Steam en Home (src/lib/import/steam-refresh.ts). Solo cambia las horas y los logros de los juegos ya relacionados con Steam. Los juegos jugados hace poco se sugieren, y su estado solo cambia cuando el usuario toca Start.
- Logros de Steam (src/lib/import/steam-achievements.ts): los totales se guardan en el registro y llegan con la importación de Steam. La lista de un juego se pide al abrirla y no se guarda; también actualiza el total. steamAppId enlaza con Steam un juego de otra fuente.
- src/lib/import/anilist-match.ts relaciona con AniList el anime sin fuente. Solo completa campos vacíos y espera entre búsquedas para respetar el límite.
- Las temporadas de anime siguen siendo registros separados que comparten groupId y groupTitle (src/lib/groups.ts). El id del grupo es el id de AniList de la primera entrada, que se encuentra siguiendo las precuelas (src/lib/import/anime-groups.ts). Un anime, un manga o un libro que el usuario separa recibe un id de grupo propio (leavePatch), y nada lo vuelve a agrupar por sí solo. Las temporadas y los tomos que ya estaban guardados se agrupan desde Settings con una revisión (src/lib/import/group-proposal.ts, src/components/group-review.tsx).
- El usuario también puede agrupar a mano registros de un mismo tipo, o un manga con libros (canShareGroup, src/lib/manual-groups.ts). Los títulos parecidos solo se sugieren, nunca se agrupan sin el usuario. Si entre ellos hay un grupo de AniList, se conserva su id, para que las temporadas nuevas sigan entrando, y un grupo conserva el nombre que le dio el usuario.
- Orden de un grupo (sortMembers en src/lib/groups.ts): primero los lugares que eligió el usuario (groupOrder), y lo que entra después va al final. Si no hay, un manga va antes que sus tomos, que siguen su número. En lo demás, el número del título (titleNumbers en src/lib/text.ts), y si los números no ordenan todos los títulos, el año de estreno. La regla se elige para todo el grupo, nunca para cada par.
- groupCoverUrl es la portada que el usuario eligió para un grupo. Igual que groupTitle, la guardan todos sus registros. Una foto usada para un grupo siempre es una copia, porque un registro borra su propio archivo cuando cambia su portada.
- Las claves de los servicios (TMDB, Twitch, Steam) se ingresan en la app, a mano o desde un archivo de texto (src/lib/keys-file.ts), y se guardan con expo-secure-store (src/lib/credentials.ts). Nunca van en variables EXPO_PUBLIC_, que se pueden leer en el paquete de la app, ni en exportaciones o registros.
- La clave de Google Books va en .env con el prefijo EXPO_PUBLIC_ y se lee en src/lib/config.ts. El archivo .env no se sube a git; .env.example documenta las variables.
- Lo específico del móvil (cámara, calendario, vibración) queda dentro de los componentes de pantalla, para que una futura versión web pueda sustituirlo.

## Código y calidad
- Los archivos de texto usan saltos de línea LF (.gitattributes).
- TypeScript estricto. Nombres de archivo en kebab-case (convención del template de Expo).
- Las APIs de Expo cambian en cada SDK: leer AGENTS.md y consultar la documentación versionada (https://docs.expo.dev/versions/v58.0.0/) en lugar de confiar en la memoria.
- Las funciones puras (ISBN, normalizadores de las APIs, seguimiento, merge, formato de exportación) tienen pruebas unitarias con jest-expo (archivos *.test.ts junto al código). src/lib/db/items.test.ts ejecuta las migraciones y consultas reales sobre el SQLite de Node.
- Antes de dar una tarea por terminada, ejecutar `npm run check` (tsc, lint, pruebas y verificación de que no hay emojis).
- No hacer commits ni push sin que el usuario lo pida. En su lugar, dar los comandos (ver Comandos de git).

## Comandos de git
Cuando una tarea deja cambios en el árbol de trabajo, terminar la respuesta con los commits listos para copiar. Los ejecuta el usuario.
- Mirar primero el estado real, sin fiarse de la memoria de la sesión: `git status --porcelain -uall` y `git diff --stat`, más `git diff` de lo que la sesión no tocó.
- Una sección numerada por cada cambio lógico, aunque solo haya uno. Ordenarlas para que cada commit compile por sí solo: el código compartido antes que el código que lo usa, y las migraciones antes que el código que las necesita.
- Formato de cada sección, con cada comando como código en línea:
  1. Change: scores are shown as colored squares.
     - `git add "src/components/ui/score-badge.tsx" "src/app/item/[id].tsx"`
     - `git commit -m "Show scores as colored squares from 1 to 10" -m "Co-Authored-By: ..."`
- Las rutas son explícitas y van entre comillas dobles, porque (tabs) y [id] las necesitan en PowerShell y en bash. Nunca `git add .` ni `git add -A`. Los archivos borrados también se incluyen.
- Un archivo va en una sola sección. Si mezcla dos cambios, va con el principal, y la respuesta lo dice.
- Los mensajes van en inglés y dicen qué cambia. La línea Co-Authored-By de la sesión va en un segundo -m.
- Los cambios que ya estaban antes de la sesión van en su propia sección, marcados como tales.
- Terminar con "Left out" y el motivo si algún archivo no debe ir en un commit.

## Notas técnicas
- TMDB exige su logo y aviso en Settings (no quitarlos ni cambiarles el color) y actualizar sus datos antes de 6 meses: refreshStaleItems lo hace al iniciar usando fetched_at.
- Límites de consultas: AniList 30 por minuto (cada búsqueda dentro de una petición agrupada cuenta), IGDB 4 por segundo.
- Google Books sin clave devuelve 429 (cuota pública agotada). Sin clave, la app consulta primero Open Library.
- @expo/vector-icons está anunciado como futuro deprecado, pero es lo que funciona en Expo Go. Al pasar a development build (Fase 3), migrar a @react-native-vector-icons/ionicons.
- NativeTabs no se usa: sus iconos vectoriales exigen development build.
- Ivrea Argentina (ISBN 978-84) y Panini México (978-607) no están en ninguna fuente abierta revisada; ver ROADMAP.md. No proponer scraping de catálogos de manga (sin API pública).
- Fotos de portada: se toman con la cámara o se eligen de la galería en src/components/cover-photo.ts (expo-image-picker + expo-image-manipulator, 600 px) y archivos en Paths.document/covers vía src/lib/covers.ts. En la ficha, la portada es el fondo y el botón redondo de arriba a la derecha la cambia (src/components/cover-button.tsx). No viajan dentro del JSON de exportación.

- APK: `npm run apk` (scripts/build-apk.mjs) prepara android/ a partir de app.json, así que esa carpeta nunca se edita a mano, y firma con la clave de local/android/. La carpeta se conserva entre compilaciones, porque Gradle guarda en ella lo ya compilado. scripts/android-project.mjs la genera desde cero solo cuando cambian la configuración de app.json, las imágenes que usa o package-lock.json; una versión nueva no cuenta. Nunca borrar ni reemplazar esa clave, ni cambiar android.package: la app instalada no se podría actualizar y perdería sus datos. En cada APK nuevo, subir version y android.versionCode en app.json. La compilación corre solo en esta computadora; el código no se sube a servicios de compilación. scripts/long-paths.gradle hace que todas las librerías usen CMake 3.31.6, porque el predeterminado falla con las rutas largas de Windows. La tarea del bundle de JS siempre se ejecuta de nuevo (--rerun), porque Gradle no ve los cambios en imágenes o en .env.
- Al importar una colección, las fotos de portada que no están en el teléfono quedan vacías (withoutMissingCovers en src/lib/covers.ts).
- La exportación se guarda en una carpeta que elige el usuario (src/lib/export-file.ts, Directory.pickDirectoryAsync). En una carpeta elegida los archivos se crean con createFile, porque File.create falla ahí. El APK cambia los nombres de las clases de Java, así que los códigos de error de Expo que salen del nombre de una clase (ERR_PICKER_CANCELLED) solo son correctos en Expo Go: hay que comparar el mensaje.
- local/ está ignorada por git: datos personales, la clave de firma y scripts de un solo uso. local/obsidian-import.mjs convierte los diarios de Obsidian del usuario en un archivo para Import collection.

## Hoja de ruta
- ROADMAP.md tiene las fases. Al terminar cada iteración, marcarla y anotar lo pendiente.
- No implementar fases futuras sin que el usuario lo pida. La Fase 2 está aprobada, con una pausa después de cada parte para que el usuario la pruebe en el teléfono.
- Idea de Google Drive: archivo visible Lector/collection.json (scope drive.file). Mezcla por id usando updated_at y respetando deleted_at. Los duplicados por código de barras se resuelven al sincronizar.
- Idea de web/Windows: el mismo código Expo exportado a web como PWA instalable en Windows. El ISBN se ingresa por teclado o con un lector USB.
