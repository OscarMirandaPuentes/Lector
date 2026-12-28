# Lector: reglas del proyecto

App para catalogar coleccionables (libros; más adelante videojuegos) escaneando el código de barras.
Stack: Expo SDK 58 (React Native) + TypeScript + expo-router + expo-sqlite. Plataforma de prueba: Android con Expo Go.
Responder siempre al usuario en español.

## Interfaz
- Nunca usar emojis: ni en la interfaz, ni en textos, código, comentarios, commits o documentación.
- Iconos: solo Ionicons en variante "-outline" de @expo/vector-icons, a través del componente src/components/ui/icon.tsx (su tipo solo admite nombres "-outline"). Tamaño 24 en la barra de pestañas y 20 dentro de las pantallas (IconSize en el tema). Ningún icono decorativo: cada icono corresponde a una acción o a un estado. Los botones que solo tienen icono llevan accessibilityLabel.
- Diseño sencillo y elegante: tipografía del sistema, paleta neutra con un único color de acento, sin degradados ni ilustraciones, con sombras mínimas o ninguna. Solo se usan las animaciones nativas de navegación.
- Todos los colores y espaciados salen de src/constants/theme.ts (tema claro y oscuro según el sistema, vía src/hooks/use-theme.ts). Prohibido escribir colores sueltos en los componentes.
- Navegación principal: barra de pestañas inferior (Tabs de expo-router) con icono y etiqueta corta. Sin menú hamburguesa ni botones flotantes. Las acciones secundarias van dentro de la pantalla como filas o botones de texto.
- Reutilizar los componentes de src/components/ui/ (AppText, TextButton, IconButton, ListRow, Banner, TextField) antes de crear otros.
- Textos de la interfaz en español, cortos y directos. Áreas táctiles de al menos 44 px.

## Rendimiento
- Pocas dependencias: preferir los módulos de Expo. Justificar cualquier librería nueva antes de añadirla. Instalar con `npx expo install` (desde bash, las de desarrollo con `npx expo install paquete -- --dev`).
- Listas con FlatList y alto de fila fijo (getItemLayout). Portadas con expo-image y caché en disco, como miniaturas pequeñas.
- La cámara solo está montada mientras la pestaña Escanear está visible.
- Consultar primero la base local y después la API. Toda llamada de red lleva un timeout de 8 s y nunca se reintenta en bucle.

## Datos y arquitectura (preparado para sincronización)
- Estructura: rutas en src/app/, componentes en src/components/, lógica en src/lib/. La lógica no importa componentes; las pantallas llaman a src/lib/.
- SQLite solo se usa a través de src/lib/db/. Ninguna pantalla escribe SQL.
- Cada registro tiene id UUID (expo-crypto), created_at, updated_at (ISO 8601 en UTC) y deleted_at (borrado lógico). Nunca se borran filas físicamente, y toda modificación actualiza updated_at.
- El esquema cambia mediante migraciones numeradas en src/lib/db/migrations.ts (PRAGMA user_version). Una migración ya aplicada no se edita nunca.
- El JSON de exportación (src/lib/sync/format.ts) es el formato de sincronización y lleva schemaVersion. Si cambia, se sube la versión. La mezcla de colecciones está en src/lib/sync/merge.ts.
- Las claves de API van en .env con el prefijo EXPO_PUBLIC_ y se leen en src/lib/config.ts. El archivo .env no se sube a git; .env.example documenta las variables.
- Lo específico del móvil (cámara, vibración) queda dentro de los componentes de pantalla, para que una futura versión web pueda sustituirlo.

## Código y calidad
- TypeScript estricto. Nombres en inglés; comentarios y documentación en español. Nombres de archivo en kebab-case (convención del template de Expo).
- Las APIs de Expo cambian en cada SDK: leer AGENTS.md y consultar la documentación versionada (https://docs.expo.dev/versions/v58.0.0/) en lugar de confiar en la memoria.
- Las funciones puras (ISBN, normalizadores de las APIs, merge, formato de exportación) tienen pruebas unitarias con jest-expo (archivos *.test.ts junto al código).
- Antes de dar una tarea por terminada, ejecutar `npm run check` (tsc, lint, pruebas y verificación de que no hay emojis).
- No hacer commits sin que el usuario lo pida.

## Notas técnicas
- Google Books sin clave devuelve 429 (cuota pública agotada). Sin clave, la app consulta primero Open Library.
- @expo/vector-icons está anunciado como futuro deprecado, pero es lo que funciona en Expo Go. Al pasar a development build (Fase 3), migrar a @react-native-vector-icons/ionicons.
- NativeTabs no se usa: sus iconos vectoriales exigen development build.
- Ivrea Argentina (ISBN 978-84) y Panini México (978-607) no están en ninguna fuente abierta revisada; ver ROADMAP.md. No proponer scraping de catálogos de manga (sin API pública).
- Portadas tomadas con la cámara: captura en src/components/cover-photo.ts (expo-image-picker + expo-image-manipulator, 600 px) y archivos en Paths.document/covers vía src/lib/covers.ts. No viajan dentro del JSON de exportación.

## Hoja de ruta
- ROADMAP.md tiene las fases. Al terminar cada iteración, marcarla y anotar lo pendiente.
- No implementar fases futuras (videojuegos, Google Drive, web o Windows) sin que el usuario lo pida.
- Idea de Google Drive: archivo visible Lector/coleccion.json (scope drive.file). Mezcla por id usando updated_at y respetando deleted_at. Los duplicados por código de barras se resuelven al sincronizar.
- Idea de web/Windows: el mismo código Expo exportado a web como PWA instalable en Windows. El ISBN se ingresa por teclado o con un lector USB.
