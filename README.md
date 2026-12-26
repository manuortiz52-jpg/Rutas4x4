# Rutas 4x4

App web (instalable en el móvil y usable sin conexión) para planificar y seguir rutas 4x4 por pistas de España y Portugal.

- Tramos por dificultad: verde, naranja, rojo y negro, con vadeos, barro, piedra y pendientes.
- Caminos en morado (prohibido con prueba concreta: señal, barrera, cortafuegos o parque nacional) y en amarillo (a revisar: depende de la pista y de la regla de cada comunidad). Las pistas que marques como abiertas quedan guardadas.
- GPS en ruta y grabación de recorridos que se guarda sola (si el móvil cierra la app, se recupera al abrirla), con pausa, botón «Volver» para regresar por tu propio track y exportación a GPX con hora y altitud.
- Seguir cualquier ruta o salida grabada, también al revés.
- Avisos por voz y vibración al acercarte a cruces con caminos prohibidos, barreras y espacios protegidos, aunque no sigas ninguna ruta.
- Mapas sin conexión en dos pasos: encuadra la zona y pulsa Descargar (mapa IGN u ortofoto, más pistas y normativa), o descarga la franja de una ruta. Si te quedas sin cobertura, la app cambia sola al mapa descargado.
- Importar y exportar GPX y KML.
- Revisiones y modificaciones del vehículo, avisos de fuego y caza, y compartir rutas y posiciones en grupo.

Los datos de OpenStreetMap pueden estar incompletos: manda siempre la señalización del terreno.

## Pruebas

`npm i --no-save playwright && node tests/regresion.js` abre la app con tamaño de iPhone y GPS simulado y comprueba SOS, grabación, navegación, normativa, modo sin conexión y actualización.

Al publicar una versión nueva hay que subir el mismo número en `sw.js` (`VER`), `app.js` (`VERSION`) e `index.html` (`?v=`): así la app instalada se actualiza sola, sin cortar una navegación ni una grabación.
