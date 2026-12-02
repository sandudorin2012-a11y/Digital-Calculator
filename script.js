
"use strict";

// ======================================================
// NEXUS CALCULATOR PRO
// Scientific | Programmer | Graphing | Algebra | Matrices
// ======================================================

const $ = id => document.getElementById(id);

if (typeof math === "undefined") {
    alert("Math engine could not load. Check your internet connection and reload.");
    throw new Error("Math.js library is unavailable.");
}

// ------------------------------------------------------
// APPLICATION STATE
// ------------------------------------------------------

const state = {
    mode: "scientific",
    angle: "DEG",
    memory: 0,
    history: [],
    lastResult: 0
};

let expression = $("expression");
let graphCanvas = $("graphCanvas");
let graphContext = graphCanvas.getContext("2d");

const MAX_HISTORY = 50;

// ------------------------------------------------------
// MATHEMATICAL FUNCTIONS
// ------------------------------------------------------

function toRadians(value) {
    return state.angle === "DEG"
        ? value * Math.PI / 180
        : value;
}

function fromRadians(value) {
    return state.angle === "DEG"
        ? value * 180 / Math.PI
        : value;
}

function factorial(value) {
    if (!Number.isInteger(value) || value < 0 || value > 170) {
        throw new Error("Factorial requires an integer from 0 to 170.");
    }

    let result = 1;

    for (let i = 2; i <= value; i++) {
        result *= i;
    }

    return result;
}

function getMathScope() {
    return {
        sin: value => Math.sin(toRadians(value)),
        cos: value => Math.cos(toRadians(value)),
        tan: value => {
            const radians = toRadians(value);

            if (Math.abs(Math.cos(radians)) < 1e-12) {
                throw new Error("Tangent is undefined at this angle.");
            }

            return Math.tan(radians);
        },

        asin: value => fromRadians(Math.asin(value)),
        acos: value => fromRadians(Math.acos(value)),
        atan: value => fromRadians(Math.atan(value)),

        log: value => {
            if (value <= 0) throw new Error("Log requires a positive number.");
            return Math.log10(value);
        },

        ln: value => {
            if (value <= 0) throw new Error("Ln requires a positive number.");
            return Math.log(value);
        },

        sqrt: value => Math.sqrt(value),
        cbrt: value => Math.cbrt(value),
        abs: value => Math.abs(value),
        factorial,
        pi: Math.PI,
        e: Math.E
    };
}

function evaluateExpression(source, extraScope = {}) {
    if (typeof source !== "string" || !source.trim()) {
        throw new Error("Enter an expression first.");
    }

    if (source.length > 500) {
        throw new Error("Expression is too long.");
    }

    const scope = {
        ...getMathScope(),
        ...extraScope
    };

    const result = math.evaluate(source, scope);

    if (typeof result === "number" && !Number.isFinite(result)) {
        throw new Error("Result is undefined or outside the supported range.");
    }

    if (typeof result === "number") {
        return Number(result.toPrecision(12));
    }

    if (typeof result === "string" || typeof result === "boolean") {
        return result;
    }

    throw new Error("This expression does not produce a numeric result.");
}

// ------------------------------------------------------
// HISTORY
// ------------------------------------------------------

function addHistory(label, result) {
    state.history.unshift({
        label: String(label),
        result: String(result),
        time: new Date().toLocaleTimeString()
    });

    state.history = state.history.slice(0, MAX_HISTORY);

    renderHistory();
}

function renderHistory() {
    const list = $("historyList");
    list.replaceChildren();

    if (state.history.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-history";
        empty.textContent = "Your calculations will appear here.";
        list.appendChild(empty);
        return;
    }

    state.history.forEach(item => {
        const row = document.createElement("div");
        row.className = "history-item";

        const label = document.createElement("span");
        label.textContent = item.label;

        const result = document.createElement("strong");
        result.textContent = item.result;

        row.append(label, result);

        row.title = "Click to reuse this result";
        row.style.cursor = "pointer";

        row.addEventListener("click", () => {
            state.mode = "scientific";
            showMode("scientific");
            expression.value = item.result;
            updatePreview("Reused previous result");
        });

        list.appendChild(row);
    });
}

