import { Router } from 'express'

/**
 * Incorporacion futura de patron de decorador para agregar middlewares a las rutas
 */


export default function baseRouter(
    controller,
    { param = 'id', getAll = [], getById = [], create = [] } = {}, //middlewares,
    router = new Router()
) {
    router
        .get('/', ...getAll, controller.getAll)
        .get(`/:${param}`, ...getById, controller.getById)
        .post('/', ...create, controller.create)

    return router
}   