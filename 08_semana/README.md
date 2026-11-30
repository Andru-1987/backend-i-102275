# Consultas Avanzadas, Validaciones y Populate.

# Contenido o Material de Clase

### Sesión 1: Práctica de Consultas Avanzadas, Validación y Populate

1. **[Derivado] Apertura y diagnóstico de rendimiento (20 min):** Análisis del impacto en latencia y memoria cuando una API devuelve colecciones enteras sin índices ni paginación, y presentación del ciclo `IXSCAN` vs `COLLSCAN`.


2. **[Derivado] Exposición guiada: Agregaciones, validación Fail-Fast y relaciones (40 min):** Recorrido por pipelines (`$match`, `$unwind`, `$group`, `$lookup`), defensa en profundidad con Zod/Joi en middlewares y diferencia entre `.populate()` y `$lookup`.


3. **Actividad 1 — Query Quest: El Desafío de Optimización (30 min):** El docente presenta 3 consultas ineficientes que superan los 500 ms sobre un dataset grande; cada estudiante las reescribe usando pipelines de agregación (`$match`, `$group`, `$sort`) y contrasta las métricas con `.explain('executionStats')`.


4. **Actividad 2 — Detección de Errores: Blindando el Backend (30 min):** Trabajo en grupos de 3 con un líder técnico por sala sobre un código con 5 bugs de validación (datos nulos, coerción errónea, tipos incorrectos) y referencias en `populate` (IDs inexistentes o `ref` mal configurado), cerrando con análisis de impacto en producción.


5. **[Derivado] Síntesis y conexión con la pre-entrega (30 min):** Puesta en común de soluciones, revisión del antipatrón N+1 y despeje de dudas arquitectónicas antes de la segunda sesión.



### Sesión 2: Consultas Avanzadas y Robustez en el Backend (150 min)

1. **[Derivado] Apertura y mapa de capas (20 min):** Revisión de la distribución de responsabilidades entre `routes`, `middlewares`, `controllers`, `services`, `repositories`, `DAO` y `models` en el Sistema Backend de Turnos y Reservas.


2. **Actividad 1 — Live Coding: Del Caos al Orden — Filtros y Paginación (35 min):** Refactorización en vivo de un endpoint `GET /api/services` que devuelve todos los documentos sin control, sumando lista blanca de filtros, casting seguro de booleanos/números, tope de `limit`, desempate por `_id` y metadatos de paginación.


3. **Actividad 2 — Desafío de Validación: Blindando el Endpoint (40 min):** En grupos pequeños, los estudiantes reciben un payload JSON malformado y escriben un esquema con Zod o Joi para validar una reserva (formato de fecha, email, `ObjectId` válido, cantidad positiva), integrándolo como middleware reutilizable.


4. **[Derivado] Taller de integración con Populate y Q&A de Pre-Entrega (55 min):** Demostración paso a paso de `GET /api/bookings/:bid` con `.populate()` y `.lean()`, más resolución en vivo de errores frecuentes en los repositorios de los estudiantes.



## Demostraciones paso a paso

### Demostración 1: Refactorizando `GET /api/services` con filtros seguros, paginación y ordenamiento

Veamos cómo fluye la petición desde el middleware de query params hasta el DAO sin contaminar `routes/` ni permitir inyección NoSQL:

1. **En el Middleware (`validate.middleware.js`):** Validamos y casteamos los query params con Zod, almacenando el resultado limpio en `req.validatedQuery` para respetar el getter de solo lectura de Express 5.
2. **En el Service (`services.service.js`):** Construimos el objeto `filter` mediante lista blanca, aplicamos el tope máximo de `limit` (100) y delegamos al repositorio.
3. **En el DAO (`services.mongo.dao.js`):** Ejecutamos en paralelo `find().sort({ [sortBy]: dir, _id: 1 }).skip().limit().lean()` y `countDocuments(filter)`.

```javascript
// src/validators/services.validator.js
import { z } from 'zod';

export const queryServicesSchema = z.object({
  category: z.string().trim().min(1).optional(),
  available: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sortBy: z.enum(['price', 'duration', 'name']).default('price'),
  order: z.enum(['asc', 'desc']).default('asc')
});

// src/middlewares/validate.middleware.js
export const validateQuery = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Parametros de consulta invalidos',
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message
      }))
    });
  }
  req.validatedQuery = result.data;
  next();
};

```

```javascript
// src/services/services.service.js
export class ServicesService {
  constructor(servicesRepository) {
    this.servicesRepository = servicesRepository;
  }

  async getServices({ category, available, page = 1, limit = 10, sortBy = 'price', order = 'asc' }) {
    const filter = {};

    if (category !== undefined) {
      filter.category = category;
    }

    if (available !== undefined) {
      filter.available = available;
    }

    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const safePage = Math.max(1, Number(page) || 1);

    const paginated = await this.servicesRepository.getPaginated({
      filter,
      page: safePage,
      limit: safeLimit,
      sortBy,
      order
    });

    return {
      services: paginated.docs,
      pagination: {
        total: paginated.totalDocs,
        page: paginated.page,
        limit: paginated.limit,
        totalPages: paginated.totalPages,
        hasPrevPage: paginated.hasPrevPage,
        hasNextPage: paginated.hasNextPage
      }
    };
  }
}

```

