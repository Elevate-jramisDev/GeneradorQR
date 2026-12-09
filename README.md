# Generador de QR

Aplicación web en español para crear códigos QR estáticos desde el navegador y gestionar enlaces QR dinámicos en Vercel.

## Funciones

- Genera QR de texto o URL, WiFi, email, teléfono, SMS, WhatsApp y contactos vCard.
- Ajusta colores, tamaño, margen, corrección de errores, forma de los módulos y fondo transparente. Advierte si el contraste o la forma pueden dificultar la lectura.
- Descarga el resultado como PNG o SVG, o copia la imagen cuando el navegador lo permite.
- Crea QR dinámicos con una URL permanente que puedes cambiar después. Puedes listar, editar y eliminar códigos, o activar un QR impreso introduciendo su código. También puedes leer un QR dinámico con la cámara o desde una imagen.
- Busca el Place ID de un comercio y obtiene un enlace para escribir una reseña en Google.

Los QR estáticos se crean enteramente en el navegador. Los dinámicos requieren las funciones de Vercel y Redis de Upstash. Un QR dinámico apunta a `/r/<id>`; si todavía no se ha configurado, el visitante verá la página `/activar/<id>`.

## Uso local

Para probar la interfaz y generar QR estáticos, abre `index.html` en un navegador o sirve la carpeta con un servidor web local.

Para usar también las funciones dinámicas y la configuración de Google Maps, ejecuta el proyecto con Vercel CLI:

```bash
npm install
npx vercel dev
```

Configura antes las variables de entorno necesarias para las funciones que quieras probar. Consulta las secciones de QR dinámicos y Place ID. Las funciones no estarán disponibles al abrir el archivo directamente ni con un servidor estático simple.

## QR dinámicos

En la pestaña **Texto / URL**, introduce una dirección `http://` o `https://` en el panel **QR dinámico** y pulsa **Crear QR dinámico**. El servicio crea una dirección permanente de la forma `https://<dominio>/r/<id>` y genera el QR correspondiente. Al actualizar la URL de destino, el código impreso conserva la misma dirección permanente.

Para configurar un QR que ya está impreso, introduce su código en **Código del QR** y guarda la URL de destino. La clave de administración permite listar, crear, editar y eliminar los QR dinámicos del proyecto; guárdala de forma segura.

### Configuración en Vercel

1. Conecta una base Redis de Upstash al proyecto de Vercel. La integración debe proporcionar `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`. También se admiten los nombres `UPSTASH_REDIS_REST_KV_REST_API_URL` y `UPSTASH_REDIS_REST_KV_REST_API_TOKEN`.
2. Define `QR_ADMIN_TOKEN` como una clave larga y aleatoria en cada entorno donde quieras administrar los QR (Production, Preview o Development).
3. Despliega o vuelve a desplegar el proyecto.

Los datos se guardan en Redis. La clave de administración se envía al servidor para cada operación y no se persiste en el navegador. Sin las credenciales de Redis y `QR_ADMIN_TOKEN`, siguen funcionando los QR estáticos, pero no la gestión dinámica.

## Buscar Place ID

Despliega **Buscar Place ID de un comercio**, busca por nombre o usa tu ubicación y selecciona el resultado. La interfaz muestra el Place ID y el enlace para escribir una reseña; intenta copiar automáticamente el Place ID y ofrece botones para copiar ambos valores manualmente.

Para habilitar el buscador en Vercel, configura `GOOGLE_MAPS_API_KEY` y despliega de nuevo. La clave debe tener habilitadas **Maps JavaScript API** y **Places API (New)**. Restríngela por sitios web HTTP referrer a los dominios donde se use la aplicación; incluye localhost si lo necesitas durante el desarrollo. Google Maps requiere una cuenta de facturación. La función `/api/maps-config` entrega la clave al navegador, por lo que la restricción por referrer es necesaria.

## Despliegue en Vercel

Este proyecto no requiere un paso de compilación. Puedes desplegarlo con la CLI desde la raíz del repositorio:

```bash
npx vercel
npx vercel --prod
```

En la configuración del proyecto, selecciona **Other** como framework preset y deja vacíos el comando de compilación y el directorio de salida. También puedes importar el repositorio Git desde Vercel y desplegarlo con esa configuración.

Aplicación desplegada: <https://qr-generator-swart-phi.vercel.app/>

## Estructura

- `index.html`, `style.css`: interfaz y estilos.
- `app.js`: generación, personalización, exportación y gestión de QR dinámicos en la interfaz.
- `placefinder.js`: buscador de comercios y Place ID de Google Maps.
- `activar.html`: página para QR dinámicos pendientes de activación.
- `api/dynamic.js`: API para crear, listar, actualizar y eliminar destinos dinámicos.
- `api/r/[id].js`: resolución de la dirección permanente del QR.
- `api/maps-config.js`: entrega la configuración pública del mapa.
- `lib/store.js`: acceso a Redis y comprobación de la clave de administración.
- `vendor/qrcode.js`: biblioteca local para generar QR.
- `vercel.json`: reescrituras de `/r/<id>` y `/activar/<id>`.

La lectura de QR usa `jsQR` desde jsDelivr; el buscador de comercios carga Google Maps JavaScript API cuando está configurada la clave.
