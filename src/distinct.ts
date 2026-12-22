import type { Quad, Term } from "@rdfjs/types"
import type { IRdfJsTerm } from "./type/IRdfJsTerm.js"

/**
 * Yield each subject or object of the given quads once, in order of first occurrence.
 *
 * Quads are read only as terms are requested. To combine terms from several sources, use {@link distinctTerms}.
 *
 * @example Subjects that have a name
 * ```ts
 * let dataset: DatasetCore
 * let factory: DataFactory
 *
 * const name = factory.namedNode("https://example.org/name")
 * const nameQuads = dataset.match(undefined, name)
 * const subjects = selectDistinct(nameQuads, "subject")
 *
 * for (const subject of subjects) {
 *     console.log(subject.value)
 * }
 * ```
 *
 * @param quads - The quads to read, such as a dataset or the result of matching one.
 * @param position - The position in each quad of the term to yield.
 * @returns The terms at that position, without repeats.
 */
export function selectDistinct<K extends "subject" | "object">(quads: Iterable<Quad>, position: K): Iterable<Quad[K]> {
    return distinctTerms(Iterator.from(quads).map(quad => quad[position]))
}

/**
 * Yield each term once, in order of first occurrence across matching patterns (drop terms already yielded).
 *
 * @example Combining patterns
 * ```ts
 * class People extends DatasetWrapper {
 *     get all(): Iterable<Person> {
 *         return distinctTerms(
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
export function* distinctTerms<T extends IRdfJsTerm | Term>(...sources: Iterable<T>[]): Iterable<T> {
    const seen = new Map<string, T[]>()

    for (const source of sources) {
        for (const term of source) {
            const key = keyOf(term)
            const candidates = seen.get(key)

            if (candidates === undefined) {
                seen.set(key, [term])
            } else if (candidates.some(candidate => term.equals(candidate as Term))) {
                continue
            } else {
                candidates.push(term)
            }

            yield term
        }
    }
}

function keyOf(term: IRdfJsTerm | Term): string {
    if (term.termType === "Quad") {
        return `${term.termType} ${keyOf(term.subject)} ${keyOf(term.predicate)} ${keyOf(term.object)}`
    }

    return `${term.termType} ${term.value}`
}
