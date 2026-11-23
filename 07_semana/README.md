## 1. Renderizado del Lado del Servidor (SSR) con Handlebars

### 1.1 Motor de plantillas y SSR con Handlebars

* **Definición:** Motor de plantillas para Node.js y Express que combina marcado HTML con expresiones dinámicas entre llaves (`{{}}`), generando páginas HTML completas directamente en el servidor.
* **Para qué sirve:** Permite presentar información del backend (como listas de servicios o reservas almacenadas en MongoDB) de forma visual en el navegador sin depender de un framework frontend SPA.
* **Cómo funciona:**
1. El navegador realiza una solicitud HTTP `GET` hacia una ruta gestionada por Express.
2. El controlador consulta los datos a la capa de persistencia mediante la arquitectura en capas.
3. Express ejecuta `res.render('vista', { datos })`, inyectando la información en la plantilla.
4. El servidor responde con el documento HTML final renderizado (SSR) hacia el cliente.


* **Relación con el módulo:** Genera la estructura HTML base inicial sobre la cual se conectan los eventos de WebSockets para aplicar mutaciones dinámicas en el cliente.

```javascript
// Renderizado inicial de vista con Handlebars en Express
app.get('/services', (req, res) => {
  res.render('services', { title: 'Servicios' });
});

```

### 1.2 Configuración e infraestructura de vistas en Express

* **Definición:** Conjunto de ajustes en Express mediante `express-handlebars` para definir el directorio de plantillas, la carpeta de archivos estáticos públicos y la plantilla base reutilizable (`main.handlebars`).
* **Para qué sirve:** Envuelve todas las vistas del sistema en un layout común y expone archivos estáticos públicos como estilos CSS y scripts del cliente.
* **Cómo funciona:**
1. Se registra la extensión `.handlebars` mediante `app.engine('handlebars', engine())`.
2. Se establece como motor por defecto con `app.set('view engine', 'handlebars')` y se asigna el directorio `app.set('views', './src/views')`.
3. Se habilita el acceso a archivos estáticos públicos con `app.use(express.static('./src/public'))`.
4. `res.render()` inyecta el marcado procesado en el lugar indicado por la expresión `{{{body}}}` del layout principal.


* **Relación con el módulo:** Define el layout contenedor global en el cual se incluye la librería cliente de Socket.io (`/socket.io/socket.io.js`) y el script de interacción.

```javascript
import express from 'express';
import { engine } from 'express-handlebars';

const app = express();

app.engine('handlebars', engine());
app.set('view engine', 'handlebars');
app.set('views', './src/views');
app.use(express.static('./src/public'));

```

### 1.3 Sintaxis y expresiones dinámicas en Handlebars

* **Definición:** Conjunto de marcadores de llaves dobles (`{{propiedad}}`), iteradores (`{{#each arreglo}}`) y llaves triples (`{{{body}}}`) para interpolar y manipular contenido dinámico.
* **Para qué sirve:** Permite recorrer colecciones de datos (servicios y reservas), evaluar condiciones de disponibilidad y prevenir vulnerabilidades XSS mediante el escapado automático de datos.
* **Cómo funciona:**
1. Las variables simples se interpolan sustituyendo `{{nombre}}` por su valor en el objeto del contexto.
2. El bloque `{{#each services}}...{{/each}}` itera sobre el arreglo modificando el ámbito de ejecución (`this`) a cada elemento individual.
3. La expresión `{{{body}}}` inyecta marcado HTML no escapado; su uso debe restringirse exclusivamente al layout base.


* **Relación con el módulo:** Se utiliza tanto en el servidor para el renderizado inicial SSR como en el navegador mediante `Handlebars.compile()` para procesar payloads JSON procedentes de WebSockets.

```html
<h1>{{title}}</h1>
{{#each services}}
  <p>{{name}} - ${{price}}</p>
{{/each}}

```

### 1.4 Coexistencia entre API REST (JSON) y Router de Vistas (HTML)

