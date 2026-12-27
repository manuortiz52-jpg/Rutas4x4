# Cómo cambiar esta app

Este repositorio es público y solo contiene la versión publicada y cifrada (`app.enc.json`). **No subas aquí `app.js`, `tests/`, `tools/` ni los códigos de acceso.**

1. El código fuente está en la carpeta de archivos del proyecto: `git clone -b fuente /mnt/project-files/codigo/rutas4x4.bundle fuente`.
2. Haz el cambio allí, sube el número de versión en `sw.js`, `app.js` e `index.html`, y pasa `node tests/regresion.js` y `node tests/acceso.js`.
3. Confirma el cambio en la rama `fuente` y guarda el archivo: `git bundle create /tmp/r.bundle fuente && cp /tmp/r.bundle /mnt/project-files/codigo/rutas4x4.bundle`.
4. Genera la versión cifrada: `node tools/cerrar.js /mnt/project-files/acceso/codigos.json /tmp/salida`, y sustituye con ella el contenido de este repositorio.
5. Los códigos se dan de alta o se anulan en `/mnt/project-files/acceso/codigos.json`. Después hay que publicar una versión nueva. No cambies `salt` ni borres el archivo.
