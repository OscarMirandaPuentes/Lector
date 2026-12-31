# Manga: funciones

Espejo en español de [docs/features/manga.md](../../features/manga.md). Si hay diferencias, vale la versión en inglés.

Funciones nuevas para el manga: para qué sirve cada una, sus reglas y lo que falta. Las que comparten todas las categorías están en [general](general.md). [ROADMAP.md](../ROADMAP.md) indica en qué iteración se hizo cada una.

Cada función tiene: objetivo, estado, reglas, datos y pendiente. Una función solo se construye después de que el usuario la aprueba.

## 1. Tomos

**Objetivo.** Saber qué tomos de un manga tiene el usuario en su estante. Por ejemplo, los 16 tomos de Dimension W, sin contarlos como 16 libros.

**Estado.** Implementada (iteración 2U), aún sin probar en el teléfono.

**Reglas**
- Un manga es un registro, con su estado, capítulos y calificación. Cada tomo es un libro en el grupo del manga, con su propia portada, ISBN, estado y notas.
- Collection muestra una sola entrada en Manga, con los datos del manga y el número de tomos: "12 of 16 volumes". Con un formato físico en los filtros, muestra en su lugar los tomos uno por uno ([copias físicas](general.md#13-copias-físicas)). Books solo muestra libros de verdad. Si se borra el manga, sus tomos vuelven a Books.
- Stats cuenta un manga y dice cuántos tomos hay. Home sigue mostrando un tomo que está en progreso.
- Un tomo entra solo en su manga al escanearlo o agregarlo, y un manga encuentra los tomos que ya estaban. Los nombres tienen que ser iguales, sin el número: "Dimension W, Vol. 2" y "DIMENSION W 01" son Dimension W, y "Attack on Titan: Before the Fall 6" no es Attack on Titan. Se usan el título original y el título en inglés.
- Dos o más libros numerados con el mismo nombre también forman un grupo sin el manga, y el manga entra si se agrega después.
- Un nombre traducido, como "Ataque a los titanes", no coincide. El usuario agrupa a mano el primer tomo, y los siguientes entran solos.
- Settings > Group volumes hace lo mismo con lo que ya estaba guardado, con una revisión.
- Lo que el usuario saca de un grupo no se vuelve a agrupar solo.
- "Volumes I have", en la ficha de un manga, debajo de las fechas como su copia física, y en su grupo, tiene una fila por número con un visto. El visto significa que el usuario tiene el tomo. Si ya lo leyó lo dice el estado en la ficha del tomo.
- Un rango, como del 1 al 16, se agrega de una vez. Un tomo sin ISBN toma el autor del manga y la editorial del último tomo.
- "New volumes are" dice el formato de los tomos que se agregan ahí, y propone el del último tomo. Ver [copias físicas](general.md#13-copias-físicas).
- Escanear un tomo que se marcó a mano llena sus datos vacíos en lugar de agregarlo otra vez, y Undo lo deja como estaba.
- Quitar el visto borra el tomo. Antes pregunta si el tomo tiene un estado, una nota, un ISBN o una foto.
- El total viene de AniList, que solo lo sabe cuando el manga terminó. El usuario puede corregirlo, porque una edición puede tener otro total. Sin un total, hay una fila más después del último tomo.
- Las portadas se buscan por nombre y número en Google Books y Open Library al agregar tomos. Las que no se encuentran pueden ser una foto.

**Datos**
- `volume` en el libro y `volumesTotal` en el manga (migración 7, versión 7 de la exportación). `volume` solo se llena dentro de un grupo, así que "Fahrenheit 451" nunca es el tomo 451.
- Las reglas están en `src/lib/volumes.ts`, los números de los títulos en `parseVolume` (`src/lib/series.ts`) y la pantalla en `src/app/volumes/[id].tsx`.

**Pendiente**
- [ ] Probar en el teléfono (puntos 36 a 38 de la lista del README).
- Un libro con dos tomos ("17-18") se numera a mano, y cuenta como uno.
- Algunas portadas no están en ninguno de los dos catálogos: en una prueba se encontraron las 16 de Dimension W, 32 de 34 de Attack on Titan y 24 de 37 de Vagabond.

## 2. Fotos en fila

**Objetivo.** Agregar un manga y todos sus tomos físicos de una vez, con fotos de la edición del usuario. Las ediciones de Panini México, por ejemplo, no están en ningún catálogo, así que no se pueden encontrar su ISBN ni sus portadas.

**Estado.** Implementada (iteración 2AH). Los pasos se probaron en el computador con una cámara simulada; la real aún no se ha probado en el teléfono.

**Reglas**
- La vista previa de un manga dice cuántos tomos tiene y ofrece "Add with my volumes", que lo guarda y abre "Volumes I have". El rango empieza como del 1 al total, y el usuario lo corrige si su edición tiene otro, como una de tomos dobles.
- "Take photos" agrega los tomos del rango que faltan y abre la cámara. El nombre, el número y el autor vienen del manga, y la editorial del último tomo.
- La app pregunta qué son los tomos nuevos (tapa blanda, tapa dura...) antes de agregarlos, porque un formato nunca se adivina.
- Cada foto se guarda enseguida y la cámara pasa al número siguiente. Skip deja un tomo sin foto, y Repeat vuelve a tomar la última.
- Solo se piden los tomos sin una foto del usuario, así que salir a la mitad no pierde nada: "Take photos" sigue donde quedó. Una portada encontrada en internet se reemplaza.
- Lo que está dentro del marco es lo que se guarda. Una foto tomada con el teléfono de lado no se guarda, porque la portada quedaría acostada.
- Las portadas de estos tomos no se buscan en internet. "Find missing covers" puede hacerlo después con los que se saltaron.

**Datos**
- No se guarda nada nuevo: las fotos son portadas como las demás, y no viajan dentro de la exportación.
- La pantalla es `src/app/volume-photos/[id].tsx`, los tomos por fotografiar están en `volumesToPhoto` (`src/lib/volumes.ts`) y el recorte en `frameCrop` (`src/lib/covers.ts`).

**Pendiente**
- [ ] Probar en el teléfono (punto 58 de la lista del README).
