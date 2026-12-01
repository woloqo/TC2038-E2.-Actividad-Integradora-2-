import { Graph } from "./graph.js";

const aliases = new Map([
    ["NODES", "NODES"],
    ["EDGES", "EDGES"],
    ["OFFICE", "OFFICE"],
    ["OFFICES", "OFFICE"],
    ["NEW", "NEW"],
    ["NEWNODES", "NEW"],
    ["NEWOFFICE", "NEW OFFICE"]
]);

function parseNumber(value) {
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) {
        throw new Error(`Número inválido: ${value}`);
    }

    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error(`Número inválido: ${value}`);
    return number;
}

function parseId(value) {
    const id = parseNumber(value);
    if (!Number.isSafeInteger(id)) throw new Error(`Identificador inválido: ${value}`);
    return id;
}

function parseCapacity(value) {
    const capacity = parseNumber(value);
    if (capacity < 0) throw new Error(`Capacidad negativa: ${value}`);
    return capacity;
}

function parseSource(value) {
    const flag = value.toUpperCase();
    if (["1", "TRUE", "T"].includes(flag)) return true;
    if (["0", "FALSE", "F"].includes(flag)) return false;
    throw new Error(`Indicador de fuente inválido: ${value}`);
}

function requireColumns(tokens, count) {
    if (tokens.length !== count) {
        throw new Error(`Se esperaban ${count} columnas; se encontraron ${tokens.length}`);
    }
}

export function parseGraph(text) {
    const graph = new Graph();
    const warnings = [];
    const sections = new Map([
        ["NODES", []],
        ["EDGES", []],
        ["OFFICE", []],
        ["NEW", []],
        ["NEW OFFICE", []]
    ]);

    const seen = new Set();
    const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/);
    let currentSection = null;
    let headerRead = false;
    let declaredNodes = null;
    let declaredEdges = null;

    function warn(line, message) {
        warnings.push(line === null ? message : `Línea ${line}: ${message}`);
    }

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line || line.startsWith("#") || line.startsWith("//")) continue;

        const section = line.match(/^\[([^\]]+)\]$/);
        if (section) {
            headerRead = true;
            const name = section[1].toUpperCase().replace(/[\s_]+/g, "");
            currentSection = aliases.get(name) ?? null;

            if (currentSection === null) warn(i + 1, `Sección desconocida: ${section[1]}`);
            else if (seen.has(currentSection)) warn(i + 1, `Sección repetida: ${section[1]}`);
            else seen.add(currentSection);

            continue;
        }

        const tokens = line.replace(/[,;\t]/g, " ").trim().split(/\s+/);

        if (!headerRead) {
            headerRead = true;
            try {
                requireColumns(tokens, 2);
                const nodes = parseId(tokens[0]);
                const edges = parseId(tokens[1]);
                if (nodes < 0 || edges < 0) throw new Error("Cantidades negativas");
                declaredNodes = nodes;
                declaredEdges = edges;
            } catch (error) {
                warn(i + 1, `Encabezado inválido: ${error.message}`);
            }
            continue;
        }

        if (currentSection === null) {
            warn(i + 1, "Datos fuera de una sección reconocida");
            continue;
        }

        sections.get(currentSection).push({ tokens, lineNumber: i + 1 });
    }

    function process(name, callback) {
        for (const { tokens, lineNumber } of sections.get(name)) {
            try {
                callback(tokens);
            } catch (error) {
                warn(lineNumber, error.message);
            }
        }
    }

    // Procesar nodos antes de tuberías, independientemente del orden del TXT.
    process("NODES", tokens => {
        requireColumns(tokens, 4);
        const [id, x, y, source] = tokens;
        const node = {
            id: parseId(id),
            x: parseNumber(x),
            y: parseNumber(y),
            isSource: parseSource(source)
        };
        graph.addNode(node);
    });

    process("EDGES", tokens => {
        requireColumns(tokens, 3);
        graph.addEdge({
            from: parseId(tokens[0]),
            to: parseId(tokens[1]),
            capacity: parseCapacity(tokens[2])
        });
    });

    process("OFFICE", tokens => {
        requireColumns(tokens, 1);
        if (graph.office !== null) throw new Error("La oficina actual ya fue definida");
        graph.setOffice(parseId(tokens[0]));
    });

    process("NEW", tokens => {
        requireColumns(tokens, 3);
        graph.addNewNode({
            x: parseNumber(tokens[0]),
            y: parseNumber(tokens[1]),
            capacity: parseCapacity(tokens[2])
        });
    });

    process("NEW OFFICE", tokens => {
        requireColumns(tokens, 1);
        if (graph.newOffice !== null) throw new Error("La oficina nueva ya fue definida");
        graph.setNewOffice(parseId(tokens[0]));
    });

    for (const name of sections.keys()) {
        if (!seen.has(name)) warn(null, `Falta la sección [${name}]`);
    }

    if (declaredNodes === null || declaredEdges === null) {
        warn(null, "No hay cantidades declaradas válidas");
    } else {
        if (declaredNodes !== graph.nodeCount) {
            warn(null, `Nodos declarados: ${declaredNodes}; cargados: ${graph.nodeCount}`);
        }
        if (declaredEdges !== graph.edgeCount) {
            warn(null, `Aristas declaradas: ${declaredEdges}; cargadas: ${graph.edgeCount}`);
        }
    }

    if (graph.sourceCount === 0) warn(null, "La red no contiene fuentes");
    if (graph.office === null) warn(null, "La oficina actual no es válida o falta");
    if (graph.newOffice === null) warn(null, "La oficina propuesta no es válida o falta");
    if (graph.nodeCount === 0) throw new Error("El archivo no contiene nodos válidos");

    return { graph, warnings, declaredNodes, declaredEdges };
}