$("clearHistory").addEventListener("click", () => {
    state.history = [];
    renderHistory();
});

// ------------------------------------------------------
// MODE NAVIGATION
// ------------------------------------------------------

function showMode(mode) {
    state.mode = mode;

    document.querySelectorAll(".mode-btn").forEach(button => {
        button.classList.toggle("active", button.dataset.mode === mode);
    });

    document.querySelectorAll(".mode-panel").forEach(panel => {
        panel.classList.toggle("active", panel.id === mode);
    });

    if (mode === "graph") {
        requestAnimationFrame(() => {
            plotGraph();
        });
    }

    if (mode === "programmer") {
        updateBases();
    }
}

document.querySelectorAll(".mode-btn").forEach(button => {
    button.addEventListener("click", () => {
        showMode(button.dataset.mode);
    });
});

// ------------------------------------------------------
// ANGLE MODE
// ------------------------------------------------------

function setAngle(angle) {
    state.angle = angle;

    $("degreeBtn").classList.toggle("active", angle === "DEG");
    $("radianBtn").classList.toggle("active", angle === "RAD");

    $("angleStatus").textContent =
        angle === "DEG" ? "DEGREE MODE" : "RADIAN MODE";

    updatePreview("Angle mode: " + angle);

    if (state.mode === "graph") {
        plotGraph();
    }
}

$("degreeBtn").addEventListener("click", () => setAngle("DEG"));
$("radianBtn").addEventListener("click", () => setAngle("RAD"));

// ------------------------------------------------------
// SCIENTIFIC CALCULATOR
// ------------------------------------------------------

function updatePreview(message) {
    $("expressionPreview").textContent = message;
}

function insertText(text) {
    const start = expression.selectionStart ?? expression.value.length;
    const end = expression.selectionEnd ?? expression.value.length;

    let value = expression.value;

    if (value === "0") {
        value = "";
    }

    expression.value =
        value.slice(0, start) + text + value.slice(end);

    const cursor = start + text.length;

    expression.focus();
    expression.setSelectionRange(cursor, cursor);
}

document.querySelectorAll("[data-insert]").forEach(button => {
    button.addEventListener("click", () => {
        insertText(button.dataset.insert);
    });
});

function clearExpression() {
    expression.value = "0";
    updatePreview("Ready for calculation");
}

function deleteExpression() {
    const start = expression.selectionStart ?? expression.value.length;
    const end = expression.selectionEnd ?? expression.value.length;

    if (start !== end) {
        expression.setRangeText("", start, end, "start");
    } else if (start > 0) {
        expression.setRangeText("", start - 1, start, "start");
    }

    if (!expression.value) {
        expression.value = "0";
    }
}

function calculateScientific() {
    try {
        const source = expression.value.trim();

        const result = evaluateExpression(source);

        state.lastResult = result;

        addHistory(source, result);

        updatePreview("Calculation successful");

        expression.value = String(result);

    } catch (error) {
        updatePreview(error.message || "Invalid expression");
    }
}

function changeSign() {
    const value = expression.value.trim();

    if (value === "0" || value === "") return;

    expression.value = `-(${value})`;
    expression.focus();
}

document.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
        switch (button.dataset.action) {
            case "clear":
                clearExpression();
                break;

            case "delete":
                deleteExpression();
                break;

            case "calculate":
                calculateScientific();
                break;

            case "sign":
                changeSign();
                break;
        }
    });
});

// ------------------------------------------------------
// MEMORY REGISTERS
// ------------------------------------------------------

