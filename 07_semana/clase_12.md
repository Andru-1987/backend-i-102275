# Material de clase en vivo

## 1. Dinámica de las Sesiones en Vivo

### Sesión 1: Consolidación de Handlebars y WebSockets

* **Aclaraciones técnicas del docente para la pre-entrega:**
* **Handshake e Hidratación:** La conexión HTTP inicial asciende a un canal bidireccional TCP; Handlebars entrega la vista estática inicial (SSR) y Socket.io hidrata las mutaciones posteriores en el navegador.
* **Compilación en cliente vs. servidor:** Invocar `res.render()` dentro de eventos de Socket.io es ineficiente; el servidor debe emitir payloads JSON y el cliente compilarlos con `Handlebars.compile()`.
* **Prevención de XSS y control de listeners:** Uso obligatorio de `{{variable}}` para escapar entradas de usuario (reservando `{{{body}}}` al layout) y prohibición de registrar `socket.on()` dentro de funciones repetitivas.


* **Demo en vivo — *El Tablero de Servicios Pro-Activo* (40 min):** Comparación de carga de red al transmitir marcas HTML completas frente a arreglos JSON livianos, implementando un *Partial* dinámico que se actualiza reactivamente.
* **Reto en subsalas — *Bug Hunter en el Sistema de Turnos* (30 min):** Trabajo en equipos de 3 integrantes para reparar una aplicación donde los cambios transmitidos por Socket.io no se visualizan o aparecen duplicados mediante `Handlebars.compile()` en `public/js/socket.js`.

### Sesión 2: Consolidación de Vistas Dinámicas y WebSockets

* **Aclaraciones técnicas del docente para la pre-entrega:**
* **Renderizado Híbrido:** Handlebars renderiza la carga inicial en servidor (velocidad y SEO) y Socket.io gestiona las mutaciones de estado posteriores en el navegador.
* **Tipos de emisión:** Diferenciación práctica entre `socket.emit` (emisión privada), `io.emit` (broadcast global) y `socket.broadcast.emit` (broadcast excluyendo al emisor).
* **Idempotencia en el DOM:** Garantía de que múltiples emisiones actualicen los nodos HTML sin duplicar elementos.


* **Live Debugging — *El Desafío de la Sincronización* (20 min):** Diagnóstico y corrección en vivo de 3 fallos comunes: omitir el script cliente de socket en el layout, no escuchar el evento en el servidor y errores de sintaxis en helpers de Handlebars.
* **Workshop — *Broadcast de Servicios en Tiempo Real* (30 min):** El cliente intercepta el envío de un formulario con `e.preventDefault()`, emite `socket.emit('nuevo-servicio', data)`, el servidor persiste en MongoDB Atlas mediante `Service → DAO` y ejecuta `io.emit('servicio-creado', nuevoServicio)` a todos los conectados.

---

## 2. Resolución Paso a Paso de la Guía Práctica

### Ejercicio 1: Práctica de Integración — Inventario y Actualización en Tiempo Real

* **Objetivo:** Implementar un flujo bidireccional donde el Cliente A envía datos desde un formulario (`nuevo-producto`), el servidor los recibe y emite un broadcast global (`actualizar-lista`), y todos los clientes modifican su DOM sin recargar la página.
* **Decisiones de diseño:**
1. Integrar Express y Socket.io mediante `http.createServer(app)` para compartir puerto y conexión TCP.
2. Utilizar `io.emit()` en el servidor para retransmitir el evento a la totalidad de los clientes conectados.
3. Interceptar el formulario en el cliente con `e.preventDefault()` para evitar la recarga HTTP tradicional.



**1. Servidor HTTP con Express y Socket.io (`src/server.js`)**

```javascript
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { engine } from 'express-handlebars';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

app.engine('handlebars', engine());
app.set('view engine', 'handlebars');
app.set('views', './src/views');
app.use(express.static('./src/public'));

io.on('connection', (socket) => {
  console.log('Cliente conectado');

  // Escucha el evento enviado por el cliente
  socket.on('nuevo-producto', (producto) => {
    // Retransmite el producto a TODOS los clientes conectados
    io.emit('actualizar-lista', producto);
  });
});

httpServer.listen(8080, () => console.log('Servidor en puerto 8080'));

```

**2. Vista Handlebars (`src/views/inventory.handlebars`)**

```html
<h1>Sistema de Inventario en Tiempo Real</h1>
<form id="product-form">
  <input type="text" id="product-name" placeholder="Nombre del producto" required />
  <button type="submit">Agregar</button>
</form>

<ul id="products-list">
  {{#each products}}
    <li>{{this.name}}</li>
  {{/each}}
</ul>

<script src="/socket.io/socket.io.js"></script>
<script src="/js/socket.js"></script>

```

**3. Script del cliente (`src/public/js/socket.js`)**

```javascript
const socket = io();

const form = document.getElementById('product-form');
const input = document.getElementById('product-name');
const list = document.getElementById('products-list');

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const productName = input.value;
  socket.emit('nuevo-producto', productName);
  input.value = '';
});

// Escucha la reemisión masiva del servidor y modifica el DOM en tiempo real
socket.on('actualizar-lista', (producto) => {
  const li = document.createElement('li');
  li.textContent = producto;
  list.appendChild(li);
});

```

