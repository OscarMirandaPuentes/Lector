# Todas las categorías: funciones

Espejo en español de [docs/features/general.md](../../features/general.md). Si hay diferencias, vale la versión en inglés.

Funciones nuevas que son iguales en todas las categorías: para qué sirve cada una, sus reglas y lo que falta. Las de una sola categoría tienen su propio archivo, como [juegos](games.md). [ROADMAP.md](../ROADMAP.md) indica en qué iteración se hizo cada una.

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
- [ ] Decidir con el usuario qué campos ocultar o mover para simplificar el resto de la pantalla.