function getCurrentNumericValue() {
    const value = evaluateExpression(expression.value);

    if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new Error("Memory requires a valid numeric result.");
    }

    return value;
}

function updateMemoryDisplay() {
    $("memoryStatus").textContent =
        state.memory === 0 ? "MEMORY EMPTY" : "MEMORY ACTIVE";
}

document.querySelectorAll("[data-memory]").forEach(button => {
    button.addEventListener("click", () => {
        try {
            switch (button.dataset.memory) {
                case "clear":
                    state.memory = 0;
                    updatePreview("Memory cleared");
                    break;

                case "recall":
                    expression.value = String(state.memory);
                    updatePreview("Memory recalled");
                    break;

                case "add":
                    state.memory += getCurrentNumericValue();
                    updatePreview("Value added to memory");
                    break;

                case "subtract":
                    state.memory -= getCurrentNumericValue();
                    updatePreview("Value subtracted from memory");
                    break;
            }

            updateMemoryDisplay();

        } catch (error) {
            updatePreview(error.message);
        }
    });
});

// ------------------------------------------------------
// SCIENTIFIC KEYBOARD
// ------------------------------------------------------

expression.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();
        calculateScientific();
    }

    if (event.key === "Escape") {
        clearExpression();
    }
});

// ------------------------------------------------------
// PROGRAMMER CALCULATOR
// Uses BigInt to avoid 32-bit truncation.
// ------------------------------------------------------

function parseInteger(value) {
    const source = String(value).trim();

    if (!/^-?\d+$/.test(source)) {
        throw new Error("Enter a valid decimal integer.");
    }

    return BigInt(source);
}

function updateBases() {
    try {
        const number = parseInteger($("programmerInput").value);

        $("binaryValue").textContent = number.toString(2);
        $("octalValue").textContent = number.toString(8);
        $("decimalValue").textContent = number.toString(10);
        $("hexValue").textContent = number.toString(16).toUpperCase();

    } catch (error) {
        $("binaryValue").textContent = "Invalid input";
        $("octalValue").textContent = "—";
        $("decimalValue").textContent = "—";
        $("hexValue").textContent = "—";
    }
}

$("programmerInput").addEventListener("input", updateBases);

function calculateBitwise() {
    try {
        const a = parseInteger($("bitA").value);
        const b = parseInteger($("bitB").value);

        const operation = $("bitwiseOperation").value;

        let result;

        switch (operation) {
            case "and":
                result = a & b;
                break;

            case "or":
                result = a | b;
                break;

            case "xor":
                result = a ^ b;
                break;

            case "left":
                if (b < 0n || b > 10000n) {
                    throw new Error("Shift must be between 0 and 10000.");
                }
                result = a << b;
                break;

            case "right":
                if (b < 0n || b > 10000n) {
                    throw new Error("Shift must be between 0 and 10000.");
                }
                result = a >> b;
                break;

            case "not":
                result = ~a;
                break;

            default:
                throw new Error("Unknown operation.");
        }

        $("bitwiseResult").textContent = result.toString();

        addHistory(
            `BITWISE ${operation.toUpperCase()} (${a}, ${b})`,
            result
        );

    } catch (error) {
        $("bitwiseResult").textContent = error.message;
    }
}

$("bitwiseCalculate").addEventListener("click", calculateBitwise);

$("bitwiseOperation").addEventListener("change", () => {
    const isNot = $("bitwiseOperation").value === "not";
    $("bitBContainer").style.opacity = isNot ? ".4" : "1";
});

// ------------------------------------------------------
// GRAPHING ENGINE
// ------------------------------------------------------

let currentGraph = null;
let graphBounds = {
    xMin: -10,
    xMax: 10,
    yMin: -10,
    yMax: 10
};

function graphDimensions() {
    const rect = graphCanvas.getBoundingClientRect();

    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    graphCanvas.width = Math.round(width * dpr);
    graphCanvas.height = Math.round(height * dpr);

    graphContext.setTransform(dpr, 0, 0, dpr, 0, 0);

    return { width, height };
}

