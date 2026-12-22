import { describe, it } from "node:test"
import assert from "node:assert"
import { DataFactory, Store } from "n3"
import type { Quad_Object, Term } from "@rdfjs/types"
import { LiteralAs, LiteralFrom, SetFrom, TermAs, TermFrom, TermWrapper } from "@rdfjs/wrapper"

const { blankNode, literal, namedNode, quad } = DataFactory

class Wrapper extends TermWrapper {
    public get set(): Set<string> {
        return SetFrom.subjectPredicate(this, "p", LiteralAs.string, LiteralFrom.string)
    }
}

function wrapperWith(...graphs: string[]): { wrapper: Wrapper, store: Store } {
    const store = new Store()
    const lit = DataFactory.literal("o")

    for (const g of graphs) {
        store.add(quad(namedNode("s"), namedNode("p"), lit, g === "" ? DataFactory.defaultGraph() : namedNode(g)))
    }

    return { wrapper: new Wrapper("s", store, DataFactory), store }
}

await describe("Wrapping set", async () => {
    await describe("distinct across graphs", async () => {
        await it("size counts an object once", () => {
            const { wrapper } = wrapperWith("g1", "g2", "")

            assert.strictEqual(wrapper.set.size, 1)
        })

        await it("values yields an object once", () => {
            const { wrapper } = wrapperWith("g1", "g2", "")

            assert.deepStrictEqual([...wrapper.set.values()], ["o"])
            assert.deepStrictEqual([...wrapper.set], ["o"])
            assert.deepStrictEqual([...wrapper.set.keys()], ["o"])
        })

        await it("entries and forEach are consistent", () => {
            const { wrapper } = wrapperWith("g1", "g2")
            const seen: string[] = []

            wrapper.set.forEach((v, k) => {
                assert.strictEqual(v, k)
                seen.push(v)
            })

            assert.deepStrictEqual([...wrapper.set.entries()], [["o", "o"]])
            assert.deepStrictEqual(seen, ["o"])
        })

        await it("has is true for a value only in a named graph", () => {
            const { wrapper } = wrapperWith("g1")

            assert.strictEqual(wrapper.set.has("o"), true)
            assert.strictEqual(wrapper.set.has("missing"), false)
        })

        await it("has agrees with values", () => {
            const { wrapper } = wrapperWith("g1", "g2")

            for (const v of wrapper.set) {
                assert.strictEqual(wrapper.set.has(v), true)
            }
        })

        await it("delete removes from all graphs", () => {
            const { wrapper, store } = wrapperWith("g1", "g2", "")

            assert.strictEqual(wrapper.set.delete("o"), true)
            assert.strictEqual(store.size, 0)
            assert.strictEqual(wrapper.set.size, 0)
        })

        await it("distinct values keep their own entries", () => {
            const { wrapper, store } = wrapperWith("g1", "g2")
            store.add(quad(namedNode("s"), namedNode("p"), DataFactory.literal("o2"), namedNode("g1")))

            assert.strictEqual(wrapper.set.size, 2)
            assert.deepStrictEqual([...wrapper.set].sort(), ["o", "o2"])
        })
    })

    await describe("distinct by term", async () => {
        class TermSetWrapper extends TermWrapper {
            public get set(): Set<Term> {
                return SetFrom.subjectPredicate(this, "p", TermAs.term, TermFrom.itself)
            }
        }

        function termsOf(...objects: Quad_Object[]): Term[] {
            const store = new Store()

            for (const [i, o] of objects.entries()) {
                store.add(quad(namedNode("s"), namedNode("p"), o, namedNode(`g${i}`)))
            }

            return [...new TermSetWrapper("s", store, DataFactory).set]
        }

        await it("yields repeated terms once", () => {
            const terms = termsOf(namedNode("a"), namedNode("b"), namedNode("a"), namedNode("b"))

            assert.deepStrictEqual(terms.map(t => t.value), ["a", "b"])
        })

        await it("keeps literals apart by language and datatype", () => {
            const token = namedNode("http://www.w3.org/2001/XMLSchema#token")
            const objects = [literal("x"), literal("x", "en"), literal("x", "fr"), literal("x", token), namedNode("x")]
            const terms = termsOf(...objects, ...objects)

            assert.strictEqual(terms.length, objects.length)
            objects.forEach((o, i) => assert.strictEqual(terms[i]!.equals(o), true))
        })

        await it("compares blank nodes by label", () => {
            const terms = termsOf(blankNode("b1"), blankNode("b2"), blankNode("b1"))

            assert.deepStrictEqual(terms.map(t => t.value), ["b1", "b2"])
        })

        await it("keeps quoted triples apart by their components", () => {
            const t1 = quad(namedNode("a"), namedNode("p"), namedNode("b"))
            const t2 = quad(namedNode("a"), namedNode("p"), namedNode("c"))
            const terms = termsOf(t1, t2, quad(namedNode("a"), namedNode("p"), namedNode("b")))

            assert.strictEqual(terms.length, 2)
            assert.strictEqual(terms[0]!.equals(t1), true)
            assert.strictEqual(terms[1]!.equals(t2), true)
        })
    })

    await describe("add", async () => {
        await it("writes to the default graph", () => {
            const { wrapper, store } = wrapperWith()

            wrapper.set.add("o")

            assert.strictEqual(store.size, 1)
            assert.strictEqual(wrapper.set.has("o"), true)
        })
    })
})
