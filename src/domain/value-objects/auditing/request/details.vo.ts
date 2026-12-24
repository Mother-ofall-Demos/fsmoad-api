import { RequestDetailsSchema } from '../../../schemas/auditing/request.schema.ts';
import type { JsonType } from '../../../schemas/json.schema.ts';
import { ValueObject } from '../../../shared/value-object.base.ts';

interface DetailsProperties {
    actualEndpoint: string;
    pathParams: JsonType;
    queryParams: JsonType;
    body: JsonType;
}

export class Details extends ValueObject<DetailsProperties> {
    private constructor(properties: DetailsProperties) {
        super(properties);
    }

    static from(properties: DetailsProperties): Details {
        return new Details(properties);
    }

    static isValid(value: DetailsProperties): boolean {
        return RequestDetailsSchema.safeParse(value).success;
    }

    get actualEndpoint(): string {
        return this.properties.actualEndpoint;
    }

    get pathParams(): JsonType {
        return this.properties.pathParams;
    }

    get queryParams(): JsonType {
        return this.properties.queryParams;
    }

    get body(): JsonType {
        return this.properties.body;
    }
}
