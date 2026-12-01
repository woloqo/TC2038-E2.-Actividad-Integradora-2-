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

    addEdge({ id = this.nextEdgeId, from, to, capacity }) {
        if (!this.nodes.has(from) || !this.nodes.has(to)) {
            throw new Error(`La tubería ${from}-${to} referencia nodos inexistentes`);
        }

        if (this.edges.has(id)) throw new Error(`La tubería ${id} ya existe`);
        if (!Number.isFinite(capacity) || capacity < 0) throw new Error("Capacidad inválida");

        this.nextEdgeId = Math.max(this.nextEdgeId, id + 1);

        const edge = { id, from, to, capacity };
        this.edges.set(id, edge);

        // Grafo no dirigido; las tuberías paralelas conservan IDs distintos.
        this.adjacency.get(from).add(id);
        this.adjacency.get(to).add(id);

        return edge;
    }

    removeEdge(id) {
        const edge = this.getEdge(id);

        if (!edge) throw new Error(`La tubería ${id} no existe`);

        this.adjacency.get(edge.from).delete(id);
        this.adjacency.get(edge.to).delete(id);

        this.edges.delete(id);
    }

    removeNode(id) {
        if (!this.nodes.has(id)) {
            throw new Error(`El nodo ${id} no existe`);
        }

        if (this.nodes.size === 1) {
            throw new Error("No se puede eliminar el último nodo");
        }

        for (const edgeId of [...this.adjacency.get(id)]) {
            this.removeEdge(edgeId);
        }

        this.adjacency.delete(id);
        this.nodes.delete(id);

        if (this.office === id) this.office = null;
        if (this.newOffice === id) this.newOffice = null;
    }

    updateNode(id, { x, y, isSource }) {
        const node = this.getNode(id);

        if (!node) throw new Error(`El nodo ${id} no existe`);

        if (!Number.isFinite(x) || !Number.isFinite(y)) {
            throw new Error("Coordenadas inválidas");
        }

        Object.assign(node, { x, y, isSource });

        return node;
    }

    updateCapacity(id, capacity) {
        const edge = this.getEdge(id);

        if (!edge) throw new Error(`La tubería ${id} no existe`);

        if (!Number.isFinite(capacity) || capacity < 0) {
            throw new Error("Capacidad inválida");
        }

        edge.capacity = capacity;
    }

    get nextNodeId() {
        return Math.max(0, ...this.nodes.keys()) + 1;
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

    clone() {
        const graph = new Graph();

        for (const node of this.nodes.values()) {
            const copy = graph.addNode(node);
            if (node.isNew) copy.isNew = true;
        }

        for (const edge of this.edges.values()) {
            const copy = graph.addEdge(edge);
            if (edge.isNew) copy.isNew = true;
        }

        graph.office = this.office;
        graph.newOffice = this.newOffice;
        graph.newNodes = this.newNodes.map(node => ({ ...node }));
        graph.nextEdgeId = this.nextEdgeId;

        return graph;
    }
}
