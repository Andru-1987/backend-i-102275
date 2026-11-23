# Sesión 2: Consolidación de Vistas Dinámicas y WebSockets

* **Aclaraciones técnicas del docente para la pre-entrega:**
* **Renderizado Híbrido:** Handlebars renderiza la carga inicial en servidor (velocidad y SEO) y Socket.io gestiona las mutaciones de estado posteriores en el navegador.
* **Tipos de emisión:** Diferenciación práctica entre `socket.emit` (emisión privada), `io.emit` (broadcast global) y `socket.broadcast.emit` (broadcast excluyendo al emisor).
* **Idempotencia en el DOM:** Garantía de que múltiples emisiones actualicen los nodos HTML sin duplicar elementos.


* **Live Debugging — *El Desafío de la Sincronización* (20 min):** Diagnóstico y corrección en vivo de 3 fallos comunes: omitir el script cliente de socket en el layout, no escuchar el evento en el servidor y errores de sintaxis en helpers de Handlebars.
* **Workshop — *Broadcast de Servicios en Tiempo Real* (30 min):** El cliente intercepta el envío de un formulario con `e.preventDefault()`, emite `socket.emit('nuevo-servicio', data)`, el servidor persiste en MongoDB Atlas mediante `Service → DAO` y ejecuta `io.emit('servicio-creado', nuevoServicio)` a todos los conectados.

