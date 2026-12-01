export class Graph {
    constructor() {
        this.nodes = new Map();
        this.edges = new Map();
        this.adjacency = new Map();

        this.office = null;
        this.newOffice = null;
        this.newNodes = [];
        this.nextEdgeId = 1;
    }

    addNode({ id, x, y, isSource = false }) {
        if (this.nodes.has(id)) throw new Error(`El nodo ${id} ya existe`);

        const node = { id, x, y, isSource };
        this.nodes.set(id, node);
        this.adjacency.set(id, new Set());

        return node;
    }

    addEdge({ from, to, capacity }) {
        if (!this.nodes.has(from) || !this.nodes.has(to)) {
            throw new Error(`La tubería ${from}-${to} referencia nodos inexistentes`);
        }

        const id = this.nextEdgeId++;
        const edge = { id, from, to, capacity };
        this.edges.set(id, edge);

        // Grafo no dirigido; las tuberías paralelas conservan IDs distintos.
        this.adjacency.get(from).add(id);
        this.adjacency.get(to).add(id);

        return edge;
    }

    getNode(id) {
        return this.nodes.get(id);
    }

    getEdge(id) {
        return this.edges.get(id);
    }

    getNeighbors(nodeId) {
        if (!this.nodes.has(nodeId)) throw new Error(`El nodo ${nodeId} no existe`);

        return Array.from(this.adjacency.get(nodeId), edgeId => {
            const edge = this.edges.get(edgeId);
            const neighborId = edge.from === nodeId ? edge.to : edge.from;
            return { node: this.nodes.get(neighborId), edge };
        });
    }

    getSources() {
        return [...this.nodes.values()].filter(node => node.isSource);
    }

    setOffice(nodeId) {
        if (!this.nodes.has(nodeId)) throw new Error(`El nodo ${nodeId} no existe`);
        this.office = nodeId;
    }

    setNewOffice(nodeId) {
        if (!this.nodes.has(nodeId)) throw new Error(`El nodo ${nodeId} no existe`);
        this.newOffice = nodeId;
    }

    addNewNode({ x, y, capacity }) {
        this.newNodes.push({ x, y, capacity });
    }

    get nodeCount() {
        return this.nodes.size;
    }

    get edgeCount() {
        return this.edges.size;
    }

    get sourceCount() {
        return this.getSources().length;
    }
}
