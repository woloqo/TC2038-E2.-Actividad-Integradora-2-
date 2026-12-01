const EPSILON = 1e-9;

function bfs(graph, sector) {
    const queue = [sector.source];
    const parents = new Map([[sector.source, null]]);

    for (let i = 0; i < queue.length; i++) {
        const current = queue[i];

        for (const { node, edge } of graph.getNeighbors(current)) {
            if (edge.closed || node.sector !== sector.source) continue;
            if (parents.has(node.id)) continue;

            const direction = edge.from === current ? 1 : -1;
            const residual = edge.capacity - direction * edge.flow;

            if (residual <= EPSILON) continue;

            parents.set(node.id, {
                previous: current,
                edge,
                direction,
                residual
            });

            if (node.id === sector.farthestNode) return parents;

            queue.push(node.id);
        }
    }

    return null;
}

function maxFlow(graph, sector) {
    if (sector.source === sector.farthestNode) return 0;

    let total = 0;
    let parents;

    while ((parents = bfs(graph, sector)) !== null) {
        let current = sector.farthestNode;
        let bottleneck = Infinity;

        // Encontrar capacidad mínima del camino.
        while (current !== sector.source) {
            const step = parents.get(current);

            bottleneck = Math.min(bottleneck, step.residual);
            current = step.previous;
        }

        // Actualizar flujo de las tuberías.
        current = sector.farthestNode;

        while (current !== sector.source) {
            const step = parents.get(current);

            step.edge.flow += step.direction * bottleneck;
            current = step.previous;
        }

        total += bottleneck;
    }

    return total;
}

export function calculateFlows(graph, sectors) {
    for (const edge of graph.edges.values()) {
        edge.flow = 0;
    }

    for (const sector of sectors.values()) {
        sector.maxFlow = maxFlow(graph, sector);
    }
}