import { renderNetwork, sectorColor } from "./network.js";
import { downloadFile } from "../core/report.js";

const presets = {
    red: {
        title: "Red de distribución de agua",
        settings: {
            showLengths: true,
            showCapacities: true
        }
    },
    sectores: {
        title: "Sectorización y frescura del agua",
        settings: {
            showSectors: true,
            showFarthest: true
        }
    },
    muestreo: {
        title: "Ruta de muestreo",
        settings: {
            showRoute: true
        }
    },
    expansion: {
        title: "Red después de la expansión",
        settings: {
            showLengths: true,
            showCapacities: true
        }
    }
};

function buildLegend(snapshot, mode) {
    const { sectors } = snapshot;

    if (mode === "sectores") {
        return [
            ...[...sectors.values()].map(sector => ({
                color: sectorColor(sector.source),
                label: `Sector ${sector.source}`
            })),
            { color: "#dc2626", label: "Borde rojo: nodo más lejano" },
            { color: "#dc2626", label: "Línea discontinua: tubería cerrada" }
        ];
    }

    const legend = [
        { color: "#2563eb", label: "Nodo" },
        { color: "#16a34a", label: "Fuente" },
        { color: "#ea580c", label: "Oficina actual" },
        { color: "#9333ea", label: "Oficina propuesta" }
    ];

    if (mode === "muestreo") {
        legend.push(
            { color: "#1d4ed8", label: "Tubería recorrida" },
            { color: "#cbd5e1", label: "Tubería sin recorrer" }
        );
    } else {
        legend.push({
            color: "#94a3b8",
            label: "Tubería"
        });
    }

    if (mode === "expansion") {
        legend.push(
            { color: "#0f766e", label: "Nodo nuevo" },
            { color: "#0f766e", label: "Tubería nueva" }
        );
    }

    return legend;
}

function drawLegend(ctx, legend, width, startY) {
    let x = 40;
    let y = startY;

    ctx.font = "18px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    for (const item of legend) {
        const itemWidth = ctx.measureText(item.label).width + 65;

        if (x + itemWidth > width - 40) {
            x = 40;
            y += 36;
        }

        ctx.fillStyle = item.color;
        ctx.fillRect(x, y - 8, 16, 16);

        ctx.fillStyle = "#334155";
        ctx.fillText(item.label, x + 25, y);

        x += itemWidth;
    }

    return y;
}

export async function exportNetwork(snapshot, fileName, mode) {
    const preset = presets[mode];

    if (!snapshot || !preset) {
        throw new Error("No existe una gráfica disponible.");
    }

    const { graph, sectors, route } = snapshot;

    if (mode === "muestreo" && !route) {
        throw new Error("No existe una ruta de muestreo válida.");
    }

    const settings = {
        showNodeIds: true,
        showCapacities: false,
        showLengths: false,
        showSectors: false,
        showFarthest: false,
        showFlows: false,
        showUtilization: false,
        showRoute: false,
        ...preset.settings
    };

    const width = 2400;
    const height = 1800;

    const canvas = document.createElement("canvas");

    canvas.width = width;
    canvas.height = height;

    const chart = renderNetwork(
        canvas,
        graph,
        settings,
        sectors,
        route,
        {
            responsive: false,
            devicePixelRatio: 1
        }
    );

    try {
        chart.update("none");

        const legend = buildLegend(snapshot, mode);

        const output = document.createElement("canvas");

        output.width = width;
        output.height = height + 360 + legend.length * 36;

        const ctx = output.getContext("2d");

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, output.width, output.height);

        // Encabezado.
        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 36px system-ui";
        ctx.fillText(preset.title, 40, 60);

        ctx.fillStyle = "#64748b";
        ctx.font = "22px system-ui";

        ctx.fillText(
            `${fileName} | ${graph.nodeCount} nodos | ${graph.edgeCount} tuberías`,
            40,
            105
        );

        // Gráfica.
        ctx.drawImage(canvas, 0, 140);

        // Leyenda.
        let y = drawLegend(ctx, legend, width, height + 190);

        y += 50;

        ctx.fillStyle = "#334155";
        ctx.font = "20px system-ui";
        ctx.textAlign = "left";

        if (mode === "sectores") {
            ctx.fillText("Triángulo: fuente de agua", 40, y);

            y += 35;

            for (const sector of sectors.values()) {
                ctx.fillText(
                    `Fuente ${sector.source} | Nodo más lejano: ${sector.farthestNode} | Distancia: ${sector.maxDistance.toFixed(2)}`,
                    40,
                    y
                );

                y += 35;
            }
        }

        if (mode === "muestreo") {
            ctx.fillText(
                `Oficina: ${route.office} | Distancia total: ${route.totalDistance.toFixed(2)} | Pasos: ${route.steps.length}`,
                40,
                y
            );

            y += 35;

            ctx.fillText(
                "Ruta aproximada. R indica las repeticiones de una tubería.",
                40,
                y
            );

            y += 35;
        }

        if (mode === "red" || mode === "expansion") {
            ctx.fillText(
                "C: capacidad de la tubería | L: longitud de la tubería",
                40,
                y
            );

            y += 35;
        }

        // Recortar el espacio blanco sobrante.
        const finalCanvas = document.createElement("canvas");

        finalCanvas.width = width;
        finalCanvas.height = y + 40;

        finalCanvas.getContext("2d").drawImage(output, 0, 0);

        const blob = await new Promise(resolve =>
            finalCanvas.toBlob(resolve, "image/png")
        );

        if (!blob) {
            throw new Error("No se pudo generar la imagen.");
        }

        downloadFile(blob, `${fileName}_${mode}.png`);

    } finally {
        chart.destroy();
    }
}