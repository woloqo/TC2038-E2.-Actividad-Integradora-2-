import { parseGraph } from "./core/parser.js";
import { renderNetwork } from "./visualization/network.js";
import { calculateLengths } from "./core/length.js";
import { sectorize } from "./core/sector.js";
import { findFarthestNodes } from "./core/farthest.js";
import { calculateFlows } from "./core/flow.js";
import { calculateRoute } from "./core/route.js";

const state = {
    graph: null,
    chart: null,
    fileName: "",
    warnings: [],
    sectors: new Map(),
    closedEdges: [],
    route: null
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
    elements.fileName.textContent = state.fileName;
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

function loadGraph(text, fileName) {
    const { graph, warnings } = parseGraph(text);
    calculateLengths(graph);
    const { sectors, closedEdges } = sectorize(graph);
    findFarthestNodes(graph, sectors);
    calculateFlows(graph, sectors);

    let route = null;

    try {
        route = calculateRoute(graph);
    } catch (error) {
        warnings.push(`Ruta de muestreo: ${error.message}`);
    }
    state.graph = graph;
    state.warnings = warnings;
    state.fileName = fileName;
    state.sectors = sectors;
    state.closedEdges = closedEdges;
    state.route = route;
    updatePage();
    updateChart();
}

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
