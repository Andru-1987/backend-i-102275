import { readFile } from 'node:fs/promises'
import mongoConnect from '../src/config/mongo.config.js'
import mongoose from 'mongoose'
import Service from '../src/models/service.model.js'
import Booking from '../src/models/booking.model.js'
import allowedCategories, { bookingStatus } from '../src/config/constants.js'

const loadJson = async (relativePath) => {
  const fileUrl = new URL(relativePath, import.meta.url)
  const raw = await readFile(fileUrl, 'utf-8')
  return JSON.parse(raw)
}

const runSeed = async () => {
  try {
    await mongoConnect()

    const [rawServices, rawBookings] = await Promise.all([
      loadJson('./data/service.json'),
      loadJson('./data/booking.json')
    ])

    await Promise.all([
      Booking.deleteMany({}),
      Service.deleteMany({})
    ])
    console.log('Colecciones limpiadas')

    const servicesToInsert = rawServices.map(({ categoryIndex, ...rest }) => ({
      ...rest,
      category: allowedCategories[categoryIndex % allowedCategories.length]
    }))

    const createdServices = await Service.create(servicesToInsert)
    console.log(`${createdServices.length} servicios creados`)

    const bookingsToInsert = rawBookings.map(({ statusIndex, items, date, ...rest }) => ({
      ...rest,
      date: new Date(date),
      status: bookingStatus[statusIndex % bookingStatus.length],
      services: items.map(({ serviceIndex, quantity }) => ({
        service: createdServices[serviceIndex]._id,
        quantity
      }))
    }))

    const createdBookings = await Booking.create(bookingsToInsert)
    console.log(`${createdBookings.length} reservas creadas`)
  } catch (error) {
    console.error('Error ejecutando seed:', error.message)
    process.exitCode = 1
  } finally {
    await mongoose.disconnect()
    console.log('Conexión a MongoDB cerrada')
  }
}

runSeed()
