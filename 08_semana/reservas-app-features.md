# Semana 08: qué falta agregar a `reservas-app`

Fuentes: `08_semana/README.md`, `pre-entrega.md`, `zod.md` contra el código actual de `reservas-app/`.
Rutas base actuales: `/api/v1/services` y `/api/v1/bookings` (la consigna dice `/api/...`; se mantiene `/v1`, no es cambio disruptivo).

Leyenda: `[ ]` pendiente · `[x]` hecho

## Estado actual (resumen)

| Requisito de la semana | Estado |
| --- | --- |
| Capas `routes -> controllers -> services -> repositories -> DAO -> models` | Hecho (base sólida) |
| Mongo + Mongoose para services y bookings | Hecho |
| `BookingModel.services = [{ service: ObjectId ref 'Service', quantity }]` | Hecho (`booking.model.js`) |
| Filtros / paginación / orden en `GET /services` | Falta (hoy filtra en memoria con `.filter()` y solo `category`/`available`) |
| Validación con Zod/Joi + middlewares | Falta (no hay `zod` en `package.json`, ni `validators/`, ni `validate.middleware`) |
| `.populate()` en `GET /bookings/:bid` | Falta (no existe `getByIdPopulated`) |
| Índice compuesto ESR en `ServiceModel` | Falta |
| README con ejemplos | Falta (no hay `README.md` dentro de `reservas-app/`) |
| `.env.example` | Parcial (se llama `env.example`, sin punto; lista variables de FS que ya no se usan) |

## Bugs existentes que bloquean la pre-entrega (arreglar primero)

Estos rompen los endpoints actuales con ObjectId. Sin arreglarlos, nada de lo nuevo funciona.

- [ ] `serviceController.getById` / `update`: usan `Number(request.params.id)`. Con ObjectId da `NaN`. Pasar el id como string.
- [ ] `serviceController.delete`: lee `request.params.sid` pero la ruta es `/:id`. Unificar nombres de param (`:sid` en services, `:bid` en bookings, como pide la consigna).
- [ ] `bookController.getById`: mismo `Number(request.params.id)`.
- [ ] `services.service.updateService`: llama `this.servicesRepository.update(...)` dos veces (la primera sin `await`). Dejar una sola.
- [ ] `service.model.js` hook `pre("save")`: typo `this.avaible = false` (debe ser `available`). Además `pre("save")` no corre en `findByIdAndUpdate`.
- [ ] `bookings.mongo.dao.js` `update`: typo `runValitadors` (debe ser `runValidators`), hoy no valida nada.
- [ ] `bookController.create`: responde con `sendSuccess` (200); debería ser `sendCreated` (201).
- [ ] `ApiResponse.UPDATED = 204` pero envía body JSON. 204 no admite body. Usar 200.
- [ ] `bookController.getAll`: lanza `NotFoundError` si la lista está vacía. Una lista vacía debería devolver `200` con `[]`.
- [ ] `bookController`: typo `bookignsService` (consistencia, no bloqueante).

## Bloque 1: Validación preventiva con Zod (30 pts)

Fuente: README concepto 2, Demo 2, Ejercicio 2, `zod.md`.

- [ ] `npm install zod` y fijar versión en `package.json` (`zod.md` avisa: `invalid_type_error` es Zod 3, en Zod 4 se usa `error`). Confirmar versión instalada.
- [ ] Crear `src/validators/services.validator.js` con:
  - [ ] `createServiceSchema` (name min 3, description, duration, price >= 0, category dentro de `allowedCategories`, available boolean). Reusar `allowedCategories` de `config/constants.js`.
  - [ ] `updateServiceSchema` (parcial, al menos un campo, `.strict()` para rechazar campos extra).
  - [ ] `queryServicesSchema` (ver Bloque 2).
  - [ ] `serviceIdParamSchema` (`sid`: ObjectId, regex `^[0-9a-fA-F]{24}$`).
- [ ] Crear `src/validators/bookings.validator.js` con:
  - [ ] `createBookingSchema` (clientName, clientEmail email, date, time entero 0..`bookingMaxDuration`).
  - [ ] `bookingIdParamSchema` (`bid`) y params combinados `bid` + `sid` para `POST /:bid/services/:sid`.
  - [ ] `quantity` opcional entero >= 1 si se decide aceptarlo (Demo 3 y `zod.md` lo reciben).
