import ServiceModel from '../models/service.model.js'

export default class ServiceMongoDAO {
    async getAll() {
        return await ServiceModel.find().lean()
    }
    async getById(id) {
        return await ServiceModel.findById(id).lean()
    }

    async create(serviceData) {
        const service = await ServiceModel.create(serviceData)
        return service.toObject()
    }
    async update(id, updateData) {
        const updatedService = await ServiceModel.findByIdAndUpdate(id, updateData, { new: true }).lean()
        return updatedService
    }
    async delete(id) {
        return await ServiceModel.findByIdAndDelete(id).lean()
    }

    // paginado
    async getPaginated({filter,page,limit,sortBy,order}){
        const direction = order === 'desc' ? -1:1
        const [docs, totalDocs] = await Promise.all([
            ServiceModel
                .find(filter)
                .sort({[sortBy]:direction , _id: 1})
                .skip((page - 1)*limit)
                .limit(limit)
                .lean() ,
            ServiceModel.countDocuments(filter)
        ])

    const totalPages = Math.max(1, Math.ceil(totalDocs / limit))

    return {
        docs,
        totalDocs,
        page,
        limit,
        totalPages,
        hasPrevPage: page > 1,
        hasNextPage: page < totalPages
        }
    }
}
