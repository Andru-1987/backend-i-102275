import baseRouter from './baseRouter.js'
import ServiceController from '../controllers/serviceController.js'
import { servicesService } from '../services/index.js'
import { validateQuery, validateParams, validateBody } from '../middleware/validateHandler.js'
import { queryServiceSchema, serviceIdParamSchema, createServiceSchema, updateServiceSchema } from '../validators/services.validator.js'

const serviceController = new ServiceController(servicesService)

export default baseRouter(
    serviceController,
    {
        param: 'sid',
        getAll: [validateQuery(queryServiceSchema)],
        getById: [validateParams(serviceIdParamSchema)],
        create: [validateBody(createServiceSchema)]
    }
)
    .put('/:sid', validateParams(serviceIdParamSchema), validateBody(updateServiceSchema), serviceController.update)
    .delete('/:sid', validateParams(serviceIdParamSchema), serviceController.delete)