* **Cómo verificar que funciona:** Abrir dos pestañas en `http://localhost:8080/views/inventory`. Al enviar un nuevo ítem desde la Pestaña 1, debe aparecer inmediatamente en la lista de la Pestaña 2 sin recargar la página.

---

### Ejercicio 2: Reto Bug Hunter — Tablero de Servicios en Tiempo Real con `Handlebars.compile()` en el Cliente

* **Objetivo:** Reparar una aplicación gestora de turnos y servicios donde las actualizaciones emitidas por Socket.io no se visualizan o aparecen duplicadas, compilando plantillas Handlebars en el cliente a partir de arreglos JSON livianos.
* **Decisiones de diseño:**
1. Ubicar la estructura HTML de las tarjetas dentro de `<script id="service-template" type="text/x-handlebars-template">`.
2. Ejecutar `Handlebars.compile()` una única vez al cargar el script cliente para optimizar el rendimiento.
3. Reemplazar `container.innerHTML` con el resultado compilado para garantizar idempotencia y evitar nodos duplicados.



**1. Vista con plantilla para compilación en cliente (`src/views/services-realtime.handlebars`)**

```html
<h1>Tablero de Servicios en Tiempo Real</h1>
<div id="services-container"></div>

<script id="service-template" type="text/x-handlebars-template">
  {{#each services}}
    <div class="service-card">
      <h3>{{this.name}}</h3>
      <p>Precio: ${{this.price}} | Duración: {{this.duration}} min</p>
      <p>Disponibilidad: {{#if this.available}}Disponible{{else}}Agotado{{/if}}</p>
    </div>
  {{/each}}
</script>

<script src="/socket.io/socket.io.js"></script>
<script src="https://cdn.jsdelivr.net/npm/handlebars@latest/dist/handlebars.min.js"></script>
<script src="/js/services-socket.js"></script>

```

**2. Script cliente con compilación en tiempo real (`src/public/js/services-socket.js`)**

```javascript
const socket = io();

// Obtiene y compila la plantilla una sola vez al cargar
const templateSource = document.getElementById('service-template').innerHTML;
const compiledTemplate = Handlebars.compile(templateSource);

const container = document.getElementById('services-container');

// Escucha el evento con la lista actualizada en JSON
socket.on('servicios-actualizados', (servicesData) => {
  const htmlOutput = compiledTemplate({ services: servicesData });
  container.innerHTML = htmlOutput;
});

```

* **Cómo verificar que funciona:** Modificar el estado de disponibilidad de un servicio en la base de datos o vía API. La tarjeta correspondiente en la vista del navegador debe cambiar de estado al instante sin duplicar elementos visuales ni recargar la página.

---

---

# Material de PreEntrega

## 1. Consigna y Objetivo

* **Actividad:** Vistas con Handlebars y comunicación en tiempo real con Socket.io (**Sistema Backend de Turnos y Reservas**).
* **Objetivo:** Incorporar una capa visual server-side utilizando **Handlebars** y al menos una funcionalidad en tiempo real con **Socket.io**, manteniendo la plena coexistencia sin sustituir la API REST existente.

---

## 2. Estructura Obligatoria del Repositorio Público de GitHub

```text
src/
├── controllers/
│   └── views.controller.js
├── routes/
│   └── views.router.js
├── views/
│   ├── layouts/
│   │   └── main.handlebars
│   ├── services.handlebars
│   └── availability.handlebars   # (o bookings.handlebars)
└── public/
    ├── css/
    │   └── styles.css
    └── js/
        └── socket.js

```

---

## 3. Criterios de Evaluación y Aceptación

1. **Handlebars:**
* Motor de vistas configurado y operativo en Express.
* La ruta `GET /views/services` debe renderizar el catálogo de servicios desde MongoDB Atlas exponiendo como mínimo: `name`, `description`, `duration`, `price`, `category` y `available`.
* La ruta `GET /views/availability` (o `/views/bookings`) debe renderizar información de disponibilidad o reservas consumiendo datos reales de la base de datos.
* Queda prohibido hardcodear datos en las plantillas `.handlebars`; la información debe provenir de la arquitectura en capas (`controller → service → repository → DAO → model`).


2. **Socket.io:**
* Servidor Socket.io configurado e integrado en la aplicación.
* El archivo `public/js/socket.js` debe escuchar al menos un evento enviado desde el cliente.
* Al menos una acción del sistema (crear servicio, modificar disponibilidad, agregar reserva) debe emitir un evento que actualice la vista sin recargar la página.


3. **Arquitectura y Coexistencia:**
* La API REST debe continuar funcionando con sus endpoints originales (`GET /api/services`, `POST /api/services`, `GET /api/bookings/:bid`, `POST /api/bookings`, etc.).
* La separación en capas debe respetarse: los controladores de vistas (`views.controller.js`) deben reutilizar las mismas capas de servicios y repositorios que la API REST.



---

## 4. Restricciones y Prácticas a Evitar

* Entregar un enlace a un repositorio público de GitHub sin incluir carpetas `node_modules`, archivos `.env` ni credenciales reales.
* No hardcodear información en los archivos `.handlebars`.
* No utilizar el simple evento de conexión de un usuario como sustituto de la funcionalidad en tiempo real; el evento debe responder a mutaciones del sistema.
* No colocar lógica de negocio dentro de los controladores de vistas.
