---
name: generar-qrs-dinamicos
description: Genera lotes de QR dinámicos imprimibles para el proyecto GeneradorQR y mantiene un registro de códigos únicos en QRs/codigosQR_existentes.csv.
---

# Generar QR dinámicos

Usa esta skill cuando el usuario solicite crear QR dinámicos para este proyecto.

## Datos de entrada

Solicita o identifica:

- **Cantidad** de códigos.
- **Tipo**: por ejemplo reseñas de Google, Instagram, WhatsApp o carta de productos. Acepta tipos nuevos y conviértelos a una etiqueta de carpeta legible.
- Opcional: etiqueta o cliente para el lote.

Un lote de códigos vacíos solo necesita cantidad y tipo. Los QR apuntan a la URL permanente `/r/<codigo>` y quedan pendientes de activación, igual que los del Lote-51. El destino final se configura más tarde en la aplicación. Si el usuario quiere que nazcan activados, pide una URL de destino por QR o una URL común antes de generarlos.

## Proceso obligatorio

1. Trabaja desde la raíz de este proyecto y revisa `QRs/codigosQR_existentes.csv` antes de crear cualquier código. Si el fichero no existe, no se puede leer o su encabezado no es `numero,codigo,url`, detente sin generar y explica el problema.
2. Ejecuta `node .agents/skills/generar-qrs-dinamicos/scripts/generar.js <cantidad> <tipo>` desde la raíz. El script vuelve a comprobar el CSV, reserva los códigos aleatorios de 8 caracteres (Base64 URL-safe), excluye duplicados y guarda el índice general.
3. La carpeta se crea dentro de `QRs/` con el patrón `QRyyyyMMdd_HH-mm-ss_<tipo>`. Se usan guiones en la hora porque Windows prohíbe `:` en nombres de carpeta. No sobrescribas carpetas existentes.
4. El lote incluye los SVG individuales, `codigos.csv` con encabezado `numero,codigo,url`, `Imprimir-<cantidad>-QR.html` para A4 y `LEEME.txt`. El QR debe contener la URL del redireccionador del proyecto, nunca el destino final directamente.
5. Informa la ruta, cantidad, tipo y estado pendiente de activación. Para activar, el usuario necesitará la URL destino y la clave de administración de la app; nunca pidas ni escribas esa clave en los archivos del lote.

## Alcance del tipo

El tipo sirve para identificar y organizar el lote, no determina el destino automáticamente. Google, Instagram, WhatsApp y la carta requieren URLs concretas del negocio. No inventes URLs ni uses una URL genérica de una plataforma como destino. La resolución dinámica y el registro imprimible siguen usando el código único.
