# Lector

App móvil para catalogar una colección de libros (y más adelante videojuegos) escaneando el código de barras.

- Reglas del proyecto: [CLAUDE.md](CLAUDE.md)
- Hoja de ruta: [ROADMAP.md](ROADMAP.md)

## Puesta en marcha

1. Instalar dependencias: `npm install`
2. Opcional: copiar `.env.example` como `.env` y poner la clave de Google Books.
3. Iniciar el servidor de desarrollo: `npx expo start`
4. En el teléfono Android, abrir Expo Go y escanear el código QR que aparece en la terminal.

## Probar en el teléfono

1. Escanear 5 libros reales, incluidas ediciones en español: cada uno se guarda con su portada.
2. Volver a escanear uno: aparece "Ya está en tu colección" y no se crea un duplicado.
3. Escanear algo que no es un libro (por ejemplo, un producto del supermercado): aparece "No es un libro".
4. Escribir un ISBN que no esté en las APIs: "Agregar a mano" abre el formulario con el ISBN ya escrito.
5. Con el modo avión activado: la biblioteca y las portadas se siguen viendo, y al escanear aparece "Sin conexión" con "Reintentar".
6. Cambiar el tema del teléfono entre claro y oscuro: la app cambia sin colores rotos.
7. Exportar desde Ajustes, borrar los datos de la app, importar el archivo y comprobar que la colección queda igual.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo |
| `npm test` | Pruebas unitarias |
| `npm run check` | Tipos, lint, pruebas y verificación de que no hay emojis |
