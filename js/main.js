import { parseGraph } from "./core/parser.js";
import { renderNetwork } from "./visualization/network.js";
import { calculateLengths } from "./core/length.js";
import { sectorize } from "./core/sector.js";
import { findFarthestNodes } from "./core/farthest.js";
import { calculateFlows } from "./core/flow.js";
import { calculateRoute } from "./core/route.js";
import { expandNetwork } from "./core/expansion.js";
import { rankOffices } from "./core/office.js";
import { floyd } from "./core/floyd.js";
import { generateReport, downloadFile } from "./core/report.js";
import { exportNetwork } from "./visualization/export.js";
import { initializeEditor } from "./core/editor.js";

const state = {
    graph: null,
    chart: null,
    fileName: "",
    warnings: [],
    sectors: new Map(),
    closedEdges: [],
    route: null,
    before: null,
    after: null,
    additions: [],
    officeComparisons: null,
    phase: "antes",
    original: null,
    baseWarnings: [],
    modified: false,
};

const settings = {
    showNodeIds: true,
    showCapacities: false,
    showLengths: false,
    showSectors: false,
    showFarthest: false,
    showFlows: false,
    showUtilization: false,
    showRoute: false,
};

const elements = {
    fileInput: document.getElementById("file-input"),
    instanceSelect: document.getElementById("instance-select"),
    fileName: document.getElementById("file-name"),
    nodeCount: document.getElementById("node-count"),
    edgeCount: document.getElementById("edge-count"),
    sourceCount: document.getElementById("source-count"),
    office: document.getElementById("office-value"),
    newOffice: document.getElementById("new-office-value"),
    newNodes: document.getElementById("new-nodes-value"),
    canvas: document.getElementById("network-chart"),
    emptyState: document.getElementById("empty-state"),
    showNodeIds: document.getElementById("show-node-ids"),
    showCapacities: document.getElementById("show-capacities"),
    nodesTable: document.getElementById("nodes-table"),
    edgesTable: document.getElementById("edges-table"),
    newNodesTable: document.getElementById("new-nodes-table"),
    error: document.getElementById("error-box"),
    warningsPanel: document.getElementById("warnings-panel"),
    warningsTitle: document.getElementById("warnings-title"),
    warningsList: document.getElementById("warnings-list"),
    showLengths: document.getElementById("show-lengths"),
    sectorsTable: document.getElementById("sectors-table"),
    closedEdgesTable: document.getElementById("closed-edges-table"),
    sectorCount: document.getElementById("sector-count"),
    closedCount: document.getElementById("closed-count"),
    showSectors: document.getElementById("show-sectors"),
    showFarthest: document.getElementById("show-farthest"),
    showFlows: document.getElementById("show-flows"),
    showUtilization: document.getElementById("show-utilization"),
    showRoute: document.getElementById("show-route"),
    routeTable: document.getElementById("route-table"),
    routeSequence: document.getElementById("route-sequence"),
    routeTotal: document.getElementById("route-total"),
    routeGreedy: document.getElementById("route-greedy"),
    routeLocal: document.getElementById("route-local"),
    routeAnnealed: document.getElementById("route-annealed"),
    routeCount: document.getElementById("route-count"),
    networkPhase: document.getElementById("network-phase"),
    expansionTable: document.getElementById("expansion-table"),
    officeComparisonTable: document.getElementById("office-comparison-table"),
    officeCandidatesTable: document.getElementById("office-candidates-table"),
    officeVerdict: document.getElementById("office-verdict"),
    exportBefore: document.getElementById("export-before"),
    exportAfter: document.getElementById("export-after"),
    exportImages: document.querySelectorAll("[data-export-image]"),
};

let loadVersion = 0;

function showError(error) {
    elements.error.textContent = error;
    elements.error.hidden = false;
}

function clearError() {
    elements.error.hidden = true;
    elements.error.textContent = "";
}

function fillTable(body, rows) {
    const fragment = document.createDocumentFragment();

    for (const row of rows) {
        const tr = document.createElement("tr");
        for (const value of row) {
            const td = document.createElement("td");
            td.textContent = String(value);
            tr.appendChild(td);
        }
        fragment.appendChild(tr);
    }

    body.replaceChildren(fragment);
}

