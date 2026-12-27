# Rutas 4x4

App web (instalable en el móvil y usable sin conexión) para planificar y seguir rutas 4x4 por pistas de España y Portugal.

- Tramos por dificultad: verde, naranja, rojo y negro, con vadeos, barro, piedra y pendientes.
- Caminos en morado (prohibido con prueba concreta: señal, barrera, cortafuegos, parque nacional o vía pecuaria oficial) y en amarillo (a revisar: depende de la pista y de la regla de cada comunidad). Las pistas que marques como abiertas quedan guardadas.
- GPS en ruta y grabación de recorridos que se guarda sola (si el móvil cierra la app, se recupera al abrirla), con pausa, botón «Volver» para regresar por tu propio track y exportación a GPX con hora y altitud.
- Seguir cualquier ruta o salida grabada, también al revés.
- Avisos por voz y vibración al acercarte a cruces con caminos prohibidos, barreras y espacios protegidos, aunque no sigas ninguna ruta.
- Mapas sin conexión en dos pasos: encuadra la zona y pulsa Descargar (mapa IGN u ortofoto, más pistas y normativa), o descarga la franja de una ruta. Si te quedas sin cobertura, la app cambia sola al mapa descargado.
- Importar y exportar GPX y KML.
- Revisiones y modificaciones del vehículo, avisos de fuego y caza, y compartir rutas y posiciones en grupo.

Los datos de OpenStreetMap pueden estar incompletos: manda siempre la señalización del terreno.

## Navegación, normativa y seguridad

- **Fuera de ruta:** elige «Volver a la ruta» (línea azul hasta el trazado) o «Recalcular» (nuevo recorrido hacia delante por caminos permitidos).
- **A carretera** (en «Más»): lleva a la carretera más cercana por caminos permitidos. Púlsalo otra vez para retomar la ruta.
- **Buscar desvío legal:** en rutas con tramos prohibidos, propone una copia que los evita. La original no cambia.
- **A revisar:** separa los tramos con un motivo concreto de los que solo tienen la regla general de la comunidad (puntos amarillos pequeños en el mapa).
- **Vados y cuestas** de más del 15 % se avisan antes de llegar, si están en los datos del mapa.
- **Golpe o vuelco** (se activa en Ajustes): cuenta atrás de 60 s y aviso al grupo en directo. Una app web no puede llamar ni enviar SMS sola, y solo funciona con la app abierta.
- **Depósito:** con capacidad, consumo y nivel en Vehículo, cada ruta dice si te llega (25 % de margen más un 8 % del depósito).

## Buscador y nombres en el mapa

- La carpeta `lugares/` trae unos 363.000 lugares de España, Portugal y Andorra: pueblos, aldeas, barrios, comarcas, sierras, valles, espacios protegidos, embalses, picos, puertos, playas, campings, ermitas, castillos, cortijos, fuentes, miradores, cuevas y gasolineras (unos 4,7 MB comprimidos). La app los guarda en el móvil y la búsqueda funciona sin cobertura.
- Entiende erratas, nombres en las otras lenguas («Elche», «Elx»), provincia o tipo («embalses Jaén»), coordenadas y enlaces de Google Maps. Para calles y parajes pregunta en internet a [CartoCiudad](https://www.idee.es) (Instituto Geográfico Nacional, CC BY 4.0) y, si no da nada o estás en Portugal, a [Photon](https://github.com/komoot/photon) (OpenStreetMap, solo uso ocasional).
- Al elegir un sitio se abre su ficha: cargar sus pistas y verlas en lista, tus rutas que pasan por allí, y los pueblos y sierras de alrededor.
- Los nombres se dibujan sobre cualquier mapa y se quitan en Capas. Al conducir no salen.
- **Actualizar:** `tools/lugares.py` baja los datos de [Overture Maps](https://overturemaps.org) (© OpenStreetMap y otros) y crea los archivos. Después sube `LUGV` en `app.js`.

## Vías pecuarias

La carpeta `vp/` trae unos 120.000 km de vías pecuarias oficiales, en hojas de 1° × 1° (unos 4 MB comprimidas). La app las guarda enteras en el móvil la primera vez que se abre con conexión, las dibuja en marrón discontinuo y las compara con cada pista: si va por una vía clasificada, morado; si solo va en parte o la vía está sin clasificar, amarillo; si la cruza, nada.

- **Fuentes:** Red General de Vías Pecuarias 2024, © Ministerio para la Transición Ecológica y el Reto Demográfico. ©Junta de Castilla y León (datos gratuitos en www.jcyl.es, sin validez jurídica). Junta de Comunidades de Castilla-La Mancha (a título informativo).
- **Sin datos:** Galicia, Asturias, Cantabria, País Vasco, Illes Balears, Canarias y casi toda Zamora. Portugal no está incluido.
- **Actualizar:** `tools/vias_pecuarias.py` explica qué archivos hacen falta. Sube el tercer argumento (versión de los datos) para que los móviles los vuelvan a descargar.

## Pruebas

`npm i --no-save playwright && node tests/regresion.js` abre la app con tamaño de iPhone y GPS simulado y comprueba SOS, grabación, navegación, normativa, modo sin conexión y actualización.

Al publicar una versión nueva hay que subir el mismo número en `sw.js` (`VER`), `app.js` (`VERSION`) e `index.html` (`?v=`): así la app instalada se actualiza sola, sin cortar una navegación ni una grabación.

## Acceso con código

`tools/cerrar.js` prepara una versión privada: cifra `app.js` (AES-256) y pone delante una pantalla que pide un código personal. Se comprueba en el propio móvil, así que funciona sin cobertura. Los códigos se guardan fuera del repositorio y solo tiene efecto si el código fuente tampoco es público. Un código anulado deja de valer cuando ese móvil recibe la siguiente versión; no se puede impedir que alguien preste el suyo. Prueba: `node tests/acceso.js`.
