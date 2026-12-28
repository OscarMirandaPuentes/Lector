# Lector: reglas del proyecto

Espejo en español de [CLAUDE.md](../../CLAUDE.md). Si hay diferencias, vale la versión en inglés.

App para llevar el registro de hobbies: libros, videojuegos, anime, manga, series y películas. Los libros se agregan escaneando su código de barras y lo demás buscando en su catálogo o a mano; ROADMAP.md indica qué está implementado.
Stack: Expo SDK 58 (React Native) + TypeScript + expo-router + expo-sqlite. Plataforma de prueba: Android con Expo Go.

## Idioma
El usuario está practicando inglés, así que este proyecto se trabaja en inglés.
- Responder al usuario solo en inglés.
- Si un mensaje no está en inglés, no ejecutarlo: pedir al usuario que lo escriba de nuevo en inglés y ayudar con el vocabulario si hace falta.
- Cuando un mensaje tenga un error de inglés notable, terminar la respuesta con una corrección corta. Ignorar los errores de tecleo menores.
- Los textos de la interfaz, el código, los comentarios, la documentación y los commits van en inglés.
- La documentación tiene un espejo en español en docs/es/: README.md, ROADMAP.md y CLAUDE.es.md (este archivo). Todo cambio en uno de estos documentos actualiza su espejo en la misma tarea. La versión en inglés es la que manda.
- AGENTS.md viene de Expo y no tiene espejo.

## Interfaz
- Nunca usar emojis: ni en la interfaz, ni en textos, código, comentarios, commits o documentación.
- Iconos: solo Ionicons en variante "-outline" de @expo/vector-icons, a través del componente src/components/ui/icon.tsx (su tipo solo admite nombres "-outline"). Tamaño 24 en la barra de pestañas y 20 dentro de las pantallas (IconSize en el tema). Ningún icono decorativo: cada icono corresponde a una acción o a un estado. Los botones que solo tienen icono llevan accessibilityLabel.
- Diseño sencillo y elegante: tipografía del sistema, paleta neutra con un único color de acento, sin degradados ni ilustraciones, con sombras mínimas o ninguna. Solo se usan las animaciones nativas de navegación.
- Todos los colores y espaciados salen de src/constants/theme.ts (tema claro y oscuro según el sistema, vía src/hooks/use-theme.ts). Prohibido escribir colores sueltos en los componentes.
- Navegación principal: barra de pestañas inferior (Tabs de expo-router) con icono y etiqueta corta. Sin menú hamburguesa ni botones flotantes. Las acciones secundarias van dentro de la pantalla como filas o botones de texto.
- Reutilizar los componentes de src/components/ui/ (AppText, TextButton, IconButton, ListRow, Banner, TextField, SavedField, ChoiceChips) antes de crear otros.
- Textos de la interfaz cortos y directos. Áreas táctiles de al menos 44 px.

## Rendimiento
- Pocas dependencias: preferir los módulos de Expo. Justificar cualquier librería nueva antes de añadirla. Instalar con `npx expo install` (desde bash, las de desarrollo con `npx expo install paquete -- --dev`).
- Listas con FlatList y alto de fila fijo (getItemLayout). Portadas con expo-image y caché en disco, como miniaturas pequeñas.
- La cámara solo está montada mientras la pestaña Add está visible con Books seleccionado.
- Consultar primero la base local y después la API. Toda llamada de red lleva un timeout de 8 s y nunca se reintenta en bucle.

