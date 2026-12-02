# Semana 08: qué falta agregar a `reservas-app`

Fuentes: `08_semana/README.md`, `pre-entrega.md`, `zod.md` contra el código actual de `reservas-app/`.
Rutas base actuales: `/api/v1/services` y `/api/v1/bookings` (la consigna dice `/api/...`; se mantiene `/v1`, no es cambio disruptivo).

## Estado actual (resumen)

| Requisito de la semana | Estado |
| --- | --- |
| Filtros / paginación / orden en `GET /services` | Falta (hoy filtra en memoria con `.filter()` y solo `category`/`available`) |
| Validación con Zod/Joi + middlewares | Falta (no hay `zod` en `package.json`, ni `validators/`, ni `validate.middleware`) |
| `.populate()` en `GET /bookings/:bid` | Falta (no existe `getByIdPopulated`) |
| Índice compuesto ESR en `ServiceModel` | Falta |
| Agregación: ranking de servicios (opcional) | Falta |
| README con ejemplos | Falta (no hay `README.md` dentro de `reservas-app/`) |
| `.env.example` | Parcial (se llama `env.example`, sin punto; lista variables de FS que ya no se usan) |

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

Uso: reportes sobre `bookings` + `services` resueltos en MongoDB, sin traer registros a Node.js.

- [ ] Ranking de demanda: `GET /api/v1/bookings/stats/top-services?limit=N`.
- [ ] Pipeline: `$match` (excluye `cancelled`) + `$unwind` + `$group` + `$sort` + `$limit` + `$lookup` + `$project`.
- [ ] Validar `limit` con Zod (1 a 20, default 5) vía `validateQuery`.
- [ ] La ruta `/stats/top-services` debe registrarse ANTES de `/:bid`. Si no, `bookingIdParamSchema` la rechaza con 400 ("stats" no es ObjectId).
- [ ] Opcional: métricas de ingresos por categoría (`$multiply` de `quantity` por `price` actual, agrupado por `category`).

## Orden de trabajo sugerido

2. Bloque 1 (Zod + middlewares), sin tocar aún queries.
3. Bloque 2 (paginación + índice).
4. Bloque 3 (populate).
5. Bloque 5 (README, `.env.example`, auditoría).
6. Bloque 4 (opcional, agregaciones), después de Zod y populate.

---

## CODING TIME

Código para ir pegando a medida que avanza la clase. Rutas relativas a `reservas-app/`. Seguir el orden: cada paso deja la app funcionando.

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

### Paso 6: Agregación, ranking de servicios más reservados (opcional)

```javascript
// src/validators/bookings.validator.js  (agregar)
export const topServicesQuerySchema = z.object({
    limit: z.coerce
        .number('limit debe ser un número')
        .int('limit debe ser un entero')
        .min(1, 'limit debe ser al menos 1')
        .max(20, 'limit no puede superar 20')
        .default(5)
})
```

```javascript
// src/dao/bookings.mongo.dao.js  (agregar método)
async getTopBookedServices(limit = 5) {
    return await BookingModel.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $unwind: '$services' },
        {
            $group: {
                _id: '$services.service',
                totalQuantity: { $sum: '$services.quantity' },
                bookingsCount: { $sum: 1 }
            }
        },
        { $sort: { totalQuantity: -1, bookingsCount: -1, _id: 1 } },   // _id desempata
        { $limit: limit },
        {
            $lookup: {
                from: 'services',
                localField: '_id',
                foreignField: '_id',
                as: 'serviceInfo'
            }
        },
        { $unwind: '$serviceInfo' },
        {
            $project: {
                _id: 0,
                serviceId: { $toString: '$_id' },
                name: '$serviceInfo.name',
                category: '$serviceInfo.category',
                totalQuantity: 1,
                bookingsCount: 1
            }
        }
    ])
}
```

```javascript
// src/repositories/bookings.repository.js  (agregar método)
async getTopBookedServices(limit) {
    return await this.bookingsDAO.getTopBookedServices(limit)
}
```

```javascript
// src/services/bookings.service.js  (agregar método)
async getTopBookedServices(limit = 5) {
    const safeLimit = Math.min(20, Math.max(1, Number(limit) || 5))
    return await this.bookingsRepository.getTopBookedServices(safeLimit)
}
```

```javascript
// src/controllers/bookController.js  (agregar método)
getTopServices = async (request, response) => {
    const topServices = await this.bookingsService.getTopBookedServices(request.validatedQuery.limit)
    return ApiResponse.sendSuccess(response, topServices, 'Ranking de servicios obtenido')
}
```

`baseRouter` registra `/:bid` internamente, así que la ruta de stats se define en un router previo que se pasa como tercer argumento (ya lo soporta). Reemplazar `booking.router.js` del Paso 3 por:

```javascript
// src/routes/booking.router.js
import { Router } from 'express'
import baseRouter from '../routes/baseRouter.js'
import BookingController from '../controllers/bookController.js'
import { bookingsService } from '../services/index.js'
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js'
import {
    createBookingSchema, bookingIdParamSchema, bookingServiceParamsSchema, topServicesQuerySchema
} from '../validators/bookings.validator.js'

const bookingController = new BookingController(bookingsService)

const router = new Router()
router.get('/stats/top-services', validateQuery(topServicesQuerySchema), bookingController.getTopServices)  // antes de /:bid

export default baseRouter(bookingController, {
    param: 'bid',
    getById: [validateParams(bookingIdParamSchema)],
    create: [validateBody(createBookingSchema)]
}, router)
    .post('/:bid/services/:sid', validateParams(bookingServiceParamsSchema), bookingController.addServiceToBooking)
```

Consumo:

```http
GET /api/v1/bookings/stats/top-services?limit=2
```

Respuesta (con los datos de `seed.js`):

```json
{
  "status": "success",
  "message": "Ranking de servicios obtenido",
  "payload": [
    { "serviceId": "674c1a2b3c4d5e6f7a8b9c01", "name": "Masaje descontracturante", "category": "masajes", "totalQuantity": 3, "bookingsCount": 2 },
    { "serviceId": "674c1a2b3c4d5e6f7a8b9c02", "name": "Corte y styling", "category": "peluqueria", "totalQuantity": 2, "bookingsCount": 1 }
  ]
}
```

Notas:
- `$toString` en `serviceId` devuelve string, consistente con el resto de la API (el DAO normaliza ids a string).
- `$unwind` sobre `serviceInfo` descarta servicios borrados; es el comportamiento esperado para un ranking.
- Si `limit` es inválido, responde 400 con `payload` por campo, igual que el resto de validaciones.
