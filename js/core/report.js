function format(value) {
    return Number.isFinite(value) ? value.toFixed(2) : "N/D";
}

export function generateReport(snapshot, offices, additions, fileName, phase) {
    const { graph, sectors, closedEdges, route } = snapshot;
    const lines = [];

    const section = (number, title) => {
        lines.push("", "=".repeat(72));
        lines.push(`${number}. ${title}`);
        lines.push("=".repeat(72), "");
    };

    const table = (headers, rows) => {
        lines.push(headers.join("\t"));

        for (const row of rows) {
            lines.push(row.join("\t"));
        }
    };

    lines.push(
        "WATERNETWORKS",
        `Instancia: ${fileName}`,
        `Estado: ${phase.toUpperCase()} DE LA EXPANSIÓN`
    );

    // Punto 1: Datos originales.
    section(1, "DATOS DE LA RED");

    lines.push(
        `Nodos: ${graph.nodeCount}`,
        `Tuberías: ${graph.edgeCount}`,
        `Fuentes: ${graph.sourceCount}`,
        `Oficina actual: ${graph.office ?? "N/D"}`,
        `Oficina propuesta: ${graph.newOffice ?? "N/D"}`,
        ""
    );

    table(
        ["ID", "X", "Y", "Fuente"],
        [...graph.nodes.values()].map(node => [
            node.id,
            node.x,
            node.y,
            node.isSource ? "Sí" : "No"
        ])
    );

    lines.push("", "Nodos pendientes de expansión:");

    table(
        ["X", "Y", "Capacidad"],
        graph.newNodes.map(node => [
            node.x,
            node.y,
            node.capacity
        ])
    );

    // Punto 2: Longitudes.
    section(2, "LONGITUD DE LAS TUBERÍAS");

    table(
        ["ID", "Desde", "Hasta", "Capacidad", "Longitud"],
        [...graph.edges.values()].map(edge => [
            edge.id,
            edge.from,
            edge.to,
            edge.capacity,
            format(edge.length)
        ])
    );

    // Punto 3: Sectorización.
    section(3, "SECTORIZACIÓN");

    for (const sector of sectors.values()) {
        lines.push(
            `Fuente: ${sector.source}`,
            `Cantidad de nodos: ${sector.nodes.length}`,
            `Nodos: ${sector.nodes.join(", ")}`,
            ""
        );
    }

    const unassigned = [...graph.nodes.values()]
        .filter(node => node.sector === null)
        .map(node => node.id);

    lines.push(
        `Nodos sin sector: ${unassigned.join(", ") || "Ninguno"}`,
        `Tuberías cerradas: ${closedEdges.length}`,
        ""
    );

    table(
        ["ID", "Desde", "Hasta", "Longitud"],
        closedEdges.map(id => {
            const edge = graph.getEdge(id);

            return [
                edge.id,
                edge.from,
                edge.to,
                format(edge.length)
            ];
        })
    );

    // Punto 4: Frescura.
    section(4, "FRESCURA DEL AGUA");

    table(
        ["Fuente", "Nodo más lejano", "Distancia máxima"],
        [...sectors.values()].map(sector => [
            sector.source,
            sector.farthestNode,
            format(sector.maxDistance)
        ])
    );

    // Punto 5: Flujo máximo.
    section(5, "FLUJO MÁXIMO");

    for (const sector of sectors.values()) {
        lines.push(
            `Origen: ${sector.source}`,
            `Destino: ${sector.farthestNode}`,
            `Flujo máximo: ${format(sector.maxFlow)}`,
            ""
        );

        const edges = [...graph.edges.values()].filter(edge =>
            !edge.closed &&
            graph.getNode(edge.from).sector === sector.source &&
            graph.getNode(edge.to).sector === sector.source
        );

        table(
            ["ID", "Desde", "Hasta", "Flujo utilizado", "Utilización"],
            edges.map(edge => [
                edge.id,
                edge.from,
                edge.to,
                `${format(Math.abs(edge.flow))} de ${edge.capacity}`,
                edge.capacity > 0
                    ? `${format(Math.abs(edge.flow) / edge.capacity * 100)}%`
                    : "N/D"
            ])
        );

        lines.push("");
    }

    // Punto 6: Muestreo.
    section(6, "RUTA DE MUESTREO");

    if (route) {
        lines.push(
            `Oficina: ${route.office}`,
            `Distancia Greedy: ${format(route.greedyDistance)}`,
            `Distancia Hill Climbing: ${format(route.localDistance)}`,
            `Distancia Simulated Annealing: ${format(route.annealedDistance)}`,
            `Distancia final: ${format(route.totalDistance)}`,
            `Tuberías recorridas: ${route.steps.length}`,
            "",
            "Orden de visita:",
            route.order.join(" -> "),
            "",
            "Recorrido real:",
            route.nodes.join(" -> "),
            ""
        );

        table(
            ["Paso", "Tubería", "Desde", "Hasta", "Longitud", "Acumulado"],
            route.steps.map((step, i) => [
                i + 1,
                step.edgeId,
                step.from,
                step.to,
                format(step.length),
                format(step.accumulated)
            ])
        );

        lines.push(
            "",
            "La ruta es aproximada; no garantiza el óptimo global."
        );
    } else {
        lines.push("No existe una ruta válida.");
    }

    // Punto 7: Expansión.
    section(7, "EXPANSIÓN Y EVALUACIÓN DE OFICINAS");

    if (phase === "despues") {
        table(
            ["Nodo nuevo", "Conectado a", "Tubería", "Capacidad", "Longitud"],
            additions.map(item => [
                item.nodeId,
                item.connectedTo,
                item.edgeId,
                item.capacity,
                format(item.length)
            ])
        );
    } else {
        lines.push("Red original, sin conexiones nuevas incorporadas.");
    }

    lines.push(
        "",
        "Criterio de selección de oficina:",
        "Minimizar la suma de distancias mínimas a todos los nodos.",
        ""
    );

    if (offices) {
        table(
            ["Oficina", "Nodo", "Suma de distancias", "Posición", "Ruta"],
            [
                ["Actual", offices.current],
                ["Propuesta", offices.proposed],
                ["Mejor ubicación", offices.best]
            ]
                .filter(([, office]) => office)
                .map(([label, office]) => [
                    label,
                    office.id,
                    format(office.total),
                    office.rank,
                    format(offices.routes.get(office.id)?.totalDistance)
                ])
        );

        lines.push("", "Ranking completo de ubicaciones:", "");

        table(
            ["Posición", "Nodo", "Suma", "Promedio", "Distancia máxima"],
            offices.ranking.map(office => [
                office.rank,
                office.id,
                format(office.total),
                format(office.mean),
                format(office.farthest)
            ])
        );

        if (offices.best) {
            lines.push(
                "",
                `Mejor ubicación: nodo ${offices.best.id}.`
            );

            if (offices.proposed) {
                lines.push(
                    offices.proposed.total === offices.best.total
                        ? "La oficina propuesta es óptima según este criterio."
                        : `La oficina propuesta ocupa la posición ${offices.proposed.rank}.`
                );
            }
        } else {
            lines.push("", "No existe una oficina que alcance toda la red.");
        }
    }

    lines.push(
        "",
        "La centralidad mide accesibilidad, no la longitud óptima",
        "de un circuito cerrado de muestreo.",
        "",
        "FIN DEL REPORTE"
    );

    return lines.join("\n");
}

export function downloadFile(content, fileName, type = "text/plain;charset=utf-8") {
    const blob = content instanceof Blob
        ? content
        : new Blob([content], { type });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}