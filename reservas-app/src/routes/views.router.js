import { Router } from 'express'
import { servicesService, bookingsService } from '../services/index.js'
import ViewsController from '../controllers/viewsController.js'

const createViewRouter = viewsController => {
    const router = Router()

    router.get('/', viewsController.renderLanding)
    router.get('/services', viewsController.renderServices)
    router.get('/availability', viewsController.renderAvailability)

    return router
}

const controller = new ViewsController(servicesService, bookingsService)

export default createViewRouter(controller)