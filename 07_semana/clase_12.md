### Sesión 1: Consolidación de Handlebars y WebSockets

* **Aclaraciones técnicas del docente para la pre-entrega:**
* **Handshake e Hidratación:** La conexión HTTP inicial asciende a un canal bidireccional TCP; Handlebars entrega la vista estática inicial (SSR) y Socket.io hidrata las mutaciones posteriores en el navegador.
    * **Compilación en cliente vs. servidor:** Invocar `res.render()` dentro de eventos de Socket.io es ineficiente; el servidor debe emitir payloads JSON y el cliente compilarlos con `Handlebars.compile()`.
* **Prevención de XSS y control de listeners:** Uso obligatorio de `{{variable}}` para escapar entradas de usuario (reservando `{{{body}}}` al layout) y prohibición de registrar `socket.on()` dentro de funciones repetitivas.


* **Demo en vivo — *El Tablero de Servicios Pro-Activo* (40 min):** Comparación de carga de red al transmitir marcas HTML completas frente a arreglos JSON livianos, implementando un *Partial* dinámico que se actualiza reactivamente.
    * **Reto en subsalas — *Bug Hunter en el Sistema de Turnos* (30 min):** Trabajo en equipos de 3 integrantes para reparar una aplicación donde los cambios transmitidos por Socket.io no se visualizan o aparecen duplicados mediante `Handlebars.compile()` en `public/js/socket.js`.

