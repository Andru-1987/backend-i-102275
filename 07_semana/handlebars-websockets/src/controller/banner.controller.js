const database = {
    BANNERS: [
        {
            titulo: 'Aprende Node.js desde cero',
            descripcion: 'Construye APIs reales con Express y MongoDB.',
            boton: 'Ver cursos',
            enlace: '#cursos',
            color: '#2563eb',
        },
        {
            titulo: 'Inscripciones abiertas',
            descripcion: 'Cupos limitados para la próxima cohorte.',
            boton: 'Contactar',
            enlace: '#contacto',
            color: '#059669',
        },
        {
            titulo: 'Clases en vivo todas las semanas',
            descripcion: 'Practica con ejercicios y feedback del instructor.',
            boton: 'Ver cursos',
            enlace: '#cursos',
            color: '#7c3aed',
        },
    ],
    CURSOS: [
        { nombre: 'NodeJs', horas: 40 },
        { nombre: 'Express', horas: 30 },
        { nombre: 'HandleBars', horas: 10 }

    ]
}


export default {
    getAll: async function (requests, response) {
        response.render('home', { titulo: 'Academia Coderhouse by andru', banners: database.BANNERS, cursos: database.CURSOS })
    }
}