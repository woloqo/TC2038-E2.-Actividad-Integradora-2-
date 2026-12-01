import { floyd, reconstructPath } from "./floyd.js";

function routeLength(route, distances) {
    let total = 0;

    for (let i = 1; i < route.length; i++) {
        total += distances[route[i - 1]][route[i]];
    }

    return total;
}

function nearestNeighbor(distances, start) {
    const pending = new Set(distances.keys());
    const route = [start];

    pending.delete(start);

    let current = start;

    while (pending.size > 0) {
        let nearest = null;
        let minDistance = Infinity;

        for (const node of pending) {
            if (distances[current][node] < minDistance) {
                nearest = node;
                minDistance = distances[current][node];
            }
        }

        if (nearest === null) {
            throw new Error("No existe una ruta que visite toda la red.");
        }

        route.push(nearest);
        pending.delete(nearest);
        current = nearest;
    }

    route.push(start);

    return route;
}

function reverseSegment(route, i, j) {
    while (i < j) {
        [route[i], route[j]] = [route[j], route[i]];
        i++;
        j--;
    }
}

function twoOptDelta(route, distances, i, j) {
    const a = route[i - 1];
    const b = route[i];
    const c = route[j];
    const d = route[j + 1];

    return distances[a][c] + distances[b][d]
         - distances[a][b] - distances[c][d];
}

function hillClimbing(initialRoute, distances) {
    const route = [...initialRoute];

    while (true) {
        let bestDelta = -1e-9;
        let bestI = null;
        let bestJ = null;

        for (let i = 1; i < route.length - 2; i++) {
            for (let j = i + 1; j < route.length - 1; j++) {
                const delta = twoOptDelta(route, distances, i, j);

                if (delta < bestDelta) {
                    bestDelta = delta;
                    bestI = i;
                    bestJ = j;
                }
            }
        }

        if (bestI === null) break;

        reverseSegment(route, bestI, bestJ);
    }

    return route;
}

function simulatedAnnealing(initialRoute, distances, iterations = 20000) {
    const route = [...initialRoute];
    let bestRoute = [...route];

    let currentCost = routeLength(route, distances);
    let bestCost = currentCost;

    const n = route.length - 2;

    if (n < 2 || currentCost === 0) return bestRoute;

    let temperature = currentCost / n;
    const cooling = Math.pow(0.0001, 1 / iterations);

    for (let k = 0; k < iterations; k++) {
        let i = 1 + Math.floor(Math.random() * n);
        let j = 1 + Math.floor(Math.random() * n);

        if (i > j) [i, j] = [j, i];

        if (i !== j) {
            const delta = twoOptDelta(route, distances, i, j);

            if (delta <= 0 || Math.random() < Math.exp(-delta / temperature)) {
                reverseSegment(route, i, j);
                currentCost = routeLength(route, distances);

                if (currentCost < bestCost) {
                    bestCost = currentCost;
                    bestRoute = [...route];
                }
            }
        }

        temperature *= cooling;
    }

    return bestRoute;
}

export function calculateRoute(graph, office = graph.office, data = floyd(graph)) {
    const { ids, indices, distances } = data;
    const start = indices.get(office);

    if (start === undefined) {
        throw new Error("No existe una oficina valida.");
    }

    const greedy = nearestNeighbor(distances, start);
    const local = hillClimbing(greedy, distances);
    const annealed = simulatedAnnealing(local, distances);
    const optimized = hillClimbing(annealed, distances);

    const order = optimized.map(i => ids[i]);

    const nodes = [office];
    const edges = [];
    const steps = [];

    let totalDistance = 0;

    for (let i = 1; i < order.length; i++) {
        const path = reconstructPath(data, order[i - 1], order[i]);

        if (!path) {
            throw new Error("No se pudo reconstruir el recorrido.");
        }

        for (let j = 0; j < path.edges.length; j++) {
            const edge = graph.getEdge(path.edges[j]);

            nodes.push(path.nodes[j + 1]);
            edges.push(edge.id);

            totalDistance += edge.length;

            steps.push({
                from: path.nodes[j],
                to: path.nodes[j + 1],
                edgeId: edge.id,
                length: edge.length,
                accumulated: totalDistance
            });
        }
    }

    return {
        office,
        order,
        nodes,
        edges,
        steps,
        totalDistance,
        greedyDistance: routeLength(greedy, distances),
        localDistance: routeLength(local, distances),
        annealedDistance: routeLength(annealed, distances)
    };
}
