import assert from "node:assert"
import { describe, it } from "node:test"
import type { Term } from "@rdfjs/types"
import { distinctTerms, TermWrapper } from "@rdfjs/wrapper"
import { DataFactory, Store } from "n3"
import { ParentDataset } from "./model/ParentDataset.js"
import { datasetFromRdf } from "./util/datasetFromRdf.js"
import { Example } from "./vocabulary/Example.js"

const rdf = `
prefix : <https://example.org/>

<x>
    a :Parent ;
    :hasString "o1" ;
    :hasChild [
        :hasString "child string 1" ;
    ] ;
    :hasChildSet [
        :hasString "child string 2" ;
    ], [
        :hasString "child string 3" ;
    ] ;
.
<y>
    :hasString "o2" ;
    :hasChild <z> ;
.
<z>
    :hasString "child string 4" ;
.
`;


await describe("Dataset Wrappers", async () => {
    const parentDataset = new ParentDataset(datasetFromRdf(rdf), DataFactory)

    await it("get instances of Parent as Parent", async () => {
        assert.equal(Array.from(parentDataset.instancesOfParent).length, 1)

        for (const parent of parentDataset.instancesOfParent) {
            assert.equal("o1", parent.hasString)
        }
    })

    await it("get subjects of hasChild as Parent instances", async () => {
        assert.equal(Array.from(parentDataset.subjectsOfHasChild).length, 2)

        for (const parent of parentDataset.subjectsOfHasChild) {
            assert.equal(true, ["o1", "o2"].includes(parent.hasString!))
        }
    })

    await it("get objects of hasChild as Child instances", async () => {
        assert.equal((Array.from(parentDataset.objectsOfHasChild).length), 2)

        for (const child of parentDataset.objectsOfHasChild) {
            assert.equal(["child string 1", "child string 4"].includes(child.hasString!), true)
        }
    })

    await it("get matching subjects of `?s ?p :Parent ?g` as Parent instances", async () => {
        assert.equal((Array.from(parentDataset.matchSubjectsOfPropertyanyObjectparentGraphany).length), 1)

        for (const parent of parentDataset.matchSubjectsOfPropertyanyObjectparentGraphany) {
            assert.equal("o1", parent.hasString)
        }
    })

    await it("get matching objects of `<x> :hasChild ?o ?g` as Child instances", async () => {
        assert.equal((Array.from(parentDataset.matchObjectsOfSubjectxPropertyhaschildGraphany).length), 1)

        for (const child of parentDataset.matchObjectsOfSubjectxPropertyhaschildGraphany) {
            assert.equal("child string 1", child.hasString)
        }
    })

    await it("get distinct subjects of hasChildSet", async () => {
        assert.deepEqual(Array.from(parentDataset.subjectsOfHasChildSet, parent => parent.value), ["x"])
    })

    await it("get distinct subjects across patterns in order of first occurrence", async () => {
        assert.deepEqual(Array.from(parentDataset.distinctParents, parent => parent.value), ["x", "y"])
    })

    await it("get distinct instances across graphs", async () => {
        const { namedNode, quad } = DataFactory
        const store = new Store()

        for (const graph of ["g1", "g2"]) {
            store.add(quad(namedNode("x"), namedNode("http://www.w3.org/1999/02/22-rdf-syntax-ns#type"), namedNode(Example.Parent), namedNode(graph)))
        }

        assert.deepEqual(Array.from(new ParentDataset(store, DataFactory).instancesOfParent, parent => parent.value), ["x"])
    })

    await it("get distinct terms across classes as the first class that matches", async () => {
        const dataset = new ParentDataset(datasetFromRdf(`
prefix : <https://example.org/>

<x> :hasChild <y> .
<y> :hasChild <z> .
`), DataFactory)

        assert.deepEqual(
            Array.from(dataset.distinctParentsAndChildren, term => [term.value, term.constructor.name]),
            [["x", "Parent"], ["y", "Parent"], ["z", "Child"]],
        )
    })

    await it("iterates", async () => {
        assert.equal((Array.from(parentDataset).length), 11)

        for (const x of parentDataset) {
            assert.equal(x.equals(x), true)
        }
    })
})


await describe("Distinct terms", async () => {
    const rdf = `
prefix : <https://example.org/>
prefix xsd: <http://www.w3.org/2001/XMLSchema#>

<a> :hasString "s", "s"@en, "s"@fr, "s"^^xsd:token, <s> .
<b> :hasString "s", "s"@en, "s"@fr, "s"^^xsd:token, <s>, [] .
<c> :hasString "s"@en, <s> .
`
    const parentDataset = new ParentDataset(datasetFromRdf(rdf), DataFactory)

    await it("keeps terms apart by term type, datatype and language", async () => {
        const terms = Array.from(parentDataset.objectsOfHasString)

        assert.deepEqual(
            terms.map(term => [term.termType, term.value, term.termType === "Literal" ? term.language : "", term.termType === "Literal" ? term.datatype.value : ""]),
            [
                ["Literal", "s", "", "http://www.w3.org/2001/XMLSchema#string"],
                ["Literal", "s", "en", "http://www.w3.org/1999/02/22-rdf-syntax-ns#langString"],
                ["Literal", "s", "fr", "http://www.w3.org/1999/02/22-rdf-syntax-ns#langString"],
                ["Literal", "s", "", "http://www.w3.org/2001/XMLSchema#token"],
                ["NamedNode", "s", "", ""],
                ["BlankNode", terms[5]!.value, "", ""],
            ],
        )
    })

    await it("keeps quoted triples apart by their components", async () => {
        const { namedNode, quad } = DataFactory
        const dataset = datasetFromRdf("")
        const hasString = namedNode(Example.hasString)
        const triple1 = quad(namedNode("a"), hasString, namedNode("b"))
        const triple2 = quad(namedNode("a"), hasString, namedNode("c"))

        dataset.add(quad(namedNode("x"), hasString, triple1))
        dataset.add(quad(namedNode("x"), hasString, triple2))
        dataset.add(quad(namedNode("y"), hasString, quad(namedNode("a"), hasString, namedNode("b"))))

        const terms = Array.from(new ParentDataset(dataset, DataFactory).objectsOfHasString)

        assert.equal(terms.length, 2)
        assert.equal(terms[0]!.equals(triple1), true)
        assert.equal(terms[1]!.equals(triple2), true)
    })

    await it("does not compare quoted triples that have different components", async () => {
        const { namedNode, quad } = DataFactory
        let comparisons = 0

        class CountingTerm extends TermWrapper {
            override equals(other: Term | null | undefined): boolean {
                comparisons++
                return super.equals(other)
            }
        }

        const triples = ["b", "c", "d"].map(o => new CountingTerm(quad(namedNode("a"), namedNode("p"), namedNode(o)), datasetFromRdf(""), DataFactory))

        assert.equal(Array.from(distinctTerms(triples)).length, 3)
        assert.equal(comparisons, 0)
    })
})