function graphCoordinates(x, y, dimensions) {
    const bounds = graphBounds;

    return {
        x: (x - bounds.xMin) /
            (bounds.xMax - bounds.xMin) * dimensions.width,

        y: dimensions.height -
            (y - bounds.yMin) /
            (bounds.yMax - bounds.yMin) * dimensions.height
    };
}

function drawGraphGrid(dimensions) {
    const ctx = graphContext;
    const { width, height } = dimensions;
    const bounds = graphBounds;

    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = "#091222";
    ctx.fillRect(0, 0, width, height);

    ctx.font = "10px Inter";
    ctx.strokeStyle = "rgba(130,160,200,.12)";
    ctx.lineWidth = 1;

    const xStep = calculateGridStep(bounds.xMax - bounds.xMin);
    const yStep = calculateGridStep(bounds.yMax - bounds.yMin);

    ctx.beginPath();

    for (
        let x = Math.ceil(bounds.xMin / xStep) * xStep;
        x <= bounds.xMax;
        x += xStep
    ) {
        const px = graphCoordinates(x, 0, dimensions).x;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
    }

    for (
        let y = Math.ceil(bounds.yMin / yStep) * yStep;
        y <= bounds.yMax;
        y += yStep
    ) {
        const py = graphCoordinates(0, y, dimensions).y;
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
    }

    ctx.stroke();

    // Axes

    ctx.strokeStyle = "#7187aa";
    ctx.lineWidth = 1.4;
    ctx.beginPath();

    if (bounds.yMin <= 0 && bounds.yMax >= 0) {
        const zeroY = graphCoordinates(0, 0, dimensions).y;
        ctx.moveTo(0, zeroY);
        ctx.lineTo(width, zeroY);
    }

    if (bounds.xMin <= 0 && bounds.xMax >= 0) {
        const zeroX = graphCoordinates(0, 0, dimensions).x;
        ctx.moveTo(zeroX, 0);
        ctx.lineTo(zeroX, height);
    }

    ctx.stroke();

    // Axis labels

    ctx.fillStyle = "#8395b1";

    for (
        let x = Math.ceil(bounds.xMin / xStep) * xStep;
        x <= bounds.xMax;
        x += xStep
    ) {
        if (Math.abs(x) < 1e-10) continue;

        const point = graphCoordinates(x, 0, dimensions);

        if (point.x >= 2 && point.x <= width - 20) {
            ctx.fillText(String(Number(x.toFixed(4))), point.x + 3,
                Math.min(height - 5,
                    Math.max(12, graphCoordinates(0, 0, dimensions).y + 14)));
        }
    }

    for (
        let y = Math.ceil(bounds.yMin / yStep) * yStep;
        y <= bounds.yMax;
        y += yStep
    ) {
        if (Math.abs(y) < 1e-10) continue;

        const point = graphCoordinates(0, y, dimensions);

        if (point.y >= 10 && point.y <= height - 10) {
            ctx.fillText(String(Number(y.toFixed(4))), 5, point.y - 4);
        }
    }
}

function calculateGridStep(range) {
    const rough = range / 10;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
    const normalized = rough / magnitude;

    let step = 1;

    if (normalized >= 5) step = 5;
    else if (normalized >= 2) step = 2;

    return step * magnitude;
}

function plotGraph() {
    try {
        const source = $("graphExpression").value.trim();

        const xMin = Number($("xMin").value);
        const xMax = Number($("xMax").value);

        if (!source) throw new Error("Enter a graph equation.");

        if (
            !Number.isFinite(xMin) ||
            !Number.isFinite(xMax) ||
            xMin >= xMax ||
            xMax - xMin > 100000
        ) {
            throw new Error("Enter a valid X range.");
        }

        currentGraph = math.compile(source);

        graphBounds = {
            xMin,
            xMax,
            yMin: -10,
            yMax: 10
        };

        renderGraph();

        addHistory("GRAPH: y = " + source, "Plotted");

    } catch (error) {
        $("coordinateReadout").textContent = error.message;
    }
}

