export function floyd(graph) {
    const ids = [...graph.nodes.keys()];
    const n = ids.length;
    const indices = new Map(ids.map((id, i) => [id, i]));

    const distances = Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) => i === j ? 0 : Infinity)
    );

    const next = Array.from({ length: n }, () => Array(n).fill(null));
    const edgeIds = Array.from({ length: n }, () => Array(n).fill(null));

    for (const edge of graph.edges.values()) {
        const i = indices.get(edge.from);
        const j = indices.get(edge.to);

        if (edge.length < distances[i][j]) {
            distances[i][j] = distances[j][i] = edge.length;
            next[i][j] = j;
            next[j][i] = i;
            edgeIds[i][j] = edgeIds[j][i] = edge.id;
        }
    }

    for (let k = 0; k < n; k++) {
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
                const distance = distances[i][k] + distances[k][j];

                if (distance < distances[i][j]) {
                    distances[i][j] = distance;
                    next[i][j] = next[i][k];
                }
            }
        }
    }

    return { ids, indices, distances, next, edgeIds };
}

export function reconstructPath(data, from, to) {
    let i = data.indices.get(from);
    const j = data.indices.get(to);

    if (i === undefined || j === undefined) return null;
    if (!Number.isFinite(data.distances[i][j])) return null;

    const nodes = [from];
    const edges = [];

    while (i !== j) {
        const k = data.next[i][j];

        if (k === null || edges.length >= data.ids.length) {
            throw new Error("Camino minimo invalido.");
        }

        edges.push(data.edgeIds[i][k]);
        nodes.push(data.ids[k]);
        i = k;
    }

    return { nodes, edges };
}
