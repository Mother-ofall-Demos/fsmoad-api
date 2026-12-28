import { MAX_PATH_PARAMETER_LENGTH } from '../constants/api.constants.ts';

/** Leave room for a generated suffix and avoid cutting a name immediately after a hyphen. */
export function fitPathParameter(base: string, suffix = ''): string {
    const prefix = base.slice(0, MAX_PATH_PARAMETER_LENGTH - suffix.length).replace(/-$/, '');
    return prefix + suffix;
}