* **Definición:** Arquitectura que separa en módulos independientes las rutas que devuelven estructuras JSON (`/api/...`) de las rutas que renderizan HTML server-side (`/views/...`) dentro de una misma aplicación Express.
* **Para qué sirve:** Garantiza la interoperabilidad de la API REST para clientes externos al tiempo que proporciona una capa de interfaz nativa para la navegación web sin duplicar la lógica de negocio.
* **Cómo funciona:**
1. Se crean routers independientes en `routes/services.router.js` y `routes/views.router.js`.
2. El router de la API procesa solicitudes respondiendo únicamente estructuras JSON (`res.status().json()`).
3. El router de vistas consume las mismas capas de negocio (`service → repository → DAO`) y responde con contenido HTML (`res.render()`).
4. Ambas capas comparten los mismos modelos de Mongoose en MongoDB Atlas.


* **Relación con el módulo:** Permite que cuando una solicitud a la API REST realiza cambios en la base de datos, el controlador notifique vía Socket.io a las vistas del navegador en tiempo real.

```javascript
// Montaje de routers coexistentes en app.js
app.use('/api/services', servicesApiRouter);
app.use('/views', viewsRouter);

```

---

## 2. Comunicación en Tiempo Real con WebSockets y Socket.io

### 2.1 Modelo HTTP Tradicional vs. WebSockets (Full-Duplex)

El protocolo HTTP tradicional es unidireccional, sin estado (*stateless*) y basado en petición-respuesta, lo que exige recargar la página o hacer *polling* periódico para obtener datos nuevos. WebSocket, en cambio, establece un canal TCP persistente y bidireccional (*full-duplex*) tras un *handshake* HTTP inicial, permitiendo al servidor enviar mensajes proactivamente con mínima latencia. *(Nota: En este módulo se utiliza directamente la librería `socket.io` sobre Node.js).*

| Dimensión | HTTP Tradicional | WebSockets (Socket.io) |
| --- | --- | --- |
| **Dirección de mensajes** | Unidireccional (inicia siempre el cliente) | Bidireccional (*Full-Duplex*) |
| **Estado de conexión** | Sin estado (*stateless*); cierra tras responder | Con estado (*stateful*); canal TCP persistente |
| **Actualización en vista** | Requiere recarga manual (F5) o *polling* | *Push* instantáneo desde el servidor al cliente |
| **Función en la arquitectura** | Entrega del HTML inicial SSR (Handlebars) | Sincronización reactiva de mutaciones de estado |

### 2.2 Instanciación e integración de Socket.io en Express

* **Definición:** Configuración del servidor Socket.io enlazando la aplicación Express a un servidor HTTP nativo mediante `http.createServer(app)` y `new Server(httpServer)`.
* **Para qué sirve:** Permite gestionar sobre un mismo puerto el tráfico web HTTP y los eventos en tiempo real, exponiendo además la librería cliente `/socket.io/socket.io.js`.
* **Cómo funciona:**
1. Se importa `createServer` desde `http` y `Server` desde `socket.io`.
2. Se envuelve la app Express: `const httpServer = createServer(app)`.
3. Se inicializa Socket.io: `const io = new Server(httpServer)`.
4. Se levanta el servidor ejecutando `httpServer.listen(port)`.


* **Relación con el módulo:** Otorga la instancia global `io` necesaria para emitir actualizaciones de datos desde los controladores hacia el cliente.

```javascript
import { createServer } from 'http';
import { Server } from 'socket.io';

const httpServer = createServer(app);
const io = new Server(httpServer);

httpServer.listen(8080);

```

### 2.3 Arquitectura y flujo de eventos

* **Definición:** Sistema de transporte asíncrono basado en eventos nombrados que utiliza canales privados o masivos para propagar cambios de estado.
* **Para qué sirve:** Estructura la comunicación en tiempo real para propagar acciones (crear servicio, modificar disponibilidad, agregar reserva) hacia los navegadores conectados.

| Método | Emisor | Destinatarios | Uso principal |
| --- | --- | --- | --- |
| `socket.emit('evento', payload)` | Cliente o Servidor | Exclusivamente el socket individual interlocutor | Envío desde cliente al servidor o respuesta privada |
| `io.emit('evento', payload)` | Servidor | **Todos** los clientes conectados (broadcast global) | Sincronizar catálogo o disponibilidad global |
| `socket.broadcast.emit('evento', payload)` | Servidor | Todos los clientes **excepto** el emisor original | Avisar a terceros sobre una acción ajena |
| `socket.on('evento', callback)` | Cliente o Servidor | Escuchador local del evento nombrado | Capturar datos y actualizar BD o DOM |

