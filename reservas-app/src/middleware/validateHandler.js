import { BadRequestError } from '../errors/appErrors.js';

const validate = (source, schema) => (request, response, next) => {
    const result = schema.safeParse(request[source]);

    // agregar el split de los errores de validacion para que sea mas legible
    if (!result.success) {
        const error = new BadRequestError(`Validation Error: ${JSON.stringify(result.error.format())}`);
        throw error;
    }


    if (source === 'query') {
        request.validatedQuery = result.data;
    } else {
        request[source] = result.data;
    }

    next();
}


export const validateBody = (schema) => validate('body', schema);
export const validateQuery = (schema) => validate('query', schema);
export const validateParams = (schema) => validate('params', schema);