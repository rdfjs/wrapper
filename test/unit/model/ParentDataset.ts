import { DatasetWrapper } from "@rdfjs/wrapper"
import { Parent } from "./Parent.js"
import { Child } from "./Child.js"
import { Example } from "../vocabulary/Example.js"

export class ParentDataset extends DatasetWrapper {
    public get instancesOfParent(): Iterable<Parent> {
        return this.instancesOf(Example.Parent, Parent)
    }

    public get subjectsOfHasChild(): Iterable<Parent> {
        return this.subjectsOf(Example.hasChild, Parent)
    }

    public get objectsOfHasChild(): Iterable<Child> {
        return this.objectsOf(Example.hasChild, Child)
    }

    public get matchSubjectsOfPropertyanyObjectparentGraphany(): Iterable<Parent> {
        return this.matchSubjectsOf(Parent, undefined, this.factory.namedNode(Example.Parent), undefined)
    }

    public get matchObjectsOfSubjectxPropertyhaschildGraphany(): Iterable<Child> {
        return this.matchObjectsOf(Child, this.factory.namedNode("x"), this.factory.namedNode(Example.hasChild), undefined)
    }

    public get subjectsOfHasChildSet(): Iterable<Parent> {
        return this.subjectsOf(Example.hasChildSet, Parent)
    }

    public get distinctSubjectsOfHasChildSet(): Iterable<Parent> {
        return this.distinct(this.subjectsOf(Example.hasChildSet, Parent))
    }

    public get distinctParents(): Iterable<Parent> {
        return this.distinct(
            this.instancesOf(Example.Parent, Parent),
            this.subjectsOf(Example.hasChild, Parent),
            this.subjectsOf(Example.hasChildSet, Parent),
        )
    }

    public get distinctObjectsOfHasString(): Iterable<Child> {
        return this.distinct(this.objectsOf(Example.hasString, Child))
    }
}