### Demostración 2: Middleware de validación de params y body en las rutas

Conectamos los validadores de `ObjectId` y `body` directamente en `services.router.js`, manteniendo el router declarativo y libre de lógica de negocio:

```javascript
// src/routes/services.router.js
import { Router } from 'express';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware.js';
import {
  createServiceSchema,
  updateServiceSchema,
  queryServicesSchema,
  serviceIdParamSchema
} from '../validators/services.validator.js';
import { servicesController } from '../controllers/services.controller.js';

const router = Router();

router.get('/', validateQuery(queryServicesSchema), servicesController.getServices);
router.get('/:sid', validateParams(serviceIdParamSchema), servicesController.getServiceById);
router.post('/', validateBody(createServiceSchema), servicesController.createService);
router.put(
  '/:sid',
  validateParams(serviceIdParamSchema),
  validateBody(updateServiceSchema),
  servicesController.updateService
);
router.delete('/:sid', validateParams(serviceIdParamSchema), servicesController.deleteService);

export default router;

```

### Demostración 3: Asociar servicios por ObjectId y consultarlos con Populate

Antes de guardar la referencia `{ service: serviceId, quantity }`, el Service verifica que tanto la reserva como el servicio existan para evitar referencias huérfanas; luego `GET /api/bookings/:bid` resuelve los detalles con `.populate()`:

```javascript
// src/services/bookings.service.js
export class BookingsService {
  constructor(bookingsRepository, servicesRepository) {
    this.bookingsRepository = bookingsRepository;
    this.servicesRepository = servicesRepository;
  }

  async addServiceToBooking(bookingId, serviceId, quantity = 1) {
    const booking = await this.bookingsRepository.getById(bookingId);
    if (!booking) {
      throw new Error('BOOKING_NOT_FOUND');
    }

    const service = await this.servicesRepository.getById(serviceId);
    if (!service) {
      throw new Error('SERVICE_NOT_FOUND');
    }

    const existingItem = booking.services.find(
      (item) => item.service.toString() === serviceId
    );

    if (existingItem) {
      existingItem.quantity += Number(quantity);
    } else {
      booking.services.push({ service: serviceId, quantity: Number(quantity) });
    }

    return await this.bookingsRepository.update(bookingId, { services: booking.services });
  }

  async getBookingById(bookingId) {
    const booking = await this.bookingsRepository.getByIdPopulated(bookingId);
    if (!booking) {
      throw new Error('BOOKING_NOT_FOUND');
    }
    return booking;
  }
}

```

## Ejercicios guiados con resolución

### Ejercicio 1: Query Quest — Ranking de servicios más reservados con Aggregation Pipeline

**Enunciado:** `[Derivado]` Escribir un pipeline de agregación sobre `BookingModel` que descomponga el array `services`, sume la cantidad total reservada por cada servicio (`$sum: '$services.quantity'`), ordene de mayor a menor demanda, limite a los 5 principales y cruce los datos completos desde la colección `services` con `$lookup` sin ejecutar consultas N+1 en Node.js.

**Resolución:**

```javascript
// [Derivado] Pipeline de agregacion en MongoDB para evitar el problema N+1 en reportes
export const getTopServicesReport = async (BookingModel) => {
  return await BookingModel.aggregate([
    // Descompone el array services en un documento por cada item reservado
    { $unwind: '$services' },
    // Agrupa por ObjectId de servicio y acumula las cantidades solicitadas
    {
      $group: {
        _id: '$services.service',
        totalQuantity: { $sum: '$services.quantity' },
        bookingsCount: { $sum: 1 }
      }
    },
    // Ordena por demanda descendente y limita al top 5
    { $sort: { totalQuantity: -1, _id: 1 } },
    { $limit: 5 },
    // Une con la coleccion services directamente en el servidor de base de datos
    {
      $lookup: {
        from: 'services',
        localField: '_id',
        foreignField: '_id',
        as: 'serviceDetails'
      }
    },
    { $unwind: '$serviceDetails' },
    {
      $project: {
        _id: 0,
        serviceId: '$_id',
        name: '$serviceDetails.name',
        category: '$serviceDetails.category',
        totalQuantity: 1,
        bookingsCount: 1
      }
    }
  ]);
};

```

### Ejercicio 2: Blindando los endpoints de Reservas con Zod

**Enunciado:** `[Derivado]` Crear los esquemas de validación con Zod para `POST /api/bookings`, `POST /api/bookings/:bid/services/:sid` y la validación de parámetros `:bid` y `:sid`, asegurando el formato estricto de `ObjectId` de 24 caracteres hexadecimales, fecha `YYYY-MM-DD` y hora `HH:MM`.

