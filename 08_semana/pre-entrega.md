# PreEntrega

## Consigna y objetivo

Profesionalizar los endpoints principales del **Sistema Backend de Turnos y Reservas** incorporando consultas avanzadas (filtros, paginación y ordenamiento) en el listado de servicios, validación preventiva de datos con Zod o Joi, y consulta de reservas con información completa de los servicios asociados mediante `populate`. El objetivo es que la API sea flexible al consultar, segura frente a entradas malformadas y clara al exponer relaciones entre colecciones, respetando la arquitectura en capas.

## Requisitos funcionales y restricciones técnicas

### Requisitos funcionales

1. **Consultas avanzadas en `GET /api/services`:**
* Aceptar los query params: `category`, `available`, `page`, `limit`, `sortBy` y `order`.
* Retornar el listado de servicios filtrados/ordenados junto con los metadatos de paginación: total de resultados, página actual, límite, total de páginas, `hasPrevPage` y `hasNextPage`.


2. **Validación preventiva con Zod o Joi:**
* Aplicar esquemas de validación en los endpoints de: crear servicio (`POST /api/services`), actualizar servicio (`PUT /api/services/:sid`), crear reserva (`POST /api/bookings`) y agregar servicio a reserva (`POST /api/bookings/:bid/services/:sid`).
* Responder con código HTTP `400` y un mensaje claro ante datos inválidos antes de llegar a MongoDB.


3. **Modelo de reservas y relaciones con `populate`:**
* Almacenar los servicios dentro de la reserva únicamente como referencias `{ service: ObjectId, quantity: Number }`, nunca como objetos completos.
* Utilizar `.populate()` en `GET /api/bookings/:bid` para devolver los datos completos de cada servicio asociado junto con los datos de la reserva (cliente, email, fecha, hora, estado).


4. **Continuidad de contratos:**
* Mantener operativos todos los endpoints existentes de `services` y `bookings` sin cambios disruptivos de comportamiento.


### Restricciones técnicas

* Aplicar las validaciones como middlewares o en una capa dedicada, sin mezclarlas en `routes/` ni depender únicamente de los modelos de Mongoose.
* No ubicar lógica de armado de filtros, paginación u ordenamiento directamente en los archivos de rutas.
* No persistir el objeto completo del servicio dentro de la reserva; `populate` se usa exclusivamente al consultar.
* Conservar la arquitectura en capas (`routes -> controllers -> services -> repositories -> DAO -> models`) sin mezclar `req`/`res` en el DAO.



## Entregables y formato de entrega

* **Formato de entrega:** Link a un repositorio público de GitHub.
* Código fuente completo con arquitectura en capas, middlewares/esquemas de validación (Zod o Joi), consultas paginadas en servicios y `.populate()` en reservas.
* Archivo `README.md` documentando: ejemplos de uso de filtros, paginación y ordenamiento; validaciones aplicadas en cada endpoint; y cómo consultar una reserva con sus servicios completos.
* Archivos `.env.example` y `.gitignore` correctamente configurados.


* **Exclusiones estrictas:** No subir `node_modules`, archivo `.env` ni credenciales reales de MongoDB Atlas.
* **Rúbrica oficial con puntajes:** `[No consta]` en las fuentes; se propone una distribución de evaluación sobre 100 puntos en la siguiente tabla `[Derivado]`.


## Pasos sugeridos para resolverla

[Derivado]

1. **Configurar la capa de validación:** Instalar `zod` (o `joi`), crear `src/validators/` con los esquemas de `services` y `bookings` (incluyendo validación de `ObjectId` en `params` y coerción segura en `query`) y construir los middlewares reutilizables en `src/middlewares/validate.middleware.js`.
2. **Blindar las rutas de escritura y lectura:** Conectar los middlewares de validación en `POST /api/services`, `PUT /api/services/:sid`, `POST /api/bookings`, `POST /api/bookings/:bid/services/:sid` y `GET /api/services`, verificando respuestas uniformes con estado `400`.
3. **Implementar filtros, ordenamiento y paginación en Services:** Armar el filtro por lista blanca en `ServicesService`, aplicar tope máximo a `limit` y ejecutar en `ServicesMongoDAO` la consulta con `.sort({ [sortBy]: direction, _id: 1 })`, `.skip()`, `.limit()`, `.lean()` y `countDocuments(filter)` en paralelo.
4. **Verificar referencias e índices en Models y Populate en Bookings:** Confirmar `ref: 'Service'` en `BookingModel`, definir el índice compuesto ESR `{ category: 1, available: 1, price: 1 }` en `ServiceModel`, validar existencia del servicio en `BookingsService` antes de asociar y encadenar `.populate('services.service')` en `getByIdPopulated`.
5. **Documentar y auditar el repositorio:** Probar todos los endpoints en Postman/Insomnia, documentar los ejemplos en `README.md` y verificar con `git status` que `.env` y `node_modules` queden excluidos.



