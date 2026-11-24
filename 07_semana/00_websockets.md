## 1. El Punto de Partida: HTTP vs. WebSockets

* **HTTP tradicional (la ventanilla de trámites):** El navegador siempre tiene que preguntar primero (*Request*) y el servidor responde (*Response*). Apenas entrega la respuesta, la conexión se cierra. Si algo cambia en el servidor un segundo después, el usuario no se entera a menos que apriete **F5** o haga peticiones repetidas cada pocos segundos (*polling*).
* **WebSockets (una llamada telefónica):** El cliente y el servidor hacen un saludo inicial (*Handshake*) y dejan el cable abierto. Desde ese momento, **cualquiera de los dos puede hablar en cualquier instante** sin volver a pedir permiso.

Como se ve en el diagrama, mientras **HTTP** termina la conexión luego de cada respuesta (*Connection Terminated*), **WebSocket** mantiene un canal bidireccional activo tras el *Handshake* inicial.

---

## 2. ¿Qué es Socket.io y por qué lo usamos?

**Socket.io** es una librería para Node.js y el navegador que construye una capa cómoda y segura sobre WebSockets. En lugar de trabajar con conexiones crudas, le da al desarrollador tres herramientas clave:

1. **Comunicación por eventos con nombre:** Todo funciona como una radio con canales: un lado emite un evento (`emit`) con datos en formato JSON y el otro lado está escuchando ese evento (`on`) para reaccionar.
2. **Reconexión automática:** Si a un usuario se le corta el Wi-Fi o entra a un túnel, el cliente de Socket.io intenta reconectarse solo sin que tengas que programarlo desde cero.
3. **Salas (*Rooms*):** Permite agrupar usuarios conectados para mandar mensajes solo a un grupo específico (por ejemplo, solo a quienes están viendo los turnos de la sucursal Palermo).

---

## 3. Los 3 Movimientos Básicos (El Mapa Mental para el Alumno)

Para dominar el flujo en el servidor, solo hace falta distinguir a quién le llega el mensaje:

| Instrucción en Servidor | Analogía en el Aula | ¿Quién recibe el mensaje? | Ejemplo práctico |
| --- | --- | --- | --- |
| `socket.emit('evento', datos)` | Hablarle al oído a un alumno | **Solo el usuario** que envió la petición | *"Tu reserva #402 fue confirmada"* |
| `io.emit('evento', datos)` | Hablar por el altoparlante | **Todos** los usuarios conectados | *"Se ocupó el turno de las 15:00, actualicen la lista"* |
| `socket.broadcast.emit('evento', datos)` | Avisar a toda la clase menos al que habló | **Todos excepto** quien originó el evento | *"Juan se conectó al tablero"* o *"Está escribiendo..."* |

---

## 4. Casos de Uso Reales (De lo Simple a lo Avanzado)

| Caso de Uso | ¿Qué ocurre en tiempo real? | ¿Por qué HTTP tradicional no alcanza? |
| --- | --- | --- |
| **1. Agenda de turnos y stock en vivo** *(Caso de la cursada)* | Dos personas miran los horarios disponibles; cuando una reserva las 10:00, a la otra se le bloquea el botón al instante. | Si dos usuarios ven la misma pantalla estática, ambos intentarían reservar el mismo turno y uno recibiría un error tardío al enviar el formulario. |
| **2. Chat y soporte al cliente** | Los mensajes aparecen apenas se envían, junto con estados como *"En línea"* o *"Escribiendo..."*. | Hacer peticiones HTTP cada segundo para ver si llegó un mensaje nuevo saturaría el servidor con consultas vacías. |
| **3. Seguimiento de pedidos / delivery** | El usuario ve en pantalla cómo su pedido pasa de *"En preparación"* → *"En camino"* → *"Entregado"* sin recargar. | El cambio de estado lo dispara el comercio o el repartidor desde otro dispositivo; el cliente necesita recibir esa notificación apenas ocurre. |
| **4. Dashboards y monitoreo** | Paneles de control que muestran ventas del día, cotizaciones o métricas de servidores moviéndose en vivo. | Los datos cambian constantemente y la pantalla funciona como un monitor pasivo que refleja el estado actual del sistema. |
| **5. Tableros colaborativos** | Varios usuarios mueven tarjetas (tipo Trello) o editan un mismo espacio de trabajo simultáneamente. | Todos los participantes necesitan ver los movimientos de los demás al instante para no pisar el trabajo ajeno. |

---

## 5. Regla de Oro: ¿Cuándo NO usar Socket.io?

Un error común al aprender esta herramienta es querer reemplazar toda la API REST por WebSockets. La regla para transmitir en clase es simple:

* **Usar HTTP / API REST:** Para operaciones puntuales donde el usuario pide algo y listo (iniciar sesión, cargar su perfil, consultar el historial del mes pasado, subir un archivo).
* **Usar Socket.io:** Únicamente cuando **un cambio producido por un usuario o por el sistema debe reflejarse inmediatamente en la pantalla de otros usuarios** sin que recarguen la página.
