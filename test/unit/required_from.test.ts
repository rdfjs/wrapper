import { describe, it } from "node:test"
import assert from "node:assert"
import { DataFactory, Store } from "n3"
import { LiteralAs, RequiredFrom, TermWrapper } from "@rdfjs/wrapper"

const { literal, namedNode, quad } = DataFactory

class Wrapper extends TermWrapper {
    public get p(): string {
        return RequiredFrom.subjectPredicate(this, "p", LiteralAs.string)
    }
}

await describe("Required from", async () => {
    await it("accepts one value in several graphs", async () => {
        const store = new Store()
        store.add(quad(namedNode("s"), namedNode("p"), literal("o"), namedNode("g1")))
        store.add(quad(namedNode("s"), namedNode("p"), literal("o"), namedNode("g2")))

        assert.strictEqual(new Wrapper("s", store, DataFactory).p, "o")
    })

    await it("rejects different values in several graphs", async () => {
        const store = new Store()
        store.add(quad(namedNode("s"), namedNode("p"), literal("o1"), namedNode("g1")))
        store.add(quad(namedNode("s"), namedNode("p"), literal("o2"), namedNode("g2")))

        assert.throws(() => new Wrapper("s", store, DataFactory).p, /More than one value/)
    })
})
