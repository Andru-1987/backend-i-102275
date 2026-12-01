import baseRouter from '../routes/baseRouter.js'
import BookingController from '../controllers/bookController.js'
import { bookingsService } from '../services/index.js'
import { validateParams, validateBody } from '../middleware/validateHandler.js'
import { bookingIdParamSchema, createBookingSchema, bookingServiceParamSchema } from '../validators/bookings.validator.js'

const bookingController = new BookingController(bookingsService)
const router = baseRouter(
    bookingController,
    {
        param: 'bid',
        getById: [validateParams(bookingIdParamSchema)],
        create: [validateBody(createBookingSchema)]
    }
)

export default router.post('/:bid/services/:sid', validateParams(bookingServiceParamSchema), bookingController.addServiceToBooking)