function renderGraph() {
    const dimensions = graphDimensions();

    drawGraphGrid(dimensions);

    if (!currentGraph) return;

    const ctx = graphContext;
    const { width } = dimensions;

    ctx.strokeStyle = "#45d9ff";
    ctx.lineWidth = 2.4;
    ctx.shadowColor = "#45d9ff";
    ctx.shadowBlur = 9;
    ctx.beginPath();

    let drawing = false;
    let previousY = null;

    const samples = Math.max(500, Math.ceil(width * 2));

    for (let i = 0; i <= samples; i++) {
        const x = graphBounds.xMin +
            (i / samples) * (graphBounds.xMax - graphBounds.xMin);

        let y;

        try {
            y = currentGraph.evaluate({
                ...getMathScope(),
                x
            });

            if (typeof y !== "number" || !Number.isFinite(y)) {
                drawing = false;
                previousY = null;
                continue;
            }

        } catch {
            drawing = false;
            previousY = null;
            continue;
        }

        if (
            y < graphBounds.yMin - 100 ||
            y > graphBounds.yMax + 100
        ) {
            drawing = false;
            previousY = null;
            continue;
        }

        const point = graphCoordinates(x, y, dimensions);

        // Avoid connecting across asymptotes and discontinuities.

        if (
            previousY !== null &&
            Math.abs(point.y - previousY) > dimensions.height * 0.5
        ) {
            drawing = false;
        }

        if (!drawing) {
            ctx.moveTo(point.x, point.y);
            drawing = true;
        } else {
            ctx.lineTo(point.x, point.y);
        }

        previousY = point.y;
    }

    ctx.stroke();
    ctx.shadowBlur = 0;
}

$("plotButton").addEventListener("click", plotGraph);

["graphExpression", "xMin", "xMax"].forEach(id => {
    $(id).addEventListener("keydown", event => {
        if (event.key === "Enter") plotGraph();
    });
});

graphCanvas.addEventListener("mousemove", event => {
    if (!currentGraph) return;

    const rect = graphCanvas.getBoundingClientRect();

    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;

    const x = graphBounds.xMin +
        px / rect.width *
        (graphBounds.xMax - graphBounds.xMin);

    try {
        const y = currentGraph.evaluate({
            ...getMathScope(),
            x
        });

        if (!Number.isFinite(y)) throw new Error();

        $("coordinateReadout").textContent =
            `x = ${x.toFixed(4)}  |  y = ${y.toFixed(4)}`;

    } catch {
        $("coordinateReadout").textContent =
            "Function is undefined at this coordinate.";
    }
});

graphCanvas.addEventListener("mouseleave", () => {
    $("coordinateReadout").textContent = "Move over the graph";
});

if ("ResizeObserver" in window) {
    const graphObserver = new ResizeObserver(() => {
        if (state.mode === "graph") renderGraph();
    });

    graphObserver.observe(graphCanvas);
} else {
    window.addEventListener("resize", () => {
        if (state.mode === "graph") renderGraph();
    });
}

// ------------------------------------------------------
// ALGEBRA: QUADRATIC EQUATION SOLVER
// ------------------------------------------------------

const algebraCard = document.createElement("div");
algebraCard.className = "tool-card";

algebraCard.innerHTML = `
    <h3>Quadratic Equation Solver</h3>
    <p class="helper-text">Solve ax² + bx + c = 0</p>
    <div class="two-inputs">
        <div>
            <label for="coefficientA">COEFFICIENT A</label>
            <input id="coefficientA" type="number" value="1">
        </div>
        <div>
            <label for="coefficientB">COEFFICIENT B</label>
            <input id="coefficientB" type="number" value="-5">
        </div>
    </div>
    <label for="coefficientC" style="margin-top:15px">COEFFICIENT C</label>
    <input id="coefficientC" type="number" value="6">
    <button id="solveQuadratic" class="primary-button">SOLVE EQUATION</button>
    <div class="operation-result">
        <span>SOLUTION</span>
        <strong id="quadraticResult">Enter coefficients to begin.</strong>
    </div>
`;

