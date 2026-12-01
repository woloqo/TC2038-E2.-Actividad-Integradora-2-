import { dijkstra } from "./dijkstra.js";

export function sectorize(graph) {
    const sources = graph.getSources().map(node => node.id);
    const sectors = new Map();
    const closedEdges = [];

    const { distances, origins } = dijkstra(graph, sources);

    for (const source of sources) {
        sectors.set(source, {
            source,
            nodes: []
        });
    }

    for (const node of graph.nodes.values()) {
        node.sector = origins.get(node.id);
        node.distanceToSource = distances.get(node.id);

        if (node.sector !== null) {
            sectors.get(node.sector).nodes.push(node.id);
        }
    }

    for (const edge of graph.edges.values()) {
        const from = graph.getNode(edge.from);
        const to = graph.getNode(edge.to);

        edge.closed = from.sector !== to.sector;

        if (edge.closed) closedEdges.push(edge.id);
    }

    return { sectors, closedEdges };
}