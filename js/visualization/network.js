const colors = {
    node: "#2563eb",
    source: "#16a34a",
    office: "#ea580c",
    newOffice: "#9333ea",
    pipe: "#94a3b8"
};

export function sectorColor(id) {
    if (id === null) return "#999";

    const hue = ((id * 137.508) % 360 + 360) % 360;

    return `hsl(${hue}, 70%, 45%)`;
}

function nodeColor(node, graph, settings) {
    if (settings.showSectors) return sectorColor(node.sector);
    if (node.isNew) return "#0f766e";
    if (node.isSource) return colors.source;
    if (node.id === graph.office) return colors.office;
    if (node.id === graph.newOffice) return colors.newOffice;
    return colors.node;
}

function nodeShape(node, graph) {
    if (node.isSource) return "triangle";
    if (node.isNew) return "rect";
    if (node.id === graph.office) return "rectRounded";
    if (node.id === graph.newOffice) return "rectRot";
    return "circle";
}

function parallelEdges(graph) {
    const groups = new Map();

    for (const edge of graph.edges.values()) {
        const a = Math.min(edge.from, edge.to);
        const b = Math.max(edge.from, edge.to);
        const key = `${a}:${b}`;

        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(edge);
    }

    return [...groups.values()];
}

function networkPlugin(graph, settings, route) {
    const groups = parallelEdges(graph);
    const routeVisits = new Map();

    for (const id of route?.edges ?? []) {
        routeVisits.set(id, (routeVisits.get(id) ?? 0) + 1);
    }

    return {
        id: "pipes",
        beforeDatasetsDraw(chart) {
            const { ctx, scales, chartArea } = chart;
            ctx.save();
            ctx.beginPath();
            ctx.rect(chartArea.left, chartArea.top, chartArea.width, chartArea.height);
            ctx.clip();
            ctx.strokeStyle = colors.pipe;
            ctx.lineWidth = 1.7;
            ctx.font = "10px system-ui";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            for (const group of groups) {
                const a = graph.getNode(group[0].from);
                const b = graph.getNode(group[0].to);
                const x1 = scales.x.getPixelForValue(a.x);
                const y1 = scales.y.getPixelForValue(a.y);
                const x2 = scales.x.getPixelForValue(b.x);
                const y2 = scales.y.getPixelForValue(b.y);
                const dx = x2 - x1;
                const dy = y2 - y1;
                const distance = Math.hypot(dx, dy);

                for (let i = 0; i < group.length; i++) {
                    const edge = group[i];
                    const offset = (i - (group.length - 1) / 2) * 22;
                    let labelX, labelY;
                    ctx.beginPath();

                    if (distance === 0) {
                        const radius = 13 + i * 7;
                        ctx.arc(x1, y1 - radius, radius, 0, Math.PI * 2);
                        labelX = x1;
                        labelY = y1 - 2 * radius;
                    } else {
                        const cx = (x1 + x2) / 2 - dy / distance * offset;
                        const cy = (y1 + y2) / 2 + dx / distance * offset;
                        ctx.moveTo(x1, y1);
                        ctx.quadraticCurveTo(cx, cy, x2, y2);
                        labelX = (x1 + 2 * cx + x2) / 4;
                        labelY = (y1 + 2 * cy + y2) / 4;
                    }

                    ctx.strokeStyle = colors.pipe;
                    ctx.setLineDash([]);

                    if (settings.showSectors) {
                        if (edge.closed) {
                            ctx.strokeStyle = "#dc2626";
                            ctx.setLineDash([5, 5]);
                        } else {
                            ctx.strokeStyle = sectorColor(a.sector);
                        }
                    }

                    const utilization = edge.capacity > 0 ? Math.abs(edge.flow) / edge.capacity : 0;
                    ctx.lineWidth = settings.showUtilization && !edge.closed ? 1.7 + 10 * utilization : 1.7;

                    if (edge.isNew) {
                        ctx.strokeStyle = "#0f766e";
                        ctx.lineWidth = 2.8;
                        ctx.setLineDash([6, 4]);
                    }

                    if (settings.showRoute && route) {
                        const visits = routeVisits.get(edge.id) ?? 0;

                        ctx.strokeStyle = visits > 0 ? "#1d4ed8" : "#e2e8f0";
                        ctx.lineWidth = visits > 0 ? 3 : 1;
                        ctx.setLineDash([]);

                    }

                    ctx.stroke();
                    ctx.setLineDash([]);

                    if (settings.showCapacities || settings.showLengths || settings.showFlows ||
                        (settings.showRoute && routeVisits.has(edge.id))) {
                        const labels = [];

                        if (settings.showCapacities) labels.push(`C: ${edge.capacity}`);
                        if (settings.showLengths) labels.push(`L: ${edge.length.toFixed(2)}`);
                        if (settings.showFlows) labels.push(`F: ${Math.abs(edge.flow).toFixed(2)}/${edge.capacity}`);

                        if (settings.showRoute && routeVisits.has(edge.id)) {
                            labels.push(`R: ${routeVisits.get(edge.id)}x`);

                            if (!settings.showLengths) {
                                labels.push(`L: ${edge.length.toFixed(2)}`);
                            }
                        }

                        if (labels.length > 0) {
                            const label = labels.join(" | ");

                            ctx.save();

                            ctx.font = "500 12px sans-serif";
                            ctx.textAlign = "center";
                            ctx.textBaseline = "middle";

                            const width = ctx.measureText(label).width + 12;

                            ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
                            ctx.beginPath();
                            ctx.roundRect(labelX - width / 2, labelY - 10, width, 20, 4);
                            ctx.fill();

                            ctx.fillStyle = "#1e293b";
                            ctx.fillText(label, labelX, labelY);

                            ctx.restore();
                        }
                    }
                }
            }

            ctx.restore();
        },
        afterDatasetsDraw(chart) {
            if (!settings.showNodeIds) return;

            const { ctx } = chart;
            const elements = chart.getDatasetMeta(0).data;
            const nodes = chart.data.datasets[0].data;
            ctx.save();
            ctx.fillStyle = "#334155";
            ctx.font = "11px system-ui";
            ctx.textAlign = "left";
            ctx.textBaseline = "bottom";

            elements.forEach((point, index) => {
                if (point.skip) return;
                ctx.fillText(String(nodes[index].id), point.x + 8, point.y - 6);
            });

            ctx.restore();
        }
    };
}

