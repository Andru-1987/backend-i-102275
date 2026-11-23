# Módulo: SSR, tiempo real y arquitectura web

## Idea central

Una aplicación web puede entregar una primera página completa desde el servidor y, luego, mantener esa página actualizada sin recargarla. Para lograrlo se combinan tres piezas:

- **Handlebars + Express:** generan el HTML inicial en el servidor.
- **API REST + base de datos:** crean, consultan, modifican y eliminan información persistente.
- **Socket.IO / WebSockets:** notifican cambios en tiempo real a los navegadores conectados.

El flujo conceptual es:

1. El usuario abre una vista.
2. El servidor consulta los datos y devuelve HTML ya renderizado.
3. El usuario realiza una acción, por ejemplo crear una reserva.
4. La acción se procesa y se guarda en la base de datos.
5. El servidor emite un evento de actualización.
6. Todos los navegadores conectados reciben ese evento y actualizan la interfaz sin recargar.

## Renderizado del servidor

### ¿Qué es SSR?

**Server-Side Rendering (SSR)** significa que el servidor construye el HTML antes de enviarlo al navegador. El usuario recibe una página ya lista para visualizarse, en lugar de recibir un archivo vacío que luego debe ser completado por JavaScript.

En este módulo, Express utiliza **Handlebars** como motor de plantillas. Handlebars permite escribir una estructura HTML con espacios reservados para datos dinámicos.

Por ejemplo, conceptualmente:

- La plantilla define: “acá va el título”.
- El servidor entrega: “el título es Servicios”.
- El navegador recibe el HTML final con ese valor ya incorporado.

### ¿Por qué usarlo?

SSR es útil cuando la primera visualización debe ser rápida, simple y accesible. También permite separar la presentación del backend: el servidor decide qué información mostrar y Handlebars se encarga de insertarla en el HTML.

No es necesario un framework frontend complejo para mostrar datos de MongoDB. La vista puede recibir una lista de servicios o reservas y representarla directamente.

### Flujo de una vista SSR

1. El navegador solicita una ruta, por ejemplo `/services`.
2. Express recibe la petición.
3. El controlador consulta los datos a la capa de servicio y persistencia.
4. El controlador entrega esos datos a la plantilla.
5. Handlebars genera el HTML final.
6. Express responde al navegador con esa página completa.

### Concepto de layout

Un **layout** es una plantilla base compartida por todas las vistas. Normalmente contiene elementos comunes como:

- Encabezado.
- Menú de navegación.
- Pie de página.
- Estilos globales.
- Scripts necesarios para toda la aplicación.

Cada vista específica se inserta dentro de ese layout. Así se evita repetir la misma estructura HTML en cada página.

## Sintaxis conceptual de Handlebars

Handlebars utiliza expresiones para insertar información dinámica dentro del HTML.

| Expresión | Función conceptual |
|---|---|
| `{{valor}}` | Muestra un dato de forma segura, escapando caracteres especiales |
| `{{#each lista}}` | Recorre una colección de elementos |
| `{{#if condicion}}` | Muestra contenido solo si se cumple una condición |
| `{{{contenido}}}` | Inserta HTML sin escapar; debe usarse con mucho cuidado |

### Escapado y seguridad

El escapado automático convierte caracteres potencialmente peligrosos en texto seguro. Por ejemplo, si un usuario escribe código malicioso en un campo, Handlebars lo muestra como texto en lugar de ejecutarlo como parte de la página.

La regla práctica es:

- Usar llaves dobles para cualquier dato proveniente del usuario, base de datos o eventos en tiempo real.
- Usar llaves triples únicamente cuando se necesita insertar HTML confiable y controlado, como el contenido de una vista dentro del layout.

Esto reduce el riesgo de **XSS** (*Cross-Site Scripting*), una vulnerabilidad donde código malicioso se ejecuta en el navegador de otro usuario.

## Separación entre API y vistas

Una aplicación puede ofrecer dos formas de acceder a la misma información:

| Capa | Formato de respuesta | Público principal | Ejemplo |
|---|---|---|---|
| API REST | JSON | Aplicaciones externas, clientes móviles, pruebas | `/api/services` |
| Router de vistas | HTML | Navegadores y usuarios finales | `/views/services` |

Ambas capas pueden usar la misma lógica de negocio y la misma base de datos. La diferencia está en la salida:

- La API devuelve datos estructurados.
- La vista devuelve una página visual.

Esto evita duplicar reglas de negocio. Por ejemplo, la validación de una reserva, el cálculo de disponibilidad o la creación de un servicio deberían estar en una capa compartida, no repetidos en la API y en las vistas.

## Arquitectura en capas