function updatePage() {
    const graph = state.graph;
    elements.fileName.textContent = state.fileName + (state.modified ? " (modificada)" : "");
    elements.nodeCount.textContent = graph.nodeCount;
    elements.edgeCount.textContent = graph.edgeCount;
    elements.sourceCount.textContent = graph.sourceCount;
    elements.office.textContent = graph.office ?? "—";
    elements.newOffice.textContent = graph.newOffice ?? "—";
    elements.newNodes.textContent = graph.newNodes.length;

    fillTable(elements.nodesTable, [...graph.nodes.values()]
        .sort((a, b) => a.id - b.id)
        .map(node => [
            node.id,
            node.x,
            node.y,
            node.isSource ? "Sí" : "No",
            node.sector ?? "Sin sector"
        ]));

    fillTable(elements.edgesTable, [...graph.edges.values()]
        .map(edge => [
            edge.id,
            edge.from,
            edge.to,
            edge.capacity,
            edge.length.toFixed(2),
            edge.closed ? "Cerrada" : "Abierta",
            `${Math.abs(edge.flow).toFixed(2)} de ${edge.capacity}`,
            edge.capacity > 0
                ? `${(Math.abs(edge.flow) / edge.capacity * 100).toFixed(2)}%`
                : "—"
        ]));

    fillTable(elements.newNodesTable, graph.newNodes
        .map(node => [node.x, node.y, node.capacity]));

    elements.warningsPanel.hidden = state.warnings.length === 0;
    elements.warningsTitle.textContent = `Advertencias (${state.warnings.length})`;
    elements.warningsList.replaceChildren();

    for (const warning of state.warnings) {
        const li = document.createElement("li");
        li.textContent = warning;
        elements.warningsList.appendChild(li);
    }

    elements.sectorCount.textContent = state.sectors.size;
    elements.closedCount.textContent = state.closedEdges.length;

    fillTable(elements.sectorsTable, [...state.sectors.values()]
        .map(sector => [
            sector.source,
            sector.nodes.length,
            sector.nodes.join(", "),
            sector.farthestNode,
            sector.maxDistance.toFixed(2),
            sector.maxFlow.toFixed(2)
        ]));

    fillTable(elements.closedEdgesTable, state.closedEdges
        .map(id => {
            const edge = graph.getEdge(id);

            return [
                edge.id,
                edge.from,
                edge.to,
                edge.length.toFixed(2)
            ];
        }));
    const route = state.route;

    elements.routeSequence.textContent = route
        ? route.nodes.join(" → ")
        : "No existe una ruta valida.";

    elements.routeTotal.textContent =
        route?.totalDistance.toFixed(2) ?? "—";

    elements.routeGreedy.textContent =
        route?.greedyDistance.toFixed(2) ?? "—";

    elements.routeLocal.textContent =
        route?.localDistance.toFixed(2) ?? "—";

    elements.routeAnnealed.textContent =
        route?.annealedDistance.toFixed(2) ?? "—";

    elements.routeCount.textContent =
        route?.steps.length ?? "—";

    fillTable(elements.routeTable, (route?.steps ?? [])
        .map((step, i) => [
            i + 1,
            step.edgeId,
            step.from,
            step.to,
            step.length.toFixed(2),
            step.accumulated.toFixed(2)
        ]));

    updateExpansionPage();
}

function updateChart() {
    if (document.getElementById("view-graph").hidden) {
        state.chart?.destroy();
        state.chart = null;
        return;
    }
    state.chart?.destroy();
    state.chart = null;
    elements.emptyState.hidden = true;
    elements.canvas.hidden = false;

    try {
        state.chart = renderNetwork(elements.canvas, state.graph, settings, state.sectors, state.route);
    } catch (error) {
        elements.canvas.hidden = true;
        elements.emptyState.hidden = false;
        showError(error.message);
    }
}

function modifyNetwork(callback) {
    if (!state.before) return;
    clearError();
    const graph = state.before.graph.clone();
    callback(graph);
    state.modified = true;
    rebuildNetwork(graph, "antes");
}

function resetNetwork() {
    if (!state.original) return;
    clearError();
    state.modified = false;
    rebuildNetwork(state.original.clone(), "antes");
}

