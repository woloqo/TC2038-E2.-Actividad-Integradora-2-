export function initializeEditor({ getGraph, onChange, onReset, onError }) {
    const nodeForm = document.getElementById("node-form");
    const edgeForm = document.getElementById("edge-form");
    const officeForm = document.getElementById("office-form");

    const nodeId = document.getElementById("edit-node-id");
    const nodeX = document.getElementById("edit-node-x");
    const nodeY = document.getElementById("edit-node-y");
    const nodeSource = document.getElementById("edit-node-source");

    const edgeId = document.getElementById("edit-edge-id");
    const edgeFrom = document.getElementById("edit-edge-from");
    const edgeTo = document.getElementById("edit-edge-to");
    const edgeCapacity = document.getElementById("edit-edge-capacity");

    const office = document.getElementById("edit-office");
    const newOffice = document.getElementById("edit-new-office");

    const deleteNode = document.getElementById("delete-node");
    const deleteEdge = document.getElementById("delete-edge");

    function execute(callback) {
        try {
            if (!getGraph()) {
                throw new Error("Primero carga una instancia");
            }

            onChange(callback);
        } catch (error) {
            onError(error.message);
        }
    }

    function readNumber(input) {
        if (!input.value.trim()) {
            throw new Error("Completa todos los campos numéricos");
        }

        const value = Number(input.value);

        if (!Number.isFinite(value)) {
            throw new Error("Número inválido");
        }

        return value;
    }

    function fillSelect(select, items, placeholder) {
        select.replaceChildren(new Option(placeholder, ""));

        for (const { value, label } of items) {
            select.add(new Option(label, value));
        }
    }

    function loadNode() {
        const graph = getGraph();

        const node = nodeId.value === ""
            ? null
            : graph?.getNode(Number(nodeId.value));

        nodeX.value = node?.x ?? "";
        nodeY.value = node?.y ?? "";
        nodeSource.checked = node?.isSource ?? false;

        deleteNode.disabled = !node;
    }

    function loadEdge() {
        const graph = getGraph();

        const edge = edgeId.value === ""
            ? null
            : graph?.getEdge(Number(edgeId.value));

        edgeFrom.value = edge?.from ?? "";
        edgeTo.value = edge?.to ?? "";
        edgeCapacity.value = edge?.capacity ?? "";

        edgeFrom.disabled = !!edge;
        edgeTo.disabled = !!edge;

        deleteEdge.disabled = !edge;
    }

    function refresh() {
        const graph = getGraph();

        if (!graph) return;

        const nodes = [...graph.nodes.values()]
            .sort((a, b) => a.id - b.id)
            .map(node => ({
                value: node.id,
                label: `Nodo ${node.id}`
            }));

        const edges = [...graph.edges.values()].map(edge => ({
            value: edge.id,
            label: `${edge.id}: ${edge.from} — ${edge.to}`
        }));

        fillSelect(nodeId, nodes, "Agregar nodo nuevo");
        fillSelect(edgeId, edges, "Agregar tubería nueva");

        fillSelect(edgeFrom, nodes, "Seleccionar origen");
        fillSelect(edgeTo, nodes, "Seleccionar destino");

        fillSelect(office, nodes, "Sin oficina");
        fillSelect(newOffice, nodes, "Sin oficina propuesta");

        office.value = graph.office ?? "";
        newOffice.value = graph.newOffice ?? "";

        loadNode();
        loadEdge();
    }

    nodeId.addEventListener("change", loadNode);
    edgeId.addEventListener("change", loadEdge);

    nodeForm.addEventListener("submit", event => {
        event.preventDefault();

        execute(graph => {
            const data = {
                x: readNumber(nodeX),
                y: readNumber(nodeY),
                isSource: nodeSource.checked
            };

            if (nodeId.value === "") {
                graph.addNode({
                    id: graph.nextNodeId,
                    ...data
                });
            } else {
                graph.updateNode(Number(nodeId.value), data);
            }
        });
    });

    deleteNode.addEventListener("click", () => {
        if (nodeId.value === "") return;

        const id = Number(nodeId.value);

        if (!confirm(`¿Eliminar el nodo ${id} y sus tuberías?`)) return;

        execute(graph => graph.removeNode(id));
    });

    edgeForm.addEventListener("submit", event => {
        event.preventDefault();

        execute(graph => {
            const capacity = readNumber(edgeCapacity);

            if (edgeId.value !== "") {
                graph.updateCapacity(Number(edgeId.value), capacity);
                return;
            }

            if (edgeFrom.value === "" || edgeTo.value === "") {
                throw new Error("Selecciona ambos nodos");
            }

            const from = Number(edgeFrom.value);
            const to = Number(edgeTo.value);

            if (from === to) {
                throw new Error("Selecciona dos nodos diferentes");
            }

            graph.addEdge({ from, to, capacity });
        });
    });

    deleteEdge.addEventListener("click", () => {
        if (edgeId.value === "") return;

        const id = Number(edgeId.value);

        if (!confirm(`¿Eliminar la tubería ${id}?`)) return;

        execute(graph => graph.removeEdge(id));
    });

    officeForm.addEventListener("submit", event => {
        event.preventDefault();

        execute(graph => {
            graph.office = office.value === ""
                ? null
                : Number(office.value);

            graph.newOffice = newOffice.value === ""
                ? null
                : Number(newOffice.value);
        });
    });

    document.getElementById("reset-network")
        .addEventListener("click", () => {
            if (!getGraph()) return;

            if (confirm("¿Restaurar la instancia original?")) {
                onReset();
            }
        });

    return { refresh };
}