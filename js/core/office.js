import { floyd } from "./floyd.js";

export function rankOffices(graph, data = floyd(graph)) {
    const ranking = data.ids.map((id, i) => {
        const distances = data.distances[i];

        const total = distances.reduce(
            (sum, distance) => sum + distance, 0
        );

        return {
            id,
            total,
            mean: total / distances.length,
            farthest: Math.max(...distances)
        };
    });

    ranking.sort((a, b) => a.total - b.total || a.id - b.id);

    ranking.forEach((office, i) => {
        office.rank = i + 1;
    });

    return {
        ranking,
        current: ranking.find(node => node.id === graph.office),
        proposed: ranking.find(node => node.id === graph.newOffice),
        best: Number.isFinite(ranking[0]?.total) ? ranking[0] : null
    };
}