**Resolución:**

```javascript
// [Derivado] src/validators/bookings.validator.js
import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;

export const bookingIdParamSchema = z.object({
  bid: z.string().regex(objectIdRegex, 'El ID de la reserva no es un ObjectId valido')
});

export const bookingAndServiceParamSchema = z.object({
  bid: z.string().regex(objectIdRegex, 'El ID de la reserva no es un ObjectId valido'),
  sid: z.string().regex(objectIdRegex, 'El ID del servicio no es un ObjectId valido')
});

export const createBookingSchema = z.object({
  clientName: z.string().trim().min(2, 'El nombre del cliente es obligatorio'),
  clientEmail: z.string().email('El email del cliente no tiene un formato valido'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato YYYY-MM-DD'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'La hora debe tener formato HH:MM'),
  status: z.enum(['pending', 'confirmed', 'cancelled']).optional().default('pending'),
  services: z
    .array(
      z.object({
        service: z.string().regex(objectIdRegex, 'ObjectId de servicio invalido'),
        quantity: z.number().int().positive('La cantidad debe ser al menos 1').default(1)
      })
    )
    .optional()
    .default([])
});

export const addServiceToBookingSchema = z.object({
  quantity: z.number().int().positive('La cantidad debe ser mayor a 0').optional().default(1)
});

```

### Ejercicio 3: Forensics de Populate, Índices ESR y `explain()`

**Enunciado:** `[Derivado]` Corregir un modelo de reservas donde `GET /api/bookings/:bid` devuelve `services: [{ service: null }]` a pesar de existir el servicio, y definir el índice compuesto óptimo según la regla ESR para acelerar consultas frecuentes filtradas por `category` y `available` y ordenadas por `price`.

**Resolución:**

```javascript
// [Derivado] Correccion de ref en BookingSchema e indice ESR en ServiceSchema
import mongoose from 'mongoose';

// 1. Indice compuesto siguiendo Equality (category, available) -> Sort (price)
const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, required: true },
    duration: { type: Number, required: true },
    price: { type: Number, required: true },
    category: { type: String, required: true },
    available: { type: Boolean, default: true }
  },
  { timestamps: true }
);

serviceSchema.index({ category: 1, available: 1, price: 1 });

// 2. El valor de ref debe coincidir exactamente con el nombre del modelo ('Service')
const bookingSchema = new mongoose.Schema(
  {
    clientName: { type: String, required: true },
    clientEmail: { type: String, required: true },
    date: { type: String, required: true },
    time: { type: String, required: true },
    status: { type: String, default: 'pending' },
    services: [
      {
        service: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Service',
          required: true
        },
        quantity: { type: Number, default: 1, min: 1 }
      }
    ]
  },
  { timestamps: true }
);

export const ServiceModel = mongoose.model('Service', serviceSchema);
export const BookingModel = mongoose.model('Booking', bookingSchema);

```

## Preguntas para la audiencia y puntos de verificación

[Derivado]

* **Verificación 1 (Coerción y Express 5):** Si un cliente consulta `GET /api/services?available=false`, ¿por qué falla `z.coerce.boolean()` y en qué propiedad de `req` conviene guardar el objeto validado en Express 5?
* **Verificación 2 (Seguridad y rendimiento en consultas):** ¿Qué riesgo de seguridad implica pasar `req.query` directo a `ServiceModel.find(req.query)` y qué problema ocurre al paginar si ordenamos por `price` sin agregar `_id` como desempate?
* **Verificación 3 (Índices ESR):** Si una consulta filtra por `category` y `available` y ordena por `price`, ¿en qué orden deben declararse los campos en el índice compuesto para lograr un `IXSCAN` sin ordenamiento en memoria?
* **Verificación 4 (Funcionamiento interno de `populate`):** ¿Cuántas consultas envía Mongoose a MongoDB al ejecutar `BookingModel.findById(bid).populate('services.service')` y qué ocurre si uno de los servicios referenciados fue eliminado previamente de la colección `services`?

## Recursos de apoyo

* Lectura teórica del módulo: *Filtros, paginación y ordenamiento en MongoDB*.


* Actividad práctica de validación: *Validación de datos con Zod o Joi*.


* Consigna oficial de pre-entrega: *Consultas avanzadas, validación y relaciones con populate*.


* Podcast de recapitulación: *Consultas Avanzadas, Validación y Populate - PODCAST*.


* Evaluación del módulo: *Consultas Avanzadas, Validación y Populate - QUIZ*.


* Material ampliado del curso: *Repositorio de contenidos* y *Cuestionario de tarea #FindTheBug*.


* Herramientas de entorno y prueba mencionadas en clase: Node.js, MongoDB (local o Atlas), MongoDB Compass y cliente HTTP (Postman, Insomnia o Thunder Client).