- [ ] Crear `src/middleware/validate.middleware.js` (nota: la carpeta del proyecto es `middleware`, singular) con `validateBody`, `validateParams`, `validateQuery`.
  - [ ] Express 5: `req.query` es solo lectura. Guardar resultado en `req.validatedQuery`.
  - [ ] Error uniforme `400` con forma `{ status: 'error', message, payload/errors: [{ field, message }] }`, consistente con `errorHandler.js`.
- [ ] Decisión de código de error: `ValidationError` hoy es `422`. La consigna exige `400`. Usar `BadRequestError` (400) en el middleware o cambiar `ValidationError` a 400.
- [ ] Conectar middlewares en las rutas (declarativo, sin lógica en `routes/`):
  - [ ] `POST /services` -> `validateBody(createServiceSchema)`
  - [ ] `PUT /services/:sid` -> `validateParams` + `validateBody(updateServiceSchema)`
  - [ ] `GET /services` -> `validateQuery(queryServicesSchema)`
  - [ ] `GET /services/:sid`, `DELETE /services/:sid` -> `validateParams`
  - [ ] `POST /bookings` -> `validateBody(createBookingSchema)`
  - [ ] `POST /bookings/:bid/services/:sid` -> `validateParams`
  - [ ] `GET /bookings/:bid` -> `validateParams`
- [ ] `baseRouter` hoy cablea `get/post` sin middlewares. Extenderlo para aceptar middlewares por ruta (el comentario del archivo ya anticipa un decorador) o declarar las rutas en cada router.
- [ ] Quitar `ServicesService.validate()` manual (la forma ahora la valida Zod). Dejar en el Service solo reglas de negocio (existe, está disponible).
- [ ] Limpiar `createBooking` (código comentado) y proteger contra `bookingData` vacío: hoy `clientName.trim()` rompe con 500 si falta el campo.

## Bloque 2: Consultas avanzadas en `GET /services` (30 pts)

Fuente: README concepto 1, Demo 1, Ejercicio 3.

- [ ] `queryServicesSchema` con: `category`, `available` (`z.enum(['true','false']).transform(...)`, NO `z.coerce.boolean()`), `page` (default 1), `limit` (default 10, max 100), `sortBy` (enum `price|duration|name`), `order` (`asc|desc`).
- [ ] `ServicesService.getServices`: armar `filter` por lista blanca (nunca pasar `req.query` directo, evita inyección NoSQL `?price[$gt]=0`). Aplicar tope de `limit`.
  - [ ] Mover la lógica de filtro/orden/paginación fuera de rutas (restricción técnica).
  - [ ] Quitar el `.filter()` en memoria actual.
- [ ] `ServicesRepository.getPaginated({ filter, page, limit, sortBy, order })` nuevo.
- [ ] `ServiceMongoDAO.getPaginated`: `find(filter).sort({ [sortBy]: dir, _id: 1 }).skip((page-1)*limit).limit(limit).lean()` + `countDocuments(filter)` en `Promise.all`. Desempate por `_id`.
- [ ] Respuesta con metadatos: `total`, `page`, `limit`, `totalPages`, `hasPrevPage`, `hasNextPage` junto al listado.
- [ ] Decidir: paginación manual (`skip`/`limit`) o `mongoose-paginate-v2` (la consigna deja libre; manual evita dependencia y encaja con el DAO).
- [ ] Índice compuesto ESR en `ServiceModel`: `serviceSchema.index({ category: 1, available: 1, price: 1 })`.
- [ ] Verificar con `.explain('executionStats')` que usa `IXSCAN` (Ejercicio 3).
- [ ] Ajustar cualquier consumidor de `getServices` que espere un array: `viewsController` / `socket.services.js` (vistas Handlebars de semana 7) deben leer `services` de la nueva forma.

## Bloque 3: Relaciones y `populate` en bookings (25 pts)

Fuente: README concepto 3, Demo 3, Ejercicio 3.

