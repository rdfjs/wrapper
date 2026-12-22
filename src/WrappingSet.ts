import { pathOf, withPath } from "./jsonPath.js"
import type { ITermAsValueMapping } from "./type/ITermAsValueMapping.js"
import type { ITermFromValueMapping } from "./type/ITermFromValueMapping.js"
import type { DatasetCore, Quad, Quad_Object, Quad_Subject, Term } from "@rdfjs/types"
import { TermWrapper } from "./TermWrapper.js"
import { selectDistinct } from "./distinct.js"

export class WrappingSet<T> implements Set<T> {
    // TODO: Direction
    public constructor(private readonly subject: TermWrapper, private readonly predicate: string, private readonly termAs: ITermAsValueMapping<T>, private readonly termFrom: ITermFromValueMapping<T>) {
    }

    add(value: T): this {
        this.subject.dataset.add(this.quad(value))
        return this
    }

    clear(): void {
        for (const q of this.matches) {
            this.subject.dataset.delete(q)
        }
    }

    delete(value: T): boolean {
        if (!this.has(value)) {
            return false
        }

        const o = this.termFrom(value, this.subject.factory) // TODO: guards
        const p = this.subject.factory.namedNode(this.predicate)

        for (const q of this.subject.dataset.match(this.subject as Term, p, o as Term)) {
            this.subject.dataset.delete(q)
        }

        return true
    }

    forEach(cb: (item: T, index: T, set: Set<T>) => void, thisArg?: any): void {
        for (const item of this) {
            cb.call(thisArg, item, item, this)
        }
    }

    has(value: T): boolean {
        const p = this.subject.factory.namedNode(this.predicate)
        const o = this.termFrom(value, this.subject.factory) as Quad_Object // TODO: guards

        return this.subject.dataset.match(this.subject as Term, p, o).size > 0
    }

    get size(): number {
        return [...this.objects].length
    }

    [Symbol.iterator](): SetIterator<T> {
        return this.values()
    }

    * entries(): SetIterator<[T, T]> {
        for (const v of this) {
            yield [v, v]
        }
    }

    keys(): SetIterator<T> {
        return this.values()
    }

    * values(): SetIterator<T> {
        for (const o of this.objects) {
            yield this.termAs(new TermWrapper(o, this.subject.dataset, this.subject.factory))
        }
    }

    get [Symbol.toStringTag](): string {
        return this.constructor.name
    }

    /**
     * Converts this set to an array for JSON serialization. This method is called by {@link JSON.stringify}; there is usually no reason to call it directly.
     *
     * @remarks
     * Like {@link TermWrapper.toJSON}, this is not an RDF serialization.
     *
     * A native {@link Set} is serialized as `{}`, which loses its content. An array is the nearest JSON equivalent.
     *
     * The result is shallow: the items are returned as they are, and {@link JSON.stringify} descends into them.
     *
     * @returns A new array that contains the items of this set.
     */
    toJSON(): T[] {
        // A set is not a node, so it adds nothing to the path: its items have the same ancestors as the set.
        const path = pathOf(this)

        return Array.from(this, item => withPath(item, path))
    }

    private quad(value: T): Quad {
        const s = this.subject as Quad_Subject // TODO: guard
        const p = this.subject.factory.namedNode(this.predicate)
        const o = this.termFrom(value, this.subject.factory) as Quad_Object // TODO: guards
        const q = this.subject.factory.quad(s, p, o)
        return q
    }

    private get objects(): Iterable<Quad_Object> {
        return selectDistinct(this.matches, "object")
    }

    private get matches(): DatasetCore {
        const p = this.subject.factory.namedNode(this.predicate)
        return this.subject.dataset.match(this.subject as Term, p)
    }
}