export function renderNetwork(canvas, graph, settings, sectors, route, options = {}) {
    if (typeof Chart === "undefined") {
        throw new Error("Chart.js no está disponible. Comprueba tu conexión a internet.");
    }

    const nodes = [...graph.nodes.values()];

    const farthestNodes = new Set(
        [...sectors.values()].map(sector => sector.farthestNode)
    );

    return new Chart(canvas, {
        type: "scatter",
        data: {
            datasets: [{
                label: "Nodos",
                data: nodes,
                pointBackgroundColor: nodes.map(node => nodeColor(node, graph, settings)),
                pointStyle: nodes.map(node => nodeShape(node, graph)),
                pointRadius: nodes.map(node =>
                    node.isNew ||
                    node.isSource ||
                    node.id === graph.office ||
                    node.id === graph.newOffice ? 8 : 5
                ),
                pointHoverRadius: 10,
                pointBorderColor: nodes.map(node =>
                    settings.showFarthest && farthestNodes.has(node.id)
                        ? "#dc2626" : "#fff"
                ),
                pointBorderWidth: nodes.map(node =>
                    settings.showFarthest && farthestNodes.has(node.id)
                        ? 3 : 1.4
                )
            }]
        },
        plugins: [networkPlugin(graph, settings, route)],
        options: {
            responsive: options.responsive ?? true,
            devicePixelRatio: options.devicePixelRatio ?? window.devicePixelRatio,
            maintainAspectRatio: false,
            animation: false,
            layout: { padding: 18 },
            scales: {
                x: {
                    type: "linear",
                    grace: "5%",
                    title: { display: true, text: "Coordenada X" },
                    grid: { color: "#f1f5f9" }
                },
                y: {
                    type: "linear",
                    grace: "5%",
                    title: { display: true, text: "Coordenada Y" },
                    grid: { color: "#f1f5f9" }
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title(items) { return `Nodo ${items[0].raw.id}`; },
                        label(context) {
                            const node = context.raw;
                            const lines = [
                                `X: ${node.x}`,
                                `Y: ${node.y}`,
                                `Fuente: ${node.isSource ? "Sí" : "No"}`
                            ];
                            if (node.isNew) lines.push("Nodo de expansión");
                            if (node.id === graph.office) lines.push("Oficina actual");
                            if (node.id === graph.newOffice) lines.push("Oficina propuesta");
                            if (node.sector !== null) {
                                lines.push(`Sector: ${node.sector}`);
                                lines.push(`Distancia a fuente: ${node.distanceToSource.toFixed(2)}`);
                            }

                            if (farthestNodes.has(node.id)) {
                                lines.push("Nodo más lejano del sector");
                            }
                            return lines;
                        }
                    }
                }
            }
        }
    });
}