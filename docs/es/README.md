# Lector

Espejo en español de [README.md](../../README.md). Si hay diferencias, vale la versión en inglés.

App móvil para llevar el registro de hobbies. Registra libros, videojuegos, anime, manga, series y películas con estado, progreso y calificación. Los libros se agregan escaneando su código de barras; lo demás buscando en su catálogo o a mano.

- Reglas del proyecto: [CLAUDE.es.md](CLAUDE.es.md)
- Hoja de ruta: [ROADMAP.md](ROADMAP.md)
- Funciones por categoría: [todas las categorías](features/general.md), [juegos](features/games.md)
- Versión en inglés de la documentación: [README.md](../../README.md)

## Puesta en marcha

1. Instalar dependencias: `npm install`
2. Opcional: copiar `.env.example` como `.env` y poner la clave de Google Books.
3. Iniciar el servidor de desarrollo: `npx expo start`
4. En el teléfono Android, abrir Expo Go y escanear el código QR que aparece en la terminal.

## Claves de los servicios

El anime y el manga no necesitan clave. Para lo demás, crear las claves gratuitas e ingresarlas en Settings > Service keys; "Test catalogs" comprueba los catálogos. "Load from file" las lee de un archivo de texto con el formato descrito en `src/lib/keys-file.ts`; después hay que borrar ese archivo del teléfono.