```javascript
io.on('connection', (socket) => {
  socket.on('nuevo-servicio', (data) => {
    io.emit('servicios-actualizados', data);
  });
});

```

### 2.4 Actualización reactiva del DOM, hidratación e idempotencia en el cliente

* **Definición:** Modificación reactiva del HTML en el navegador mediante JavaScript (`public/js/socket.js`) o `Handlebars.compile()` al recibir eventos de Socket.io sin reiniciar la página.
* **Para qué sirve:** Otorga interactividad a las plantillas procesadas en el servidor (**hidratación**), manteniendo la coherencia visual entre clientes sin duplicar nodos ni oyentes (**idempotencia**).
* **Cómo funciona:**
1. El navegador establece conexión ejecutando `const socket = io()`.
2. Se registra la escucha del evento mediante `socket.on('evento', (payload) => { ... })`.
3. Al recibir el objeto JSON, se crean elementos en el DOM o se compilan plantillas en cliente.
4. Se inyectan o reemplazan los nodos asegurando no duplicar *listeners*.



```javascript
const socket = io();

socket.on('servicio-creado', (servicio) => {
  const list = document.getElementById('lista');
  list.innerHTML += `<li>${servicio.name}</li>`;
});

```

---

## 3. Análisis de Casos Límite y Errores Comunes

1. **Ejecutar `res.render()` dentro del callback de un evento de Socket.io**
* **Síntoma:** Error en consola `TypeError: res.render is not a function`.
* **Causa:** `res.render()` pertenece al ciclo HTTP (`req`, `res`), inexistente dentro de un canal WebSocket persistente.
* **Corrección:** Emitir exclusivamente payloads JSON desde el servidor (`io.emit()`) y delegar la actualización visual al script cliente `public/js/socket.js`.


2. **Modificaciones en MongoDB Atlas no actualizan automáticamente la vista Handlebars**
* **Síntoma:** Se crea un registro vía API REST (`POST`), se guarda en MongoDB, pero los usuarios en `/views/...` no ven el cambio sin presionar F5.
* **Causa:** Handlebars renderiza la vista una única vez al procesar la petición HTTP `GET`; no observa cambios en MongoDB por sí solo.
* **Corrección:** Disparar `io.emit('servicios-actualizados', data)` desde el controlador de la API REST inmediatamente tras confirmar la persistencia en Mongoose.


3. **Duplicación de elementos visuales en el DOM al recibir eventos de Socket.io**
* **Síntoma:** Al emitir un solo evento desde el servidor, el ítem se agrega 2, 4 o más veces en pantalla.
* **Causa:** Registrar `socket.on(...)` dentro de manejadores de eventos (`click`, `submit`) o funciones ejecutadas reiteradamente.
* **Corrección:** Declarar los escuchadores `socket.on()` una única vez en el ámbito global superior de `public/js/socket.js` (o ejecutar `socket.off('nombreEvento')` previamente).


4. **Error `Uncaught ReferenceError: io is not defined` en el navegador**
* **Síntoma:** La consola arroja `ReferenceError: io is not defined` y no se establece conexión.
* **Causa:** `public/js/socket.js` se ejecuta antes de importar el script oficial expuesto por Socket.io.
* **Corrección:** Respetar el orden de etiquetas `<script>` en `src/views/layouts/main.handlebars`:



```html
<script src="/socket.io/socket.io.js"></script>
<script src="/js/socket.js"></script>

```

5. **Uso de `socket.emit()` en lugar de `io.emit()` para notificaciones globales**
* **Síntoma:** Quien crea el registro ve su pantalla actualizada, pero el resto de los usuarios conectados no ve cambios.
* **Causa:** En el servidor, `socket.emit()` envía el mensaje de forma privada únicamente al socket emisor.
* **Corrección:** Utilizar `io.emit()` en el servidor para retransmitir el payload a todos los clientes conectados.


6. **Vulnerabilidad XSS al interpolar variables recibidas por socket con llaves triples `{{{}}}**`
* **Síntoma:** Ejecución no deseada de código JavaScript malicioso a través de campos ingresados por usuarios.
* **Causa:** Las llaves triples `{{{variable}}}` desactivan el escapado automático de caracteres HTML de Handlebars.
* **Corrección:** Emplear siempre llaves dobles `{{variable}}` para interpolar datos de usuario o eventos de socket, reservando `{{{body}}}` únicamente para el layout base.



