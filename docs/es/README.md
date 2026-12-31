# Lector

Espejo en español de [README.md](../../README.md). Si hay diferencias, vale la versión en inglés.

App móvil para llevar el registro de hobbies. Registra libros, videojuegos, anime, manga, series y películas con estado, progreso y calificación. Todo se agrega desde una sola búsqueda, a mano o, en el caso de los libros, escaneando el código de barras.

- Reglas del proyecto: [CLAUDE.es.md](CLAUDE.es.md)
- Hoja de ruta: [ROADMAP.md](ROADMAP.md)
- Funciones por categoría: [todas las categorías](features/general.md), [juegos](features/games.md), [manga](features/manga.md)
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

1. En la pestaña Add, tocar el botón del código de barras y escanear 5 libros reales, incluidas ediciones en español: cada uno se guarda con su portada.
2. Volver a escanear uno: aparece "Already in your collection" y no se crea un duplicado.
3. Escanear algo que no es un libro (por ejemplo, un producto del supermercado): aparece "Not a book".
4. En la búsqueda de Add, escribir un ISBN que no esté en las APIs: "Add manually" abre el formulario con el ISBN ya escrito.
5. Con el modo avión activado: la colección y las portadas se siguen viendo, y al escanear aparece "No connection" con "Retry".
6. Cambiar el tema del teléfono entre claro y oscuro: la app cambia sin colores rotos.
7. Exportar desde Settings, usar "Delete all data", importar el archivo y comprobar que la colección queda igual.
8. En la pestaña Add, elegir una categoría, buscar un título, agregarlo y encontrarlo con los filtros de Collection. Después de visitar otra pestaña, Add empieza de nuevo con la búsqueda vacía y todas las categorías.
9. En su ficha, cambiar estado, progreso, fechas y notas. Marcarlo como completado, al día o abandonado: junto al estado aparece el cuadro punteado para calificarlo. Elegir una calificación, volver y abrirla de nuevo: todo quedó guardado. Probar también a volver con el teclado abierto.
10. Buscar otra vez el mismo título: el resultado tiene un visto, y al tocarlo se abre su ficha. Buscar un juego importado de Steam y tocar su resultado: la vista previa dice "You may already have this" y el botón dice "Add anyway".
11. En Settings > Match anime with AniList, buscar las coincidencias, elegir una a mano, volver con el botón atrás del teléfono (la revisión sigue abierta) y guardar.
12. En Collection, abrir las tres listas desplegables: cada menú se abre junto a su campo. Probar las vistas List, Covers y By category; tocar una categoría para ver solo sus registros, y volver a las categorías con el botón atrás del teléfono. Cerrar y abrir la app: conserva List o Covers.
13. En Settings > Group anime seasons, revisar los grupos, dejar uno fuera y guardar. Collection muestra una entrada por grupo, y al tocarla se ven sus temporadas.
14. Agregar una temporada nueva de un anime agrupado: el aviso dice a qué grupo entró. En su ficha, usar "Separate from group" y después "Group with its seasons".
15. En la lista de Collection, un registro en progreso muestra una barra fina con su cuenta, y uno completado muestra un visto.
16. En Settings > Import from Steam, revisar la biblioteca e importar. Los juegos muestran sus logros junto a un trofeo; comparar algunos totales con Steam. Abrir un juego y tocar Achievements para ver la lista completa.
17. En Collection, tocar el botón de verificación junto al número de registros (o mantener presionado uno), elegir un juego de una saga y tocar Group. Revisar los títulos parecidos, cambiar el nombre y guardar. Después usar Edit group para sacar uno, y deshacer el grupo.
18. En la vista Covers, lo completado o abandonado muestra su calificación en la esquina inferior derecha. Sin calificación, muestra el icono de su estado.
19. Abrir un juego de Steam, como Monster Hunter: World: Steam está marcado. Marcar PlayStation, volver y abrirlo de nuevo: los dos siguen marcados. Revisar los logos en los temas claro y oscuro. Después usar Settings > Import from Steam: un juego agregado a mano o desde IGDB gana la marca de Steam y no se agrega dos veces.
20. Abrir un registro y tocar el botón de la cámara, arriba a la derecha: un panel en el centro de la pantalla ofrece Take photo y Gallery. Probar las dos, y cerrar el panel tocando fuera y con el botón atrás del teléfono. Probarlo también en uno sin portada. Tocar Started: se abre el calendario, no permite fechas futuras, y su botón Clear borra la fecha. Volver y abrir el registro de nuevo: todo quedó guardado.
21. Cerrar y abrir la app: abre en Home, con lo último que cambió como tarjeta grande y lo demás en progreso en Continue. Tocar +1 varias veces seguidas en un anime o una serie y abrir su ficha: se contaron todos los toques. En un libro, tocar el lápiz (o Update page en la tarjeta grande) y escribir una página; el teclado no tapa el panel. Al tocar la cuenta de cualquier registro también se puede escribir.
22. Tocar el visto de una película: sale de Home. Probar Undo, que la devuelve, y después Rate it. Hacer lo mismo con una serie que llegó a su último episodio: primero pregunta si está Completed o Up to date.
23. En Home, tocar el botón redondo de la esquina inferior derecha después de jugar algo: su icono gira, y las horas coinciden con Steam, y el estado, la calificación y las notas no cambiaron. Un juego de las últimas dos semanas que no está en progreso aparece en Played recently; tocar Start.
24. Instalar el APK, con la computadora apagada o el servidor de desarrollo detenido. Importar la colección exportada desde Expo Go y comparar los números de Stats. Escanear un libro, buscar en cada catálogo, tomar una foto de portada y elegir una fecha. Después instalar una segunda compilación encima: los datos siguen ahí.
25. En Settings > Import from Steam, revisar la biblioteca: los juegos jugados con la familia de Steam aparecen con el texto "Steam Family". Un juego compartido que se había agregado a mano, como Sekiro, no está en la lista por agregar. Importar, abrirlo y comprobar sus horas y logros; su estado, calificación y notas no cambiaron.
26. Abrir un juego, un anime, un libro, un registro sin portada y uno con foto, en los temas claro y oscuro: la portada se desvanece en el fondo, y el título y los botones se leen bien. Cambiar el estado desde su botón redondeado y calificar algo completado. Bajar por la pantalla: la barra se vuelve sólida y muestra el título. Volver con la flecha y con el botón atrás del teléfono.
27. En Home, deslizar cada fila hacia los lados. Tocar Start en algo de Up next: pasa a ser la tarjeta grande. Completar la tarjeta grande: la siguiente toma su lugar, y Undo la devuelve. Sin clave de Steam, el botón redondo no aparece.
28. Tocar el botón del gráfico en la barra de título de Home: Stats muestra los totales de cada categoría, lo completado cada año y las calificaciones. Settings ya no muestra los totales.
29. Agregar algo sin elegir un estado: su estado es Backlog, y la opción Backlog del filtro Status en Collection lo encuentra. Un grupo cuyos registros tienen estados distintos no dice Backlog.
30. En Add, buscar un título que exista en varias categorías, como "Dune" o "The Witcher": primero aparece lo que ya se tiene, y después una sección por categoría. Tocar "Show all" en una. Cambiar la categoría: busca de nuevo solo ahí.
31. Tocar un resultado: la vista previa muestra su portada, año, creadores y descripción, y todavía no se guarda nada. Abrir la lista Status dentro del panel: el menú se abre junto a su campo. Cerrar el panel y comprobar que no está en Collection. Abrirlo de nuevo, elegir un estado (y las plataformas de un juego), tocar Add y probar Undo.
32. Pasar algo del Backlog a In progress: su fecha Started es la de hoy. Agregar algo nuevo como In progress: pasa lo mismo.
33. Con el modo avión activado, buscar un título: lo que está en la colección sigue apareciendo, y cada catálogo dice que no hay conexión.
34. En Collection, agrupar una saga con números, como Dark Souls: sus registros están en orden ascendente, y los grupos que ya existían también. Abrir el grupo, tocar Change order, tocar el número de un registro y elegir otro lugar: se mueve enseguida. Volver y abrir el grupo de nuevo: el orden quedó guardado. Después usar Change order > Sort automatically.
35. En un grupo, tocar Change cover y probar las tres opciones. From an item muestra las portadas del grupo. Collection muestra la portada nueva en las vistas List y Covers. Con una portada elegida, "Use the automatic cover" vuelve a la primera. Si se usa la foto de un registro y después se cambia la portada de ese registro, el grupo conserva la suya.
36. En Settings > Group volumes, revisar los grupos y guardar. En Collection, Dimension W es una sola entrada en Manga con su número de tomos, y Books ya no los muestra. Abrirla: el manga va primero y sus tomos siguen en orden.
37. Abrir la ficha de un manga y tocar "Volumes I have". Agregar un rango, como del 1 al 16: los tomos aparecen con un visto, y después sus portadas. Quitar el visto de uno: se borra, y su grupo dice que falta. Corregir el total si la edición tiene otro.
38. Escanear un tomo marcado a mano: el aviso dice que se agregaron sus datos, y no se repite. Probar Undo, y escanearlo otra vez. Después escanear un tomo que no estaba marcado: entra solo en su manga.
39. Abrir un anime y una serie y tocar Episodes: cada episodio tiene su número, título y visto, y una serie se divide por temporada. Tocar un episodio: se marcan él y los anteriores, y la ficha muestra el mismo progreso. Tocarlo de nuevo: ya no está marcado. Con el modo avión activado, una lista que ya se abrió conserva sus títulos.
40. En Stats, tocar Assign years, ir a 2014, tocar varias portadas y tocar "Set 2014". Probar Undo, y guardarlas otra vez. Lo que se estrenó después de 2014 no está en la lista. Cambiar la categoría, y mantener presionada una portada para abrir su ficha. De vuelta en Stats, hay menos registros sin fecha de fin.
41. En la ficha de algo completado, tocar Finished y elegir solo el año; después probar la fecha exacta y Clear. En Add, elegir el estado Completed en la vista previa de una película vieja: se puede elegir su año antes de agregarla.
42. En Settings > Export collection, tocar "Save to phone", elegir Documents (o crear una carpeta ahí) y comprobar que Settings dice dónde está el archivo. Buscarlo con la app de archivos del teléfono, y abrirlo con Import collection. Exportar otra vez y cerrar el selector de carpetas: no pasa nada. Después probar Share.
43. En Collection, mirar las vistas List y Covers en los temas claro y oscuro: cada registro muestra su calificación o el icono de su estado, y el Backlog no muestra nada. Pausar una serie: su portada se vuelve gris y su marca es un reloj de arena, también en su ficha. Deslizar rápido por las portadas: las grises no lo hacen más lento.
44. Tocar el botón junto a la búsqueda y elegir Games, Paused y Dropped: el botón de abajo dice cuántos hay. Tocarlo: la lista muestra solo esos, el botón muestra un 2 y la lista desplegable de estado dice "2 statuses". Probar cada filtro y cada orden, y Clear. Volver sin tocar Show: no cambia nada. Cerrar y abrir la app: los filtros ya no están y el orden se conserva.
45. Tocar el botón de verificación de la barra de título, tocar All y después Delete: la pregunta dice cuántos registros son y nombra algunos. Eliminarlos y tocar Undo: todo vuelve. Elegir algo, cambiar el filtro para que quede oculto y tocar Delete: la pregunta avisa; cancelar. Elegir un juego y una película: Group no está disponible.
46. Escanear un libro: su ficha dice Printed en "Physical copy". Tocar Paperback: reemplaza a Printed. En Add, buscar una película: la vista previa pregunta por su copia física sin nada elegido. Agregarla como Blu-ray: la lista dice "Movie · Blu-ray". En la vista previa de un juego, el botón Add siempre se ve.
47. En Collection, elegir varias películas y tocar Physical: elegir DVD y Save, y después probar Undo. Elegir un manga con sus tomos: los formatos son los de sus tomos. Después, en "Volumes I have", comprobar que "New volumes are" propone el formato del último tomo, y agregar uno.
48. En la página de filtros, elegir un formato en "Physical copy", y después Not physical. Actualizar desde una versión anterior: los libros con ISBN son Printed, y nada más está marcado. Exportar la colección e importarla: los formatos siguen ahí.
49. Abrir un juego: las plataformas son cuatro logos, dos por línea, con los sistemas de las marcadas debajo. Marcar Xbox, volver y abrirlo de nuevo. Un juego que decía Xbox en su texto ahora tiene la marca. Abrir un libro, una película, un anime y un manga: "Physical copy" siempre está justo debajo de las fechas, y el manga tiene ahí el botón de sus tomos.
50. En Collection, filtrar por Anime y abrir el registro anterior a un grupo. Deslizar hacia los lados: pasa por cada temporada y después a la entrada siguiente, y nunca sale del filtro. Deslizar con el teclado abierto en las notas, volver y comprobar que se guardaron. Subir y bajar dentro de una página: no cambia de registro. En Home, abrir una tarjeta y deslizar: sigue esa fila.
51. Abrir House of the Dragon y elegir el estado Up to date: su progreso es el último episodio que ha salido, y Finished queda vacío. En Seasons, calificar las tres: la calificación de la serie es su promedio. Elegir otra calificación para la serie, y después "Average" para volver. En Collection, el filtro Status tiene Up to date.
52. Abrir una serie en progreso y tocar el círculo de una temporada: el progreso pasa a su último episodio, y el estado no cambia. Tocar el nombre de una temporada: Episodes se abre ahí. Con el modo avión activado, la lista sigue ahí.
53. Abrir un anime con varias temporadas: la lista las muestra todas, con la abierta en el color de acento. Tocar el círculo de otra: solo esa se completa, y después se puede calificar. Tocar su nombre: se abre su ficha, y deslizar pasa por las temporadas.
54. En Collection, escribir en la búsqueda y tocar la X dentro del campo: el texto se borra y vuelve todo. Hacer lo mismo en Add. Elegir dos filtros: el botón junto a la búsqueda tiene una segunda mitad con una X, que quita los filtros y conserva el orden. En Filters, ordenar por "Release year, oldest first" y después por el más nuevo: lo que no tiene año siempre va al final.
55. En Filters, elegir Any format en "Physical copy": Dimension W ahora son sus 16 tomos, uno por uno y en orden, y el título los cuenta. Elegir también Manga y Completed: siguen ahí, porque el manga está completado. Buscar uno, abrirlo y deslizar. Quitar los filtros: el manga vuelve a ser una sola entrada.
56. Abrir un juego que no se va a jugar, como un gacha, y elegir el estado Skipped: su portada se vuelve gris y su marca es un icono de saltar. Home no lo ofrece después de jugarlo, y Stats lo saca del total y dice cuántos hay. El filtro Status de Collection tiene Skipped.
57. En Stats, debajo de los últimos ocho años está "Before" con los anteriores, en filas de ocho años. Una columna de 2 es la mitad de una de 4 en cualquier fila.
58. En Add, buscar Dorohedoro y tocar "Add with my volumes": el manga se guarda y se abren sus tomos, con del 1 al 23 ya escrito. Elegir Paperback y tocar "Take photos". Encuadrar la primera portada y tomar la foto: pasa sola al tomo siguiente. Probar Skip y Repeat, y una foto con el teléfono de lado, que no se guarda. Volver a la mitad y tocar "Take photos" otra vez: sigue con los tomos sin foto.
59. Actualizar desde la versión 1.6.0 y abrir Collection: los juegos con marca de PlayStation o Nintendo tienen una insignia con el fabricante, y los que estaban en disco o en cartucho tienen una insignia sólida con una caja. En Filters, elegir "Console without its model", tocar Show, elegir varios juegos de la misma consola y tocar Platforms: elegir PlayStation y PS4, y Save. Las insignias dicen PS4. Probar Undo.
60. Abrir Resident Evil 4, marcar Steam, PlayStation y PS5, y en "Physical copy" elegir solo PS5. En List y Covers, Steam es un contorno y PS5 es sólida con una caja, en los temas claro y oscuro. Mirar también Home. Tocar otra vez el logo de PlayStation: PS5 y su copia ya no están.
61. Marcar Game Pass en un juego: no se ofrece en "Physical copy". En Add, buscar un juego y elegir su sistema en la vista previa: el botón Add siempre se ve, y las opciones se deslizan.
62. En Filters, elegir PS5 y Disc: un juego que es digital en PS5 no está. PlayStation encuentra los juegos de todos sus sistemas. Exportar la colección e importarla: los sistemas y las copias siguen ahí.
63. Abrir House of the Dragon y tocar el calendario de la temporada 3: elegir 2026. La fila dice "finished 2026". En Filters, elegir 2026 en "Finished in": la temporada 3 es una entrada propia, con S3 en la portada y su propia calificación, y el título la cuenta. Las temporadas de un anime también están una por una. Quitar los filtros: todo se agrupa otra vez.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo |
| `npm test` | Pruebas unitarias |
| `npm run apk:setup` | Instala las herramientas de Android, solo una vez |
| `npm run apk` | Crea el APK en `dist/` |
| `npm run check` | Tipos, lint, pruebas y verificación de que no hay emojis |