$("graph").appendChild(algebraCard);

$("solveQuadratic").addEventListener("click", () => {
    const a = Number($("coefficientA").value);
    const b = Number($("coefficientB").value);
    const c = Number($("coefficientC").value);

    const output = $("quadraticResult");

    if (![a, b, c].every(Number.isFinite)) {
        output.textContent = "Enter valid coefficients.";
        return;
    }

    if (a === 0) {
        if (b === 0) {
            output.textContent = c === 0
                ? "Infinitely many solutions."
                : "No solution.";
        } else {
            const root = -c / b;
            output.textContent = `x = ${root}`;
        }
        return;
    }

    const discriminant = b * b - 4 * a * c;

    if (discriminant > 0) {
        const root1 = (-b + Math.sqrt(discriminant)) / (2 * a);
        const root2 = (-b - Math.sqrt(discriminant)) / (2 * a);

        output.textContent =
            `x₁ = ${root1.toPrecision(10)} | x₂ = ${root2.toPrecision(10)}`;

        addHistory(
            `${a}x² + ${b}x + ${c} = 0`,
            `x₁=${root1}, x₂=${root2}`
        );

    } else if (discriminant === 0) {
        const root = -b / (2 * a);
        output.textContent = `One repeated root: x = ${root}`;

        addHistory(`${a}x² + ${b}x + ${c} = 0`, root);

    } else {
        const real = -b / (2 * a);
        const imaginary = Math.sqrt(-discriminant) / Math.abs(2 * a);

        output.textContent =
            `x₁ = ${real.toFixed(6)} + ${imaginary.toFixed(6)}i; ` +
            `x₂ = ${real.toFixed(6)} - ${imaginary.toFixed(6)}i`;

        addHistory(
            `${a}x² + ${b}x + ${c} = 0`,
            "Two complex roots"
        );
    }
});

// ------------------------------------------------------
// MATRIX LABORATORY
// ------------------------------------------------------

function parseMatrix(source) {
    const rows = source.trim().split(/\n+/).map(line =>
        line.trim().split(/[\s,]+/).filter(Boolean).map(Number)
    );

    if (!rows.length || !rows[0].length) {
        throw new Error("Matrix cannot be empty.");
    }

    const columns = rows[0].length;

    if (
        rows.some(row =>
            row.length !== columns ||
            row.some(value => !Number.isFinite(value))
        )
    ) {
        throw new Error("Invalid matrix. Check rows and numbers.");
    }

    if (rows.length > 8 || columns > 8) {
        throw new Error("Maximum matrix size is 8 × 8.");
    }

    return rows;
}

function sameDimensions(A, B) {
    return A.length === B.length &&
        A[0].length === B[0].length;
}

function addMatrices(A, B) {
    if (!sameDimensions(A, B)) {
        throw new Error("Matrix dimensions must match.");
    }

    return A.map((row, i) =>
        row.map((value, j) => value + B[i][j])
    );
}

function subtractMatrices(A, B) {
    if (!sameDimensions(A, B)) {
        throw new Error("Matrix dimensions must match.");
    }

    return A.map((row, i) =>
        row.map((value, j) => value - B[i][j])
    );
}

function multiplyMatrices(A, B) {
    if (A[0].length !== B.length) {
        throw new Error("Columns of A must equal rows of B.");
    }

    return A.map(row =>
        B[0].map((_, column) =>
            row.reduce((sum, value, k) =>
                sum + value * B[k][column], 0
            )
        )
    );
}

