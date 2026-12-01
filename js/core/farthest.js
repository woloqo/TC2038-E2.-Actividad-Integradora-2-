export function findFarthestNodes(graph, sectors) {
    for (const sector of sectors.values()) {
        sector.farthestNode = sector.source;
        sector.maxDistance = 0;

        for (const id of sector.nodes) {
            const node = graph.getNode(id);

            if (node.distanceToSource > sector.maxDistance) {
                sector.farthestNode = id;
                sector.maxDistance = node.distanceToSource;
            }
        }
    }
}