- [ ] Modelo ya correcto: `{ service: ObjectId, quantity }` con `ref: "Service"`. No tocar.
- [ ] `BookingsRepository.getByIdPopulated(id)` y `BookingMongoDAO.getByIdPopulated(id)`: `BookingModel.findById(id).populate('services.service').lean()`. Mantener `isValidId`. Mantener el DAO sin `req`/`res`.
- [ ] `BookingsService.getBookingById` usa la versión populada. `GET /bookings/:bid` devuelve cliente, email, fecha, hora, estado y servicios completos.
- [ ] `#normalizeBookings` del DAO hace `String(item.service)`. Con populate `item.service` es un objeto: adaptar la normalización para no convertirlo en `"[object Object]"`.
- [ ] `addServiceToBooking`:
  - [ ] Ya valida que existan reserva y servicio (bien).
  - [ ] Falta validar `service.available` (regla de negocio de `zod.md` sección 5).
  - [ ] Persiste solo `{ service: serviceId, quantity }`. Confirmar que no se guarde el servicio completo.
  - [ ] Hoy envía el objeto `booking` entero a `update`; mandar solo `{ services }` (Demo 3).
- [ ] Opcional (Ejercicio 3): comparar `populate` vs `$lookup` y explicar el N+1.

## Bloque 4 (opcional, no entra en la entrega): Agregaciones

Fuente: README concepto 4, Ejercicio 1 "Query Quest".

- [ ] Pipeline `aggregate` + `$unwind` + `$group` + `$lookup` para ranking de servicios más reservados. Ejercicio de práctica; la pre-entrega no lo exige.

## Bloque 5: Arquitectura, documentación y repo (15 pts)

- [ ] Crear `reservas-app/README.md` con: ejemplos de filtros/paginación/orden (`?category=spa&available=true&page=2&limit=5&sortBy=price&order=desc`), validaciones por endpoint, cómo consultar una reserva con servicios completos, y ejemplos de errores `400`.
- [ ] Renombrar `env.example` a `.env.example`. Dejar solo `PORT`, `NODE_ENV`, `URI_MONGO_DB` (quitar `SERVICES_DB_PATH` / `BOOKINGS_DB_PATH` si ya no hay persistencia por archivos). Sin credenciales reales.
- [ ] `.gitignore`: verificar que `node_modules` y `.env` estén cubiertos (el `.gitignore` visible está en la raíz del repo, confirmar que cubre `reservas-app/`; hoy ignora también `reservas-app-dev`). Correr `git status` antes de subir.
- [ ] Actualizar `scripts/test_happy.sh` y `test_errors.sh` con casos de paginación, `400` de validación y `GET /bookings/:bid` populado.
- [ ] Probar todo en Postman/Insomnia.
- [ ] Revisar que ningún `req`/`res` entre al DAO ni al Service.
- [ ] Entregable: link a repo público de GitHub.

## Orden de trabajo sugerido

1. Bugs existentes (sección arriba). Commit: `fix: ...`
2. Bloque 1 (Zod + middlewares), sin tocar aún queries.
3. Bloque 2 (paginación + índice).
4. Bloque 3 (populate).
5. Bloque 5 (README, `.env.example`, auditoría).

## Puntos abiertos

- Zod vs Joi: la consigna deja libre. Se asume Zod (el material de la semana lo usa).
- `ValidationError` 422 vs 400: la consigna exige 400 para datos inválidos.
- Si `quantity` se acepta en el body de `POST /bookings/:bid/services/:sid` o se mantiene fijo en 1 (hoy fijo en 1).
- La semana 8 marca fuera de alcance las vistas Handlebars/Socket.io, pero siguen consumiendo `servicesService`: revisar que no se rompan al cambiar la forma de respuesta.

---

## CODING TIME

Código para ir pegando a medida que avanza la clase. Rutas relativas a `reservas-app/`. Seguir el orden: cada paso deja la app funcionando.

### Paso 0: Arreglar bugs existentes

```diff
// src/controllers/serviceController.js
-    const serviceId = Number(request.params.id);
+    const serviceId = request.params.sid;          // getById, update y delete
```

```diff
// src/controllers/bookController.js
-    const bookingId = Number(request.params.id);
+    const bookingId = request.params.bid;           // getById

   getAll = async (request, response) => {
     const bookings = await this.bookignsService.getBookings();
-    if (!bookings || bookings.length === 0)
-      throw new NotFoundError("No se encontraron reservas");
     return ApiResponse.sendSuccess(response, bookings, "Reservas obtenidas correctamente");

   create = async (request, response) => {
     const newBooking = await this.bookignsService.createBooking(request.body)
-    return ApiResponse.sendSuccess(response, newBooking, "Reserva creada correctamente")
+    return ApiResponse.sendCreated(response, newBooking, "Reserva creada correctamente")
```

