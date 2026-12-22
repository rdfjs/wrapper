import assert from "node:assert"
import { describe, it } from "node:test"
import type { DataFactory } from "@rdfjs/types"
import { distinctTerms, selectDistinct } from "@rdfjs/wrapper"
import { DataFactory as N3DataFactory } from "n3"

const { literal, namedNode, quad }: DataFactory = N3DataFactory

function track<T>(items: T[]): { source: Iterable<T>, state: { read: number, closed: boolean } } {
    const state = { read: 0, closed: false }

    function* read(): Iterable<T> {
        try {
            for (const item of items) {
                state.read++
                yield item
            }
        } finally {
            state.closed = true
        }
    }

    return { source: read(), state }
}

await describe("Distinct", async () => {
    await it("distinctTerms reads only the terms that are used", () => {
        const { source, state } = track(["a", "b", "c"].map(value => namedNode(value)))
        const { source: unused, state: unusedState } = track([namedNode<string>("d")])

        const [first] = distinctTerms(source, unused)

        assert.strictEqual(first!.value, "a")
        assert.deepStrictEqual(state, { read: 1, closed: true })
        assert.strictEqual(unusedState.read, 0)
    })

    await it("selectDistinct reads only the quads that are used", () => {
        const { source, state } = track(["a", "b", "c"].map(o => quad(namedNode("s"), namedNode("p"), namedNode(o))))

        const [first] = selectDistinct(source, "object")

        assert.strictEqual(first!.value, "a")
        assert.deepStrictEqual(state, { read: 1, closed: true })
    })

    await it("keeps literals apart by direction", () => {
        const ltr = literal("s", { language: "ar", direction: "ltr" })
        const rtl = literal("s", { language: "ar", direction: "rtl" })

        const terms = Array.from(distinctTerms([ltr, rtl, literal("s", "ar"), rtl, ltr]))

        assert.deepStrictEqual(terms.map(term => term.direction), ["ltr", "rtl", ""])
    })
})
