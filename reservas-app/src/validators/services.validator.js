import * as z from "zod"
import allowedCategories from "../config/constants.js"
import { objectIdValidator } from "./common.validator.js"

const serviceFields = {
    name: z.string().trim().min(3, "El nombre del servicio debe tener al menos 3 caracteres").max(50, "El nombre del servicio no puede exceder los 50 caracteres"),
    description: z.string().trim().min(10, "La descripción del servicio debe tener al menos 10 caracteres").max(200, "La descripción del servicio no puede exceder los 200 caracteres"),
    duration: z.number().positive('El tiempo del servicio debe ser mayor a 0'),
    price: z.number().positive('El precio del servicio debe ser mayor a 0'),
    category: z.enum(allowedCategories, { message: "La categoría del servicio no es válida" }),
    availability: z.boolean('La disponibilidad del servicio debe ser un true/false')
}


export const createServiceSchema = z.object(serviceFields).strict()
export const updateServiceSchema = z.object(serviceFields)
    .partial()
    .strict()
    .refine(
        (data) => Object.keys(data).length > 0, {
        message: "Debes proporcionar al menos un campo para actualizar"
    })

export const queryServiceSchema = z.object({
    category: z.enum(allowedCategories, { message: "La categoría del servicio no es válida" }).optional(),
    available: z.enum(['true', 'false'], { message: "La disponibilidad del servicio debe ser un true/false" }).transform(val => val === 'true').optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    sortBy: z.enum(['name', 'price', 'duration'], { message: "El campo sortBy debe ser 'name', 'price' o 'duration'" }).default('price').optional(),
    order: z.enum(['asc', 'desc'], { message: "El campo order debe ser 'asc' o 'desc'" }).default('asc').optional()
})

export const serviceIdParamSchema = z.object({ sid: objectIdValidator })