```diff
// src/services/services.service.js  (updateService: una sola llamada)
-    this.servicesRepository.update(id, updatedData);
     return await this.servicesRepository.update(id, updatedData);
```

```diff
// src/models/service.model.js
-        this.avaible = false
+        this.available = false
```

```diff
// src/dao/bookings.mongo.dao.js
-            { new: true, runValitadors: true }
+            { new: true, runValidators: true }
```

```diff
// src/utils/apiResponse.js   (204 no admite body)
-        UPDATED: 204,
+        UPDATED: 200,
```

### Paso 1: Instalar Zod y crear los esquemas

```bash
npm install zod
```

```javascript
// src/validators/common.validator.js
import { z } from 'zod'

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'ID inválido: debe ser un ObjectId de 24 caracteres hexadecimales')
```

```javascript
// src/validators/services.validator.js
import { z } from 'zod'
import allowedCategories from '../config/constants.js'
import { objectIdSchema } from './common.validator.js'

const serviceFields = {
    name: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres'),
    description: z.string().trim().min(1, 'La descripción es obligatoria'),
    duration: z.number().positive('La duración debe ser mayor a 0'),
    price: z.number().min(0, 'El precio no puede ser negativo'),
    category: z.enum(allowedCategories, 'Categoría inválida'),
    available: z.boolean('available debe ser true o false')
}

export const createServiceSchema = z.object(serviceFields).strict()

export const updateServiceSchema = z.object(serviceFields)
    .partial()
    .strict()
    .refine((data) => Object.keys(data).length > 0, 'Debe enviar al menos un campo para actualizar')

export const serviceIdParamSchema = z.object({ sid: objectIdSchema })

export const queryServicesSchema = z.object({
    category: z.enum(allowedCategories).optional(),
    // NO usar z.coerce.boolean(): "false" se convierte en true
    available: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    sortBy: z.enum(['price', 'duration', 'name']).default('price'),
    order: z.enum(['asc', 'desc']).default('asc')
})
```

```javascript
// src/validators/bookings.validator.js
import { z } from 'zod'
import { bookingMaxDuration } from '../config/constants.js'
import { objectIdSchema } from './common.validator.js'

export const createBookingSchema = z.object({
    clientName: z.string().trim().min(1, 'clientName es obligatorio'),
    clientEmail: z.string().trim().email('clientEmail inválido'),
    date: z.coerce.date('date inválida'),
    time: z.number().int().min(0).max(bookingMaxDuration, `time debe estar entre 0 y ${bookingMaxDuration}`)
}).strict()

export const bookingIdParamSchema = z.object({ bid: objectIdSchema })

export const bookingServiceParamsSchema = z.object({ bid: objectIdSchema, sid: objectIdSchema })
```

> Si instalás Zod 3 en vez de 4, el mensaje de tipo inválido se pasa con `{ invalid_type_error: '...' }` en lugar de un string.

### Paso 2: Middleware de validación

Lanza `BadRequestError` (400) para que `errorHandler.js` mantenga el formato uniforme `{ status, message, payload }`.

```javascript
// src/middleware/validate.middleware.js
import { BadRequestError } from '../errors/appErrors.js'

const validate = (source, schema) => (req, res, next) => {
    const result = schema.safeParse(req[source])
    if (!result.success) {
        const error = new BadRequestError(`Datos inválidos en ${source}`)
        error.payload = result.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message
        }))
        throw error
    }
    // Express 5: req.query es de solo lectura
    if (source === 'query') req.validatedQuery = result.data
    else req[source] = result.data
    next()
}

export const validateBody = (schema) => validate('body', schema)
export const validateParams = (schema) => validate('params', schema)
export const validateQuery = (schema) => validate('query', schema)
```

### Paso 3: Conectar middlewares en las rutas

`baseRouter` ahora acepta el nombre del param y middlewares por ruta.

```javascript
// src/routes/baseRouter.js
import { Router } from 'express'

export default function baseRouter(
    controller,
    { param = 'id', getAll = [], getById = [], create = [] } = {},
    router = new Router()
) {
    router
        .get('/', ...getAll, controller.getAll)
        .get(`/:${param}`, ...getById, controller.getById)
        .post('/', ...create, controller.create)

    return router
}
```

