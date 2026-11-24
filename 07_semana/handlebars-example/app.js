import express from 'express'
import { engine } from 'express-handlebars'

import viewRouter from './src/router/views.router.js'
const app = express()


// levantar el motor de plantillas -> handlebars
app.engine('handlebars', engine({ defaultLayout: 'main' }))
app.set('view engine', 'handlebars')

// configs de statics -> componentes que use las plantillas
app.set('views', './src/views')
app.use(express.static('./src/public'))

// config routing
app.use(viewRouter)

export default app