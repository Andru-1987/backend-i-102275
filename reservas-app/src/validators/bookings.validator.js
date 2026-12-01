import * as z from "zod"
import { objectIdValidator } from "./common.validator.js"

export const createBookingSchema = z.object({
    clientName: z.string().trim().min(3, "El nombre del cliente debe tener al menos 3 caracteres").max(50, "El nombre del cliente no puede exceder los 50 caracteres"),
    clientEmail: z.email("El correo electrónico del cliente no es válido"),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
}).strict()

export const bookingIdParamSchema = z.object({ bid: objectIdValidator })

export const bookingServiceParamSchema = z.object({ bid: objectIdValidator, sid: objectIdValidator })