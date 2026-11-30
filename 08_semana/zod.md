# Validación de datos con Zod en una API REST con Express

## Qué es y para qué sirve

Zod es una librería que permite describir de forma declarativa la forma esperada de un dato (tipos, obligatoriedad, formatos, rangos) y comprobar si los datos entrantes la cumplen.

En una API actúa como un portero en la entrada, bajo el principio **Fail-Fast**: si un campo falta, tiene el tipo equivocado o está fuera de rango, la petición se rechaza de inmediato con un `400`, sin ejecutar lógica de negocio ni tocar MongoDB. Además reemplaza los `if` manuales repetidos por esquemas centralizados y reutilizables.

## Flujo de una petición

1. El cliente envía datos en `req.body`.
2. El middleware `validateBody(schema)` intercepta la petición antes del controlador.
3. Compara `req.body` contra el esquema.
4. Si no cumple, responde `400` con un mensaje descriptivo y el flujo termina.
5. Si cumple, llama a `next()` y el controlador recibe datos ya limpios.

## 1. Esquemas de servicios

Cada propiedad declara su tipo y sus reglas. Los mensajes de error se definen junto a la regla.

```javascript
// src/validators/services.validator.js
import { z } from 'zod';

export const createServiceSchema = z.object({
  name: z.string().trim().min(1, 'El nombre del servicio es obligatorio'),
  description: z.string().trim().min(1, 'La descripción es obligatoria'),
  duration: z
    .number({ invalid_type_error: 'La duración debe ser numérica' })
    .positive('La duración debe ser mayor a 0'),
  price: z
    .number({ invalid_type_error: 'El precio debe ser numérico' })
    .nonnegative('El precio no puede ser negativo'),
  category: z.string().trim().min(1, 'La categoría es obligatoria'),
  available: z.boolean().optional().default(true)
});

// .partial() vuelve opcionales todos los campos: útil para actualizaciones parciales
export const updateServiceSchema = createServiceSchema.partial();
```

Puntos clave:
- `.trim()` elimina espacios antes de validar, así `"   "` no pasa como nombre.
- `.optional().default(true)` significa que si `available` no se envía, se completa con `true`.
- `.partial()` evita duplicar el esquema para el `PUT`.

Aclaración: `.partial()` mantiene los `default`. Si en una actualización no se envía `available`, Zod lo completaría con `true` y podría pisar el valor guardado. Si eso es un problema, definí el esquema de actualización sin defaults.

## 2. Middleware reutilizable

Una única función de orden superior sirve para validar cualquier endpoint:

```javascript
// src/middlewares/validate.middleware.js
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      status: 'error',
      message: 'Datos de entrada inválidos',
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message
      }))
    });
  }

  req.body = result.data;
  next();
};
```

Claves:
- `safeParse` no lanza excepciones: devuelve `{ success, data }` o `{ success, error }`.
- `issue.path` indica el campo con error; en objetos anidados queda como `services.0.service`.
- `req.body = result.data` reemplaza el body por la versión saneada: defaults aplicados y claves no declaradas descartadas.
- La estructura de error debe ser la misma en toda la API.

## 3. Integración en el router

El middleware se encadena en la ruta, antes del controlador:

```javascript
// src/routes/services.router.js
import { Router } from 'express';
import { validateBody } from '../middlewares/validate.middleware.js';
import { createServiceSchema, updateServiceSchema } from '../validators/services.validator.js';
import { servicesController } from '../controllers/services.controller.js';

const router = Router();

router.post('/', validateBody(createServiceSchema), servicesController.createService);
router.put('/:sid', validateBody(updateServiceSchema), servicesController.updateService);

export default router;
```

Las rutas solo declaran qué esquema usar. Los esquemas viven en `validators/`, no en las rutas ni en los controladores.

## 4. Esquemas de reservas y validación de `ObjectId`

Un `ObjectId` de MongoDB es un string hexadecimal de 24 caracteres. Zod valida ese formato con una expresión regular:

```javascript
// src/validators/bookings.validator.js
import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createBookingSchema = z.object({
  clientName: z.string().trim().min(2, 'El nombre del cliente es obligatorio'),
  clientEmail: z.string().email('El formato de email no es válido'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato YYYY-MM-DD'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'La hora debe tener formato HH:MM'),
  status: z.enum(['pending', 'confirmed', 'cancelled']).optional().default('pending'),
  services: z
    .array(
      z.object({
        service: z.string().regex(objectIdRegex, 'El ID del servicio debe ser un ObjectId válido'),
        quantity: z.number().int().positive('La cantidad debe ser mayor a 0').default(1)
      })
    )
    .optional()
    .default([])
});

// POST /api/bookings/:bid/services/:sid
export const addServiceToBookingSchema = z.object({
  quantity: z.number().int().positive('La cantidad debe ser al menos 1').optional().default(1)
});
```

Claves:
- `z.enum([...])` restringe `status` a valores permitidos.
- `z.array(z.object({...}))` valida cada elemento de la lista.
- Los IDs de `req.params` (`:bid`, `:sid`) también deben validarse, con un `validateParams` análogo, porque este esquema solo cubre el body.
- Validar el formato evita que un ID como `"abc"` llegue a Mongoose y provoque un `CastError`.

## 5. Forma del dato vs. reglas de negocio

| Zod (middleware) | Service |
|---|---|
| Valida la **forma**: tipos, formatos, rangos | Valida las **reglas del negocio** |
| No consulta la base de datos | Consulta la base de datos |
| Ej.: el ID tiene 24 caracteres hex | Ej.: el servicio existe y está disponible |

```javascript
// src/services/bookings.service.js
export class BookingsService {
  constructor(bookingsRepository, servicesRepository) {
    this.bookingsRepository = bookingsRepository;
    this.servicesRepository = servicesRepository;
  }

  async addServiceToBooking(bookingId, serviceId, quantity) {
    const booking = await this.bookingsRepository.getById(bookingId);
    if (!booking) throw new Error('La reserva no existe');

    const service = await this.servicesRepository.getById(serviceId);
    if (!service || !service.available) {
      throw new Error('El servicio no existe o no está disponible');
    }

    return this.bookingsRepository.addService(bookingId, serviceId, quantity);
  }
}
```

Un ID puede tener formato válido y aun así no existir. Zod no puede saberlo; el Service sí.

## Relación con el resto del módulo

- **Middlewares y códigos HTTP:** la validación corre antes del controlador y garantiza respuestas `400` consistentes.
- **Schemas de Mongoose:** verifican integridad al escribir, pero actúan tarde y no protegen la entrada HTTP, por lo que no reemplazan a Zod.
- **ObjectId y populate:** validar el formato en el borde asegura que solo se persistan referencias `{ service, quantity }` bien formadas.

## Errores frecuentes

- Escribir validaciones en controladores o rutas en lugar de esquemas separados.
- Confiar solo en Mongoose y dejar pasar datos malformados hasta la base.
- Confundir validar formato (Zod) con validar existencia (Service).
- No devolver el mismo formato de error en todos los endpoints.

## Pendiente

Falta fijar la versión de `zod` en `package.json`. Instalación: `npm install zod`. La opción `invalid_type_error` corresponde a Zod 3; en Zod 4 se reemplaza por el parámetro `error`, así que conviene confirmar la versión instalada.
