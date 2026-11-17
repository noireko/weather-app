# CLIMA. — Aplicación del tiempo

Rediseño y ampliación de la app original, desarrollado únicamente con **HTML, CSS y JavaScript puro**. Mantiene la misma API del proyecto original: **Visual Crossing Weather API**.

## Cómo ejecutarla

1. Descomprimí el ZIP.
2. Abrí `index.html` en tu navegador para consultar el clima por ciudad (requiere internet).
3. Para que funcione el botón **Mi ubicación**, serví el proyecto desde `localhost` o HTTPS, por ejemplo con la extensión Live Server de VS Code. Los navegadores limitan la geolocalización en páginas abiertas con `file://`.
4. Ingresá el nombre de una ciudad y presioná **Enter** o el botón **Buscar clima**.

## Funcionalidades

- Consulta real a Visual Crossing (`fetch`, método GET, respuesta JSON).
- Clima actual: temperatura, sensación térmica, viento, condición, mínima y máxima.
- Pronóstico de las próximas 12 horas, con iconos y probabilidad de precipitación.
- Pronóstico de 7 días con detalle desplegable por día.
- Amanecer, atardecer, posibilidad de lluvia, humedad, UV, visibilidad, presión, nubosidad y ráfagas.
- Cambio de grados Celsius / Fahrenheit, con conversión del viento entre km/h y mph.
- Tema claro/oscuro y persistencia de preferencias con `localStorage`.
- Búsquedas recientes, última ciudad consultada y botón de actualización.
- Ubicación actual mediante `navigator.geolocation` (con permiso del usuario).
- Diseño responsive, etiquetas accesibles, mensajes de error, tiempo límite y cancelación de consultas anteriores.

## Dónde está la API

En `js/js.js`:

- `API_KEY`: la **misma clave** que ya venía en la versión original.
- `API_URL`: la URL base oficial de Visual Crossing.
- `getWeather()`: arma el request con `URLSearchParams`, usa `fetch`, valida la respuesta HTTP y transforma los datos de la API para mostrarlos en la página.

**Parámetros de la consulta:** `unitGroup=metric`, `include=current,days,hours,alerts`, `contentType=json` y `lang=es`.

**Importante:** La clave se dejó en el JavaScript para conservar el funcionamiento inmediato del proyecto original. Al ejecutarse en el frontend, **no es secreta** y cualquier persona puede verla. Si se publica, es conveniente restringir o reemplazar la clave y usar un intermediario seguro. No se incorporó ningún framework.

## Estructura

- `index.html`: componentes semánticos de la interfaz.
- `css/style.css`: estilos, modo oscuro, grillas responsive, transiciones.
- `js/js.js`: consultas a Visual Crossing, renderizado, interacciones y estado.

Los iconos del clima son SVG escritos en el código: no se requieren bibliotecas de iconos.
La fuente de Google Fonts es opcional y cuenta con fuentes de sistema como respaldo.