La arquitectura en capas organiza el código según responsabilidades.

| Capa | Responsabilidad |
|---|---|
| Rutas | Reciben la petición y la derivan al controlador |
| Controlador | Interpreta la petición y coordina la respuesta |
| Servicio | Contiene reglas de negocio y validaciones |
| Repositorio / DAO | Comunica la aplicación con la base de datos |
| Modelo / esquema | Define la estructura de los datos en MongoDB |

Una petición típica sigue este recorrido:

1. El cliente envía una solicitud.
2. La ruta la recibe.
3. El controlador la procesa.
4. El servicio aplica reglas de negocio.
5. El repositorio consulta o modifica MongoDB.
6. El controlador responde con JSON o HTML.

La ventaja es que, si mañana cambia la base de datos, la interfaz o el formato de la API, las demás capas pueden mantenerse relativamente estables.

## HTTP tradicional

HTTP es el protocolo base de la web. Funciona mediante un modelo de **petición y respuesta**:

1. El cliente pide algo.
2. El servidor responde.
3. La interacción termina, al menos desde el punto de vista lógico de esa solicitud.

Esto funciona muy bien para cargar páginas, enviar formularios o consultar recursos. Sin embargo, tiene una limitación: si los datos cambian en el servidor, el navegador no se entera automáticamente.

Para ver un cambio, el usuario normalmente debe:

- Recargar la página.
- Hacer polling, es decir, consultar repetidamente al servidor.
- Esperar a que otra interacción provoque una nueva petición.

## WebSockets y tiempo real

### ¿Qué es un WebSocket?

Un WebSocket es un canal de comunicación persistente entre el navegador y el servidor. Después de una negociación inicial mediante HTTP, se establece una conexión que permite enviar mensajes en ambas direcciones.

Se denomina **full-duplex** porque cliente y servidor pueden comunicarse simultáneamente:

- El cliente puede enviar acciones al servidor.
- El servidor puede enviar actualizaciones al cliente sin que este las solicite.

### Diferencia conceptual con HTTP

| Aspecto | HTTP tradicional | WebSocket |
|---|---|---|
| Modelo | Petición y respuesta | Comunicación persistente |
| Dirección | El cliente inicia la interacción | Ambas partes pueden iniciar mensajes |
| Estado | Cada petición es independiente | Existe una sesión de conexión |
| Actualización de datos | Requiere recarga o polling | El servidor puede hacer push |
| Uso ideal | Páginas, formularios, consultas | Chat, notificaciones, tableros, estados compartidos |

### ¿Qué agrega Socket.IO?

**Socket.IO** es una librería que facilita el uso de comunicación en tiempo real. No es exactamente lo mismo que el protocolo WebSocket: Socket.IO utiliza WebSockets cuando están disponibles, pero agrega funcionalidades como:

- Reconexión automática.
- Eventos con nombres personalizados.
- Salas o rooms.
- Confirmaciones de recepción.
- Compatibilidad con distintos entornos de red.

En este módulo, Socket.IO permite que un cambio realizado en la base de datos se propague a las vistas abiertas en los navegadores.

## Eventos en tiempo real

La comunicación con Socket.IO se basa en **eventos nombrados**. En lugar de pensar en “páginas”, se piensa en “mensajes” que viajan entre cliente y servidor.

### Tipos de envío

| Método | Quién lo usa | A quién llega | Ejemplo conceptual |
|---|---|---|---|
| `socket.emit` | Cliente o servidor | Solo al otro extremo de esa conexión | Confirmar una acción individual |
| `io.emit` | Servidor | Todos los clientes conectados | Actualizar el catálogo para todos |
| `socket.broadcast.emit` | Servidor | Todos menos quien originó la acción | Avisar a los demás que alguien creó un recurso |
| `socket.on` | Cliente o servidor | El propio emisor/receptor | Escuchar y reaccionar a un evento |

### Ejemplo conceptual

Si un usuario crea una reserva:

1. El navegador envía el evento `crear-reserva`.
2. El servidor valida los datos.
3. El servidor guarda la reserva en MongoDB.
4. El servidor emite `reserva-creada`.
5. Todos los navegadores conectados reciben el evento.
6. Cada interfaz actualiza la lista de reservas.

La clave es que la actualización ocurre **después de confirmar la persistencia**, no antes. Así se evita mostrar información que finalmente no fue guardada.

## Actualización de la interfaz

Cuando el navegador recibe un evento, JavaScript puede modificar el DOM. El **DOM** es la representación de la página en el navegador: sus elementos, textos, atributos y estructura.

Por ejemplo, si llega el evento `servicio-creado`, el script del cliente puede agregar un nuevo elemento a la lista visible.