- Películas y series: en [TMDB](https://www.themoviedb.org/settings/api), pedir una clave de API para uso personal. La clave corta es la más fácil de escribir.
- Juegos: en la [consola de desarrolladores de Twitch](https://dev.twitch.tv/console/apps), registrar una aplicación con `http://localhost` como URL de redirección y "Confidential" como tipo de cliente. Copiar el client ID y crear un client secret. Twitch pide autenticación en dos pasos en la cuenta.
- Biblioteca de Steam: crear una [clave de Steam Web API](https://steamcommunity.com/dev/apikey) y poner Game details en Public en la privacidad del perfil. Después usar Settings > Import from Steam.

## Crear el APK

El APK es la app por sí sola, sin Expo Go ni la computadora. Se crea en esta computadora y el código no se envía a ningún servicio; la compilación solo descarga herramientas y librerías.

Solo la primera vez, en una terminal propia:

1. Instalar Java: `winget install Microsoft.OpenJDK.17`. Windows pide permiso.
2. Instalar las herramientas de Android: `npm run apk:setup`. Pide aceptar los términos de Google y descarga cerca de 1.1 GB.

Cada vez:

1. Subir `version` y `android.versionCode` en `app.json`, y compilar: `npm run apk`. El resultado queda en `dist/`, con la versión en su nombre, para teléfonos de 64 bits. Una compilación desde cero tarda casi 30 minutos. Las siguientes reutilizan la carpeta `android`, salvo que cambien la configuración de la app, sus iconos o las librerías. Si una compilación falla sin una razón clara, borrar esa carpeta y compilar de nuevo. Mientras tanto, no editar el código y mantener la carpeta `android` cerrada en otros programas y terminales.
2. Copiar el archivo al teléfono, abrirlo y permitir la instalación desde esa app.

Hay que cuidar dos cosas:

- La primera compilación crea una clave de firma en `local/android/`. Hacer un respaldo de esa carpeta. Sin la clave, una versión nueva no puede reemplazar a la instalada: hay que desinstalar la app, y eso borra sus datos.
- No compartir el APK: la clave de Google Books de `.env` se puede leer dentro de él.

Para pasar la colección desde Expo Go, usar allí Settings > Export collection y en la app instalada Settings > Import collection. Son apps separadas, así que Expo Go conserva sus datos. Las claves de los servicios no viajan en ese archivo: hay que escribirlas de nuevo o usar "Load from file". Las portadas tomadas con la cámara tampoco viajan.

## Probar en el teléfono

1. En la pestaña Add, elegir Books y escanear 5 libros reales, incluidas ediciones en español: cada uno se guarda con su portada.
2. Volver a escanear uno: aparece "Already in your collection" y no se crea un duplicado.
3. Escanear algo que no es un libro (por ejemplo, un producto del supermercado): aparece "Not a book".
4. Escribir un ISBN que no esté en las APIs: "Add manually" abre el formulario con el ISBN ya escrito.
5. Con el modo avión activado: la colección y las portadas se siguen viendo, y al escanear aparece "No connection" con "Retry".
6. Cambiar el tema del teléfono entre claro y oscuro: la app cambia sin colores rotos.
7. Exportar desde Settings, usar "Delete all data", importar el archivo y comprobar que la colección queda igual.
8. En la pestaña Add, elegir otra categoría, buscar un título, agregarlo y encontrarlo con los filtros de Collection. Después de visitar otra pestaña, Add vuelve a preguntar la categoría.
9. En su ficha, cambiar estado, progreso, fechas y notas. Marcarlo como completado o abandonado: junto al estado aparece el cuadro punteado para calificarlo. Elegir una calificación, volver y abrirla de nuevo: todo quedó guardado. Probar también a volver con el teclado abierto.
10. Agregar otra vez el mismo resultado: aparece "Already in your collection". Buscar un juego importado de Steam y agregarlo: aparece "You may already have this".
11. En Settings > Match anime with AniList, buscar las coincidencias, elegir una a mano, volver con el botón atrás del teléfono (la revisión sigue abierta) y guardar.
12. En Collection, abrir las tres listas desplegables: cada menú se abre junto a su campo. Probar las vistas List, Covers y By category; tocar una categoría para ver solo sus registros, y volver a las categorías con el botón atrás del teléfono. Cerrar y abrir la app: conserva List o Covers.
13. En Settings > Group anime seasons, revisar los grupos, dejar uno fuera y guardar. Collection muestra una entrada por grupo, y al tocarla se ven sus temporadas.
14. Agregar una temporada nueva de un anime agrupado: el aviso dice a qué grupo entró. En su ficha, usar "Separate from group" y después "Group with its seasons".
15. En la lista de Collection, un registro en progreso muestra una barra fina con su cuenta, y uno completado muestra un visto.
16. En Settings > Import from Steam, revisar la biblioteca e importar. Los juegos muestran sus logros junto a un trofeo; comparar algunos totales con Steam. Abrir un juego y tocar Achievements para ver la lista completa.
17. En Collection, tocar el botón de agrupar junto al número de registros (o mantener presionado uno), elegir un juego de una saga y tocar Next. Revisar los títulos parecidos, cambiar el nombre y guardar. Después usar Edit group para sacar uno, y deshacer el grupo.
18. En la vista Covers, lo completado o abandonado muestra su calificación en la esquina inferior derecha.
19. Abrir un juego de Steam, como Monster Hunter: World: Steam está marcado. Marcar PlayStation, volver y abrirlo de nuevo: los dos siguen marcados. Revisar los logos en los temas claro y oscuro. Después usar Settings > Import from Steam: un juego agregado a mano o desde IGDB gana la marca de Steam y no se agrega dos veces.
20. Abrir un registro y tocar el botón de la cámara, arriba a la derecha: un panel en el centro de la pantalla ofrece Take photo y Gallery. Probar las dos, y cerrar el panel tocando fuera y con el botón atrás del teléfono. Probarlo también en uno sin portada. Tocar Started y Finished: se abre el calendario, no permite fechas futuras, y su botón Clear borra la fecha. Volver y abrir el registro de nuevo: todo quedó guardado.
21. Cerrar y abrir la app: abre en Home, con todo lo que está en progreso. Tocar +1 varias veces seguidas en un anime o una serie y abrir su ficha: se contaron todos los toques. En un libro, tocar el lápiz y escribir una página; el teclado no tapa el panel. Al tocar la cuenta de cualquier registro también se puede escribir.
22. Tocar el visto de una película, o de una serie que llegó a su último episodio: sale de Home. Probar Undo, que la devuelve, y después Rate it.
23. En Home, tocar Update junto a Steam después de jugar algo: las horas coinciden con Steam, y el estado, la calificación y las notas no cambiaron. Un juego de las últimas dos semanas que no está en progreso aparece en Played recently; tocar Start.
24. Instalar el APK, con la computadora apagada o el servidor de desarrollo detenido. Importar la colección exportada desde Expo Go y comparar los totales de Settings. Escanear un libro, buscar en cada catálogo, tomar una foto de portada y elegir una fecha. Después instalar una segunda compilación encima: los datos siguen ahí.
25. En Settings > Import from Steam, revisar la biblioteca: los juegos jugados con la familia de Steam aparecen con el texto "Steam Family". Un juego compartido que se había agregado a mano, como Sekiro, no está en la lista por agregar. Importar, abrirlo y comprobar sus horas y logros; su estado, calificación y notas no cambiaron.
26. Abrir un juego, un anime, un libro, un registro sin portada y uno con foto, en los temas claro y oscuro: la portada se desvanece en el fondo, y el título y los botones se leen bien. Cambiar el estado desde su botón redondeado y calificar algo completado. Bajar por la pantalla: la barra se vuelve sólida y muestra el título. Volver con la flecha y con el botón atrás del teléfono.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo |
| `npm test` | Pruebas unitarias |
| `npm run apk:setup` | Instala las herramientas de Android, solo una vez |
| `npm run apk` | Crea el APK en `dist/` |
| `npm run check` | Tipos, lint, pruebas y verificación de que no hay emojis |
