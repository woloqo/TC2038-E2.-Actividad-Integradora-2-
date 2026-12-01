export function calculateLengths(graph) {
    for (const edge of graph.edges.values()) {
        const from = graph.getNode(edge.from);
        const to = graph.getNode(edge.to);

        edge.length = Math.hypot(
            to.x - from.x,
            to.y - from.y
        );
    }
}