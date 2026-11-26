export default class ViewsController {
    constructor(serviceService, bookingsService) {
        this.serviceService = serviceService
        this.bookingsService = bookingsService
    }

    renderLanding = async (request, response, next) => {
        try {
            const services = await this.serviceService.getServices()
            const availableServices = services.filter(s => s.available)

            return response.render('landing', {
                title: 'Reservas App - Turnos in real time',
                featureServices: services.slice(0, 6),
                availableCount: availableServices.length,
                totalCount: services.length
            })


        } catch (error) {
            next(error)
        }
    }
    renderServices = async (request, response, next) => {
        try {
            const services = await this.serviceService.getServices()
            return response.render('services', { title: 'Servicios', services })
        } catch (error) {
            next(error)
        }

    }
    renderAvailability = async (request, response) => {

        try {
            const bookings = await this.bookingsService.getBookings()
            return response.render('availability', { title: 'Disponibilidad', bookings })
        } catch (error) {
            next(error)
        }
    }

}