Esto se conoce como **actualización reactiva**: la interfaz cambia como consecuencia de un evento, sin recargar la página.

### Hidratación

La **hidratación** es el proceso por el cual una página generada en el servidor adquiere interactividad en el navegador. La vista inicial fue renderizada con Handlebars, pero luego JavaScript y Socket.IO permiten que responda a eventos y se actualice dinámicamente.

### Idempotencia visual

La **idempotencia** significa que repetir una misma operación no debería producir efectos duplicados. En este contexto, recibir dos veces el mismo evento no debería insertar dos veces el mismo elemento.

Para lograrlo:

- Los listeners deben registrarse una sola vez.
- Cada elemento debe identificarse de forma única.
- Antes de agregar un elemento, puede verificarse si ya existe.
- Ante una actualización, conviene reemplazar el contenido en lugar de acumularlo indefinidamente.

## Casos límite importantes

### 1. Confundir HTTP con WebSocket

`res.render()` pertenece al ciclo de una petición HTTP: existe mientras se procesa una solicitud y desaparece al responder.

Un evento de Socket.IO no tiene un objeto `res`, porque no es una petición HTTP tradicional. Por eso, dentro de un evento de socket no se debe intentar renderizar una vista.

La regla es:

- HTTP responde con HTML o JSON.
- Socket.IO emite datos o eventos.
- El cliente transforma esos datos en cambios visuales.

### 2. Esperar que Handlebars observe MongoDB

Handlebars renderiza una vista una vez, cuando el servidor procesa la petición HTTP. Después de eso, la página ya fue enviada al navegador.

Si otro usuario crea un registro en MongoDB, la vista abierta no cambia automáticamente. Handlebars no “vigila” la base de datos.

La solución conceptual es que el servidor notifique el cambio mediante Socket.IO después de guardar el dato.

### 3. Duplicar elementos en el DOM

Si un evento se recibe varias veces, o si el listener se registra varias veces, el mismo dato puede aparecer repetido.

Esto suele ocurrir cuando el registro de `socket.on()` queda dentro de un botón, un formulario o una función que se ejecuta repetidamente.

La regla es: registrar los listeners una sola vez y actualizar el DOM de manera controlada.

### 4. Cargar Socket.IO en el orden incorrecto

El script que utiliza `io()` debe ejecutarse después de que la librería cliente de Socket.IO esté disponible.

Conceptualmente:

1. Primero se carga la librería de Socket.IO.
2. Después se ejecuta el script propio que crea la conexión.

Si se invierte el orden, el navegador no reconoce la variable `io`. ### 5. Confundir mensaje privado con broadcast Desde el servidor: - `socket.emit()` envía un mensaje a un cliente específico. `io.emit()` envía un mensaje a todos los clientes conectados. `socket.broadcast.emit()` envía a todos menos al cliente que originó el evento. Elegir mal el método produce síntomas como: “yo veo el cambio, pero los demás no”. ### 6. Introducir XSS El riesgo de XSS aparece cuando datos ingresados por usuarios se insertan como HTML sin escapar. Por ejemplo, si alguien escribe código malicioso en el nombre de un servicio y ese texto se inserta directamente como HTML, podría ejecutarse en el navegador de otros usuarios. La prevención consiste en: Escapar siempre datos dinámicos. Usar llaves dobles en Handlebars. Evitar llaves triples con contenido no confiable. Tratar los datos recibidos por socket como texto, no como HTML.
- Validar y sanitizar la entrada en el servidor.

## Relación entre los conceptos

```text
Usuario
  |
  | Petición HTTP
  v
Express
  |
  | Controlador
  v
Servicio -> Repositorio/DAO -> MongoDB
  |
  | Datos
  v
Handlebars -> HTML inicial (SSR)
  |
  v
Navegador

Cambio en la base de datos
  |
  v
Controlador / Servicio
  |
  | Evento Socket.IO
  v
Todos los navegadores conectados
  |
  v
Actualización del DOM sin recargar
```

## Ideas para recordar

- **SSR** entrega HTML ya preparado desde el servidor.
- **Handlebars** permite insertar datos dinámicos en plantillas HTML.
- **Express** organiza rutas, controladores y respuestas.
- **API REST** devuelve JSON; las vistas devuelven HTML.
- **MongoDB** persiste la información.
- **Socket.IO** permite notificar cambios en tiempo real.
- **HTTP** sirve para cargar la página inicial; **WebSockets** sirven para mantenerla sincronizada.
- **El servidor emite datos; el cliente actualiza la vista.**
- **La persistencia debe confirmarse antes de emitir un evento.**
- **Todo dato de usuario debe escaparse o validarse antes de mostrarse.**
