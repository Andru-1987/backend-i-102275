import { Router } from 'express'
import bannerController from '../controller/banner.controller.js'
import { getMessages } from '../data/index.js'
const router = Router()

router.get("/", bannerController.getAll)

router.get("/chat", async (request, response) => {
    const mensajes = await getMessages()
    response.render('chat', { titulo: 'Chat in RealTime', mensajes })
})

export default router