# Material de PreEntrega

## 1. Consigna y Objetivo

* **Actividad:** Vistas con Handlebars y comunicación en tiempo real con Socket.io (**Sistema Backend de Turnos y Reservas**).
* **Objetivo:** Incorporar una capa visual server-side utilizando **Handlebars** y al menos una funcionalidad en tiempo real con **Socket.io**, manteniendo la plena coexistencia sin sustituir la API REST existente.

---

## 2. Estructura Obligatoria del Repositorio Público de GitHub

```bash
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