```javascript
// src/routes/service.router.js
import baseRouter from './baseRouter.js'
import ServiceController from '../controllers/serviceController.js'
import { servicesService } from '../services/index.js'
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js'
import {
    createServiceSchema, updateServiceSchema, queryServicesSchema, serviceIdParamSchema
} from '../validators/services.validator.js'

const serviceController = new ServiceController(servicesService)

export default baseRouter(serviceController, {
    param: 'sid',
    getAll: [validateQuery(queryServicesSchema)],
    getById: [validateParams(serviceIdParamSchema)],
    create: [validateBody(createServiceSchema)]
})
    .put('/:sid', validateParams(serviceIdParamSchema), validateBody(updateServiceSchema), serviceController.update)
    .delete('/:sid', validateParams(serviceIdParamSchema), serviceController.delete)
```

```javascript
// src/routes/booking.router.js
import baseRouter from '../routes/baseRouter.js'
import BookingController from '../controllers/bookController.js'
import { bookingsService } from '../services/index.js'
import { validateBody, validateParams } from '../middleware/validate.middleware.js'
import {
    createBookingSchema, bookingIdParamSchema, bookingServiceParamsSchema
} from '../validators/bookings.validator.js'

const bookingController = new BookingController(bookingsService)

export default baseRouter(bookingController, {
    param: 'bid',
    getById: [validateParams(bookingIdParamSchema)],
    create: [validateBody(createBookingSchema)]
})
    .post('/:bid/services/:sid', validateParams(bookingServiceParamsSchema), bookingController.addServiceToBooking)
```

Quitar el `validate()` manual de `ServicesService` (y su llamada en `createService` / `updateService`) y el import de `ValidationError` si queda sin uso. Zod valida la forma; el Service queda solo con reglas de negocio.

Simplificar `createBooking` (los datos ya vienen validados):

```javascript
// src/services/bookings.service.js
async createBooking({ clientName, clientEmail, date, time }) {
    return await this.bookingsRepository.create({
        clientName, clientEmail, date, time, status: 'pending', services: []
    })
}
```

### Paso 4: Filtros, paginación y ordenamiento

```javascript
// src/dao/service.mongo.dao.js  (agregar método)
async getPaginated({ filter, page, limit, sortBy, order }) {
    const direction = order === 'desc' ? -1 : 1

    const [docs, totalDocs] = await Promise.all([
        ServiceModel.find(filter)
            .sort({ [sortBy]: direction, _id: 1 })   // _id desempata
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        ServiceModel.countDocuments(filter)
    ])

    const totalPages = Math.max(1, Math.ceil(totalDocs / limit))
    return {
        docs,
        totalDocs,
        page,
        limit,
        totalPages,
        hasPrevPage: page > 1,
        hasNextPage: page < totalPages
    }
}
```

```javascript
// src/repositories/services.repository.js  (agregar método)
async getPaginated(options) {
    return await this.servicesDAO.getPaginated(options)
}
```

```javascript
// src/services/services.service.js
// getServices() sin filtros se mantiene: lo usan las vistas Handlebars y socket.services.js
async getServices() {
    return await this.servicesRepository.getAll()
}

async getPaginated({ category, available, page = 1, limit = 10, sortBy = 'price', order = 'asc' } = {}) {
    const filter = {}                                   // lista blanca: nunca req.query directo
    if (category !== undefined) filter.category = category
    if (available !== undefined) filter.available = available

    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10))
    const safePage = Math.max(1, Number(page) || 1)

    const result = await this.servicesRepository.getPaginated({
        filter, page: safePage, limit: safeLimit, sortBy, order
    })

    return {
        services: result.docs,
        pagination: {
            total: result.totalDocs,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
            hasPrevPage: result.hasPrevPage,
            hasNextPage: result.hasNextPage
        }
    }
}
```

```javascript
// src/controllers/serviceController.js
getAll = async (request, response) => {
    const result = await this.servicesService.getPaginated(request.validatedQuery)
    return ApiResponse.sendSuccess(response, result, "Servicios obtenidos correctamente")
}
```

Índice compuesto ESR (Equality, Sort, Range) en el modelo:

```javascript
// src/models/service.model.js  (antes del export)
serviceSchema.index({ category: 1, available: 1, price: 1 })
```

Verificar que el índice se usa (en `mongosh`):

```javascript
db.services.find({ category: 'spa', available: true }).sort({ price: 1, _id: 1 }).explain('executionStats')
// winningPlan debe mostrar IXSCAN, y totalDocsExamined cercano a nReturned
```

