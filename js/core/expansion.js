import { Graph } from "./graph.js";

function cloneGraph(original) {
    const graph = new Graph();

    for (const node of original.nodes.values()) {
        graph.addNode(node);
    }

    for (const edge of original.edges.values()) {
        graph.addEdge(edge);
    }

    graph.office = original.office;
    graph.newOffice = original.newOffice;
    graph.newNodes = original.newNodes.map(node => ({ ...node }));

    return graph;
}

export function expandNetwork(original) {
    const graph = cloneGraph(original);
    const additions = [];

    let nextId = Math.max(0, ...graph.nodes.keys()) + 1;

    for (const candidate of graph.newNodes) {
        let closest = null;
        let minDistance = Infinity;

        for (const node of graph.nodes.values()) {
            if (node.isSource) continue;

            const distance = Math.hypot(
                node.x - candidate.x,
                node.y - candidate.y
            );

            if (distance < minDistance) {
                closest = node;
                minDistance = distance;
            }
        }

        if (!closest) {
            throw new Error("No existe un nodo disponible para conectar la expansión.");
        }

        const node = graph.addNode({
            id: nextId++,
            x: candidate.x,
            y: candidate.y
        });

        node.isNew = true;

        const edge = graph.addEdge({
            from: closest.id,
            to: node.id,
            capacity: candidate.capacity
        });

        edge.isNew = true;
        edge.length = minDistance;

        additions.push({
            nodeId: node.id,
            connectedTo: closest.id,
            edgeId: edge.id,
            capacity: edge.capacity,
            length: edge.length
        });
    }

    graph.newNodes = [];

    return { graph, additions };
}