function transposeMatrix(A) {
    return A[0].map((_, column) =>
        A.map(row => row[column])
    );
}

function determinant(A) {
    if (A.length !== A[0].length) {
        throw new Error("Determinant requires a square matrix.");
    }

    const n = A.length;

    if (n === 1) return A[0][0];

    if (n === 2) {
        return A[0][0] * A[1][1] -
            A[0][1] * A[1][0];
    }

    let result = 0;

    for (let column = 0; column < n; column++) {
        const minor = A.slice(1).map(row =>
            row.filter((_, index) => index !== column)
        );

        result +=
            (column % 2 === 0 ? 1 : -1) *
            A[0][column] *
            determinant(minor);
    }

    return result;
}

function inverseMatrix(A) {
    if (A.length !== A[0].length) {
        throw new Error("Inverse requires a square matrix.");
    }

    const n = A.length;

    const augmented = A.map((row, i) => [
        ...row,
        ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)
    ]);

    for (let i = 0; i < n; i++) {
        let pivot = i;

        for (let j = i + 1; j < n; j++) {
            if (
                Math.abs(augmented[j][i]) >
                Math.abs(augmented[pivot][i])
            ) {
                pivot = j;
            }
        }

        if (Math.abs(augmented[pivot][i]) < 1e-12) {
            throw new Error("Matrix is singular and has no inverse.");
        }

        [augmented[i], augmented[pivot]] =
            [augmented[pivot], augmented[i]];

        const divisor = augmented[i][i];

        augmented[i] = augmented[i].map(value => value / divisor);

        for (let j = 0; j < n; j++) {
            if (j === i) continue;

            const factor = augmented[j][i];

            augmented[j] = augmented[j].map(
                (value, k) => value - factor * augmented[i][k]
            );
        }
    }

    return augmented.map(row => row.slice(n));
}

function formatMatrix(matrix) {
    if (typeof matrix === "number") {
        return String(Number(matrix.toPrecision(10)));
    }

    return matrix.map(row =>
        "[ " + row.map(value =>
            Number(value.toPrecision(8))
        ).join("    ") + " ]"
    ).join("\n");
}

function calculateMatrix() {
    try {
        const operation = $("matrixOperation").value;
        const A = parseMatrix($("matrixA").value);

        let result;

        switch (operation) {
            case "add":
                result = addMatrices(
                    A,
                    parseMatrix($("matrixB").value)
                );
                break;

            case "subtract":
                result = subtractMatrices(
                    A,
                    parseMatrix($("matrixB").value)
                );
                break;

            case "multiply":
                result = multiplyMatrices(
                    A,
                    parseMatrix($("matrixB").value)
                );
                break;

            case "detA":
                result = determinant(A);
                break;

            case "inverseA":
                result = inverseMatrix(A);
                break;

            case "transposeA":
                result = transposeMatrix(A);
                break;

            default:
                throw new Error("Unknown matrix operation.");
        }

        $("matrixResult").textContent = formatMatrix(result);

        addHistory(
            "MATRIX " + operation.toUpperCase(),
            formatMatrix(result)
        );

    } catch (error) {
        $("matrixResult").textContent = error.message;
    }
}

$("matrixCalculate").addEventListener("click", calculateMatrix);

$("matrixOperation").addEventListener("change", () => {
    const needsB = ["add", "subtract", "multiply"].includes(
        $("matrixOperation").value
    );

    $("matrixBContainer").style.display =
        needsB ? "block" : "none";
});

// ------------------------------------------------------
// INITIALIZATION
// ------------------------------------------------------

function initialize() {
    updateMemoryDisplay();
    updateBases();
    renderHistory();

    showMode("scientific");

    console.log(
        "%c NEXUS CALCULATOR PRO ",
        "background:#398aff;color:white;font-size:16px;padding:8px;"
    );

    console.log("All calculator modules initialized.");
}

initialize();