### Paso 5: Referencias y `populate` en bookings

```javascript
// src/dao/bookings.mongo.dao.js  (agregar método y ajustar normalización)
#normalizeBookings(doc) {
    const normalized = normalizeDoc(doc)
    if (!normalized) return null

    return {
        ...normalized,
        services: (normalized.services ?? []).map((item) => ({
            ...item,
            // sin populate: ObjectId -> string. Con populate: objeto del servicio normalizado
            service: item.service?._id ? normalizeDoc(item.service) : String(item.service)
        }))
    }
}

async getByIdPopulated(id) {
    if (!isValidId(id)) return null
    const doc = await BookingModel.findById(id).populate('services.service').lean()
    return this.#normalizeBookings(doc)
}
```

```javascript
// src/repositories/bookings.repository.js  (agregar método)
async getByIdPopulated(id) {
    return await this.bookingsDAO.getByIdPopulated(id)
}
```

```javascript
// src/services/bookings.service.js
import { BadRequestError, NotFoundError } from '../errors/appErrors.js'

async getBookingById(id) {
    return await this.bookingsRepository.getByIdPopulated(id)   // el controller ya lanza 404 si es null
}

async addServiceToBooking(bookingId, serviceId, quantity = 1) {
    const booking = await this.bookingsRepository.getById(bookingId)   // sin populate: strings
    if (!booking) throw new NotFoundError('Reserva no encontrada')

    const service = await this.servicesRepository.getById(serviceId)
    if (!service) throw new NotFoundError('Servicio no encontrado')
    if (!service.available) throw new BadRequestError('El servicio no está disponible')

    const services = booking.services.map((item) => ({ ...item }))
    const existing = services.find((item) => item.service === serviceId)

    if (existing) existing.quantity += quantity
    else services.push({ service: serviceId, quantity })       // solo la referencia, nunca el objeto completo

    // se envía solo { services }, no la reserva entera
    return await this.bookingsRepository.update(bookingId, { services })
}
```

Probar:

```bash
# reserva con servicios completos
http GET :3000/api/v1/bookings/<bid>
# respuesta esperada: payload.services[0].service = { name, price, category, ... }
```

### Paso 6: `.env.example`, README y auditoría

```bash
git mv env.example .env.example 2>/dev/null || mv env.example .env.example
```

```dotenv
# .env.example
PORT=3000
NODE_ENV=development
URI_MONGO_DB=mongodb://127.0.0.1:27017/reservas
```

Casos para `scripts/test_errors.sh` (todos deben dar 400):

```bash
http GET  :3000/api/v1/services limit==1000                       # supera el tope
http GET  :3000/api/v1/services available==maybe                  # enum inválido
http GET  :3000/api/v1/services 'price[$gt]'==0                   # intento de inyección NoSQL (clave desconocida: ignorada, no llega a Mongo)
http GET  :3000/api/v1/services/123                               # ObjectId inválido
http POST :3000/api/v1/services name=ab                           # faltan campos y nombre corto
http PUT  :3000/api/v1/services/<sid>                             # body vacío
http POST :3000/api/v1/bookings clientName=Ana clientEmail=nope   # email inválido
http POST :3000/api/v1/bookings/123/services/456                  # ids inválidos
```

Casos felices:

```bash
http GET :3000/api/v1/services category==spa available==true page==1 limit==5 sortBy==price order==desc
http POST :3000/api/v1/bookings clientName=Ana clientEmail=ana@mail.com date=2026-12-01 time:=600
http POST :3000/api/v1/bookings/<bid>/services/<sid>
http GET :3000/api/v1/bookings/<bid>
```

Estructura mínima del `README.md` a escribir:

```markdown
# Reservas App
## Instalación y variables de entorno
## Consultar servicios: filtros, paginación y orden
  - tabla de query params (defaults y límites) + ejemplo de respuesta con `pagination`
## Validaciones por endpoint
  - tabla: endpoint -> esquema -> ejemplo de error 400
## Consultar una reserva con sus servicios completos (populate)
## Arquitectura en capas
```

Auditoría final:

```bash
git status                       # .env y node_modules NO deben aparecer
git ls-files | grep -E "\.env$|node_modules"   # debe quedar vacío
```

> Nota: `ValidationError` (422) queda sin uso en `ServicesService` tras el Paso 3. Si no lo usás en otro lado, podés borrarlo o dejarlo para reglas de negocio futuras.
