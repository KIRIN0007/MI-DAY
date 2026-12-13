# Un mes contigo, Dayana

Una dedicatoria animada por el primer mes, para celebrar el día 13.

## Ver y editar

El sitio es estático. Desde la raíz, ejecuta `python -m http.server 4173 --directory public` y abre [la vista local](http://localhost:4173). También puedes abrir `public/index.html` directamente.

- Las frases, los títulos y las cartitas se editan en `public/index.html`.
- Los colores, la composición y las animaciones están en `public/styles.css`.
- La reproducción, las flores y los corazones interactivos están en `public/story.js`.
- Las ilustraciones WebP y los tres videos MP4 están en `public/media`. Los videos se cargan al abrirlos.
- Para regenerar los videos, instala Pillow, NumPy y FFmpeg y ejecuta `python tools/render-story.py`. El guion de animación usa los WebP del proyecto.

## Calendario, recuerdos y juegos

- El calendario empieza en el mes actual de Lima y marca el día 13 en todos los meses.
- El álbum guarda las fotos en IndexedDB, en el navegador donde se añaden. Se pueden descargar desde el álbum.
- Los juegos y sus preguntas están en `public/juegos.js`.

## Render

El sitio estático publica `./public`. `render.yaml` contiene la configuración para desplegarlo desde GitHub. El build comprueba que estén disponibles la portada y el video principal.
