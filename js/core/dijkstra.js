export function dijkstra(graph, sources, ignoreClosed = false) {
    const distances = new Map();
    const origins = new Map();
    const parents = new Map();
    const visited = new Set();

    for (const id of graph.nodes.keys()) {
        distances.set(id, Infinity);
        origins.set(id, null);
        parents.set(id, null);
    }

    for (const id of sources) {
        distances.set(id, 0);
        origins.set(id, id);
    }

    while (visited.size < graph.nodeCount) {
        let current = null;
        let minDistance = Infinity;

        for (const [id, distance] of distances) {
            if (!visited.has(id) && distance < minDistance) {
                current = id;
                minDistance = distance;
            }
        }

        if (current === null) break;

        visited.add(current);

        for (const { node, edge } of graph.getNeighbors(current)) {
            if (visited.has(node.id)) continue;
            if (ignoreClosed && edge.closed) continue;

            const distance = minDistance + edge.length;

            if (distance < distances.get(node.id)) {
                distances.set(node.id, distance);
                origins.set(node.id, origins.get(current));
                parents.set(node.id, current);
            }
        }
    }

    return { distances, origins, parents };
}