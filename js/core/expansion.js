import { Graph } from "./graph.js";

export function expandNetwork(original) {
    const graph = original.clone();
    const additions = [];

    let nextId = graph.nextNodeId;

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