function rebuildNetwork(graph, phase = "antes") {
    const warnings = [...state.baseWarnings];
    if (graph.sourceCount === 0) warnings.push("La red no contiene fuentes.");
    if (graph.office === null) warnings.push("La red no tiene oficina actual.");
    if (graph.newOffice === null) warnings.push("La red no tiene oficina propuesta.");

    const before = analyzeGraph(graph);

    let after = null;
    let additions = [];

    try {
        const expanded = expandNetwork(graph);

        after = analyzeGraph(expanded.graph);
        additions = expanded.additions;
    } catch (error) {
        warnings.push(`Expansión: ${error.message}`);
    }

    if (before.routeError) warnings.push(`Ruta original: ${before.routeError}`);
    if (after?.routeError) warnings.push(`Ruta expandida: ${after.routeError}`);

    const unassigned = [...graph.nodes.values()]
        .filter(node => node.sector === null)
        .map(node => node.id);

    if (unassigned.length > 0) warnings.push(`Nodos sin suministro: ${unassigned.join(", ")}`);

    state.before = before;
    state.after = after;
    state.additions = additions;

    state.officeComparisons = {
        antes: evaluateOffices(before),
        despues: after ? evaluateOffices(after) : null
    };

    state.warnings = [...new Set(warnings)];

    elements.networkPhase.disabled = !after;

    usePhase(after ? phase : "antes");

    updateExportButtons();
    editor.refresh();
}

function loadGraph(text, fileName) {
    const { graph, warnings } = parseGraph(text);

    state.original = graph.clone();
    state.baseWarnings = warnings;
    state.fileName = fileName;
    state.modified = false;

    rebuildNetwork(graph, "antes");
}

function analyzeGraph(graph) {
    calculateLengths(graph);

    const { sectors, closedEdges } = sectorize(graph);

    findFarthestNodes(graph, sectors);
    calculateFlows(graph, sectors);

    const paths = floyd(graph);

    let route = null;
    let routeError = null;

    try {
        route = calculateRoute(graph, graph.office, paths);
    } catch (error) {
        routeError = error.message;
    }

    return {
        graph,
        sectors,
        closedEdges,
        paths,
        route,
        routeError
    };
}

function evaluateOffices(snapshot) {
    const { graph, paths } = snapshot;
    const offices = rankOffices(graph, paths);
    const routes = new Map();

    for (const office of [
        offices.current,
        offices.proposed,
        offices.best
    ]) {
        if (!office || routes.has(office.id)) continue;

        try {
            const route = office.id === graph.office
                ? snapshot.route
                : calculateRoute(graph, office.id, paths);

            routes.set(office.id, route);
        } catch {
            routes.set(office.id, null);
        }
    }

    return { ...offices, routes };
}

function usePhase(phase) {
    const snapshot = phase === "despues"
        ? state.after
        : state.before;

    if (!snapshot) return;

    state.phase = phase;
    state.graph = snapshot.graph;
    state.sectors = snapshot.sectors;
    state.closedEdges = snapshot.closedEdges;
    state.route = snapshot.route;

    elements.networkPhase.value = phase;

    updatePage();
    updateChart();
}

function updateExpansionPage() {
    fillTable(elements.expansionTable, state.additions.map(item => [
        item.nodeId,
        item.connectedTo,
        item.edgeId,
        item.capacity,
        item.length.toFixed(2)
    ]));

    const rows = [];

    for (const phase of ["antes", "despues"]) {
        const data = state.officeComparisons?.[phase];

        if (!data) continue;

        for (const [label, office] of [
            ["Actual", data.current],
            ["Propuesta", data.proposed],
            ["Mejor ubicación", data.best]
        ]) {
            if (!office) continue;

            const route = data.routes.get(office.id);

            rows.push([
                phase,
                label,
                office.id,
                office.total.toFixed(2),
                office.rank,
                route?.totalDistance.toFixed(2) ?? "—"
            ]);
        }
    }

    fillTable(elements.officeComparisonTable, rows);

    const selected = state.officeComparisons?.[state.phase];

    fillTable(elements.officeCandidatesTable,
        (selected?.ranking ?? []).map(office => [
            office.rank,
            office.id,
            office.total.toFixed(2),
            office.mean.toFixed(2),
            office.farthest.toFixed(2)
        ])
    );

    if (!selected?.best) {
        elements.officeVerdict.textContent =
            "No existe una oficina que alcance toda la red.";
        return;
    }

    const { best, proposed } = selected;

    elements.officeVerdict.textContent =
        `La mejor ubicación es el nodo ${best.id}.`;

    if (proposed) {
        elements.officeVerdict.textContent +=
            proposed.total === best.total
                ? " La oficina propuesta es óptima según este criterio."
                : ` La oficina propuesta ocupa la posición ${proposed.rank}.`;
    }
}

