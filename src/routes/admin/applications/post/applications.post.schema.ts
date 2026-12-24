import {
    ApplicationCreateSchema,
    ApplicationDTOSchema,
} from '../../../../domain/schemas/application/application.schema.ts';

export const CreateNewApplicationRequestBodySchema = ApplicationCreateSchema.meta({
    id: 'CreateNewApplicationRequestBodySchema',
    description: 'Request body schema for creating a new application',
});

export const CreateNewApplicationResponseSchema = ApplicationDTOSchema.meta({
    id: 'CreateNewApplicationResponseSchema',
    description: 'Response schema for creating a new application',
});