## Datos y arquitectura (preparado para sincronización)
- Estructura: rutas en src/app/, componentes en src/components/, lógica en src/lib/. La lógica no importa componentes; las pantallas llaman a src/lib/.
- SQLite solo se usa a través de src/lib/db/. Ninguna pantalla escribe SQL.
- Cada registro tiene id UUID (expo-crypto), created_at, updated_at (ISO 8601 en UTC) y deleted_at (borrado lógico). Nunca se borran filas físicamente, y toda modificación actualiza updated_at. La única excepción es Settings > Delete all data (eraseAllItems), para poder importar de nuevo un respaldo.
- El esquema cambia mediante migraciones numeradas en src/lib/db/migrations.ts (PRAGMA user_version). Una migración ya aplicada no se edita nunca.
- Las reglas de seguimiento (estado, progreso, calificación, fechas) están en src/lib/tracking.ts. El progreso se guarda en páginas, capítulos, episodios o, para los juegos, minutos. La calificación va de 0 a 100. Un estado vacío significa "sin clasificar" y nunca se adivina.
- Las películas de anime son registros de anime con el formato "movie". El manga se registra por serie; los tomos escaneados son libros.
- Dos registros activos nunca comparten código de barras ni, salvo los libros, el mismo tipo, fuente e id de la fuente.
- El JSON de exportación (src/lib/sync/format.ts) es el formato de sincronización y lleva schemaVersion. Si cambia, se sube la versión y se siguen aceptando las anteriores. La mezcla de colecciones está en src/lib/sync/merge.ts.
- La búsqueda en catálogos está en src/lib/catalog.ts, con un parser por fuente en src/lib/lookup/: TMDB (películas, series), IGDB (juegos) y AniList (anime, manga). Solo busca cuando el usuario lo confirma, nunca con cada tecla.
- Las importaciones de tiendas están en src/lib/import/. planImport decide los cambios y el usuario los confirma antes de guardarlos. A lo ya registrado solo le agregan tiempo de juego y portadas faltantes, y nunca tocan estado, calificación ni notas.
- src/lib/import/anilist-match.ts relaciona con AniList el anime sin fuente. Solo completa campos vacíos y espera entre búsquedas para respetar el límite.
- Las claves de los servicios (TMDB, Twitch, Steam) se ingresan en la app, a mano o desde un archivo de texto (src/lib/keys-file.ts), y se guardan con expo-secure-store (src/lib/credentials.ts). Nunca van en variables EXPO_PUBLIC_, que se pueden leer en el paquete de la app, ni en exportaciones o registros.
- La clave de Google Books va en .env con el prefijo EXPO_PUBLIC_ y se lee en src/lib/config.ts. El archivo .env no se sube a git; .env.example documenta las variables.
- Lo específico del móvil (cámara, vibración) queda dentro de los componentes de pantalla, para que una futura versión web pueda sustituirlo.

## Código y calidad
- TypeScript estricto. Nombres de archivo en kebab-case (convención del template de Expo).
- Las APIs de Expo cambian en cada SDK: leer AGENTS.md y consultar la documentación versionada (https://docs.expo.dev/versions/v58.0.0/) en lugar de confiar en la memoria.
- Las funciones puras (ISBN, normalizadores de las APIs, seguimiento, merge, formato de exportación) tienen pruebas unitarias con jest-expo (archivos *.test.ts junto al código). src/lib/db/items.test.ts ejecuta las migraciones y consultas reales sobre el SQLite de Node.
- Antes de dar una tarea por terminada, ejecutar `npm run check` (tsc, lint, pruebas y verificación de que no hay emojis).
- No hacer commits sin que el usuario lo pida.

## Notas técnicas
- TMDB exige su logo y aviso en Settings (no quitarlos ni cambiarles el color) y actualizar sus datos antes de 6 meses: refreshStaleItems lo hace al iniciar usando fetched_at.
- Límites de consultas: AniList 30 por minuto (cada búsqueda dentro de una petición agrupada cuenta), IGDB 4 por segundo.
- Google Books sin clave devuelve 429 (cuota pública agotada). Sin clave, la app consulta primero Open Library.
- @expo/vector-icons está anunciado como futuro deprecado, pero es lo que funciona en Expo Go. Al pasar a development build (Fase 3), migrar a @react-native-vector-icons/ionicons.
- NativeTabs no se usa: sus iconos vectoriales exigen development build.
- Ivrea Argentina (ISBN 978-84) y Panini México (978-607) no están en ninguna fuente abierta revisada; ver ROADMAP.md. No proponer scraping de catálogos de manga (sin API pública).
- Portadas tomadas con la cámara: captura en src/components/cover-photo.ts (expo-image-picker + expo-image-manipulator, 600 px) y archivos en Paths.document/covers vía src/lib/covers.ts. No viajan dentro del JSON de exportación.

- local/ está ignorada por git: datos personales y scripts de un solo uso. local/obsidian-import.mjs convierte los diarios de Obsidian del usuario en un archivo para Import library.

## Hoja de ruta
- ROADMAP.md tiene las fases. Al terminar cada iteración, marcarla y anotar lo pendiente.
- No implementar fases futuras sin que el usuario lo pida. La Fase 2 está aprobada, con una pausa después de cada parte para que el usuario la pruebe en el teléfono.
- Idea de Google Drive: archivo visible Lector/collection.json (scope drive.file). Mezcla por id usando updated_at y respetando deleted_at. Los duplicados por código de barras se resuelven al sincronizar.
- Idea de web/Windows: el mismo código Expo exportado a web como PWA instalable en Windows. El ISBN se ingresa por teclado o con un lector USB.
