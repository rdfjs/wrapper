import type { DataFactory, DatasetCore, Quad, Quad_Graph, Term } from "@rdfjs/types"
import type { ITermWrapperConstructor } from "./type/ITermWrapperConstructor.js"
import type { NamedGraphDataset } from "./NamedGraphDataset.js"
import type { INamedGraphDatasetConstructor } from "./type/INamedGraphDatasetConstructor.js"

import { RDF } from "./vocabulary/RDF.js"

export class DatasetWrapper implements DatasetCore {
    //#region DatasetCore

    public constructor(private readonly dataset: DatasetCore, protected readonly factory: DataFactory) {
    }

    public get size(): number {
        return this.dataset.size
    }

    public* [Symbol.iterator](): Iterator<Quad> {
        yield* this.dataset
    }

    public add(quad: Quad): this {
        this.dataset.add(quad)
        return this
    }

    public delete(quad: Quad): this {
        this.dataset.delete(quad)
        return this
    }

    public has(quad: Quad): boolean {
        return this.dataset.has(quad)
    }

    public match(subject?: Term, predicate?: Term, object?: Term, graph?: Term): DatasetCore {
        return this.dataset.match(subject, predicate, object, graph)
    }

    //#endregion

    //#region Utilities

    protected subjectsOf<T>(predicate: string, termWrapper: ITermWrapperConstructor<T>): Iterable<T> {
        return this.matchSubjectsOf(termWrapper, this.factory.namedNode(predicate))
    }

    protected objectsOf<T>(predicate: string, termWrapper: ITermWrapperConstructor<T>): Iterable<T> {
        return this.matchObjectsOf(termWrapper, undefined, this.factory.namedNode(predicate))
    }

    protected instancesOf<T>(klass: string, constructor: ITermWrapperConstructor<T>): Iterable<T> {
        return this.matchSubjectsOf(constructor, this.factory.namedNode(RDF.type), this.factory.namedNode(klass))
    }

    /**
     * Creates a view over a single named graph, projecting its contents into the default graph.
     *
     * The returned dataset only exposes quads from the specified named graph, with their graph component replaced by the default graph. Writes through the view are mapped back to the named graph in the underlying dataset. Any attempt to use a non-default graph on the returned dataset throws a {@link NamedGraphError}.
     *
     * @param graph - The name of the graph to use.
     * @param klass - A constructor of a class derived from named graph dataset
     * @returns An instance of a class derived from {@link NamedGraphDataset} that is a view scoped to the specified named graph.
     */
    protected named<T extends NamedGraphDataset>(graph: string, klass: INamedGraphDatasetConstructor<T>): T
    protected named<T extends NamedGraphDataset>(graph: Quad_Graph, klass: INamedGraphDatasetConstructor<T>): T
    protected named<T extends NamedGraphDataset>(graph: string | Quad_Graph, klass: INamedGraphDatasetConstructor<T>): T {
        const g = typeof graph === "string" ? this.factory.namedNode(graph) : graph
        return new klass(g, this.dataset, this.factory)
    }

    protected* matchSubjectsOf<T>(termWrapper: ITermWrapperConstructor<T>, predicate?: Term, object?: Term, graph?: Term): Iterable<T> {
        for (const q of this.match(undefined, predicate, object, graph)) {
            yield new termWrapper(q.subject, this, this.factory)
        }
    }

    protected* matchObjectsOf<T>(termWrapper: ITermWrapperConstructor<T>, subject?: Term, predicate?: Term, graph?: Term): Iterable<T> {
        for (const q of this.match(subject, predicate, undefined, graph)) {
            yield new termWrapper(q.object, this, this.factory)
        }
    }

    /**
     * Yield each term once, in order of first occurrence across matching patterns (drop terms already yielded).
     *
     * Terms are compared with {@link Term.equals}, so literals with the same value but a different datatype, language or direction are kept apart.
     *
     * @example Combining patterns
     * ```ts
     * class People extends DatasetWrapper {
     *     get all(): Iterable<Person> {
     *         return this.distinct(
     *             this.instancesOf("https://example.org/Person", Person),
     *             this.subjectsOf("https://example.org/name", Person),
     *         )
     *     }
     * }
     * ```
     *
     * @param sources - The sequences of terms to read, in order.
     * @returns The terms in the sources, without repeats.
     */
    protected* distinct<T extends Pick<Term, "termType" | "value" | "equals">>(...sources: Iterable<T>[]): Iterable<T> {
        // Terms that share a term type and value are compared further with `equals`, which also tells apart literals and quoted triples.
        const seen = new Map<string, T[]>()

        for (const source of sources) {
            for (const term of source) {
                const key = `${term.termType} ${term.value}`
                const candidates = seen.get(key)

                if (candidates === undefined) {
                    seen.set(key, [term])
                } else if (candidates.some(candidate => term.equals(candidate as unknown as Term))) {
                    continue
                } else {
                    candidates.push(term)
                }

                yield term
            }
        }
    }

    //#endregion

    get [Symbol.toStringTag]() {
        return this.constructor.name
    }
}
