import type { Id } from '../value-objects/id.vo.ts';

export default interface Entity {
    readonly id: Id;
}