function instanceName() {
    const name = state.fileName.replace(/\.txt$/i, "");
    return state.modified ? `${name}_editada` : name;
}

function exportReport(phase) {
    const snapshot = phase === "antes"
        ? state.before
        : state.after;

    if (!snapshot) return;

    const name = instanceName();

    const report = generateReport(
        snapshot,
        state.officeComparisons[phase],
        state.additions,
        name,
        phase
    );

    downloadFile(report, `${name}_${phase}.txt`);
}

function updateExportButtons() {
    elements.exportBefore.disabled = !state.before;
    elements.exportAfter.disabled = !state.after;

    for (const button of elements.exportImages) {
        const mode = button.dataset.exportImage;

        if (mode === "expansion") {
            button.disabled = !state.after;
        } else if (mode === "muestreo") {
            button.disabled = !state.before?.route;
        } else {
            button.disabled = !state.before;
        }
    }
}

const editor = initializeEditor({
    getGraph: () => state.before?.graph,
    onChange: modifyNetwork,
    onReset: resetNetwork,
    onError: showError
});

elements.fileInput.addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    const version = ++loadVersion;
    clearError();

    try {
        const text = await file.text();
        if (version !== loadVersion) return;
        loadGraph(text, file.name);
        elements.instanceSelect.value = "";
    } catch (error) {
        if (version === loadVersion) showError(`Error al abrir el TXT: ${error.message}`);
    } finally {
        elements.fileInput.value = "";
    }
});

elements.instanceSelect.addEventListener("change", async event => {
    const instance = event.target.value;
    const version = ++loadVersion;
    clearError();
    if (!instance) return;

    try {
        const response = await fetch(`instancias/${instance}.txt`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const text = await response.text();
        if (version !== loadVersion) return;
        loadGraph(text, `${instance}.txt`);
    } catch (error) {
        if (version === loadVersion) showError(`Error al cargar ${instance}: ${error.message}`);
    }
});

elements.showNodeIds.addEventListener("change", event => {
    settings.showNodeIds = event.target.checked;
    state.chart?.update("none");
});

elements.showCapacities.addEventListener("change", event => {
    settings.showCapacities = event.target.checked;
    state.chart?.update("none");
});

elements.showLengths.addEventListener("change", event => {
    settings.showLengths = event.target.checked;
    state.chart?.update("none");
});

elements.showSectors.addEventListener("change", event => {
    settings.showSectors = event.target.checked;

    if (state.graph) updateChart();
});

elements.showFarthest.addEventListener("change", event => {
    settings.showFarthest = event.target.checked;

    if (state.graph) updateChart();
});

elements.showFlows.addEventListener("change", event => {
    settings.showFlows = event.target.checked;
    state.chart?.update("none");
});

elements.showUtilization.addEventListener("change", event => {
    settings.showUtilization = event.target.checked;
    state.chart?.update("none");
});

elements.showRoute.addEventListener("change", event => {
    settings.showRoute = event.target.checked;
    state.chart?.update("none");
});

elements.networkPhase.addEventListener("change", event => {
    usePhase(event.target.value);
});

elements.exportBefore.addEventListener("click", () => {
    exportReport("antes");
});

elements.exportAfter.addEventListener("click", () => {
    exportReport("despues");
});

for (const button of elements.exportImages) {
    button.addEventListener("click", async () => {
        const mode = button.dataset.exportImage;

        const snapshot = mode === "expansion"
            ? state.after
            : state.before;

        clearError();

        try {
            await exportNetwork(snapshot, instanceName(), mode);
        } catch (error) {
            showError(`Error de exportación: ${error.message}`);
        }
    });
}

const tabs = document.querySelectorAll(".tabs button");

for (const tab of tabs) {
    tab.addEventListener("click", () => {
        for (const button of tabs) {
            const active = button === tab;
            button.setAttribute("aria-pressed", String(active));
            document.getElementById(`view-${button.dataset.view}`).hidden = !active;
        }

        if (tab.dataset.view === "graph" && state.graph) updateChart();
    });
}
