document.addEventListener("DOMContentLoaded", function () {
    const canvas = document.getElementById("graphCanvas");
    const ctx = canvas.getContext("2d");

    async function fetchEventData() {
        try {
            const response = await fetch("/api/events");
            const events = await response.json();
            return events;
        } catch (err) {
            console.error("Error fetching event data:", err);
            return [];
        }
    }

    async function resizeCanvas() {
        const pixelRatio = window.devicePixelRatio || 1;
        const width = window.innerWidth * 0.7;
        const height = window.innerHeight * 0.7;

        canvas.width = width * pixelRatio;
        canvas.height = height * pixelRatio;
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(pixelRatio, pixelRatio);

        const events = await fetchEventData();
        drawGraph(width, height, events);
    }

    function drawGraph(width, height, events = []) {
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = "#2a2a40";
        ctx.fillRect(0, 0, width, height);

        const paddingX = 80;
        const paddingY = 60;
        const gridLines = 8;

        // Calculate axis max values with zoom
        const xMaxRaw = events.length > 0 ? Math.max(...events.map(e => e.distance)) : 0.46;
        const yMaxRaw = events.length > 0 ? Math.max(...events.map(e => e.loss)) : 32.0;
        const xMax = xMaxRaw / zoomX;
        const yMax = yMaxRaw / zoomY;

        // Draw grid
        ctx.strokeStyle = "#444";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= gridLines; i++) {
            let x = paddingX + (i * (width - 2 * paddingX) / gridLines);
            ctx.moveTo(x, paddingY);
            ctx.lineTo(x, height - paddingY);
        }
        for (let i = 0; i <= gridLines; i++) {
            let y = height - paddingY - (i * (height - 2 * paddingY) / gridLines);
            ctx.moveTo(paddingX, y);
            ctx.lineTo(width - paddingX, y);
        }
        ctx.stroke();

        // Draw axis labels
        ctx.fillStyle = "white";
        ctx.font = "18px Arial";
        for (let i = 0; i <= gridLines; i++) {
            let xValue = (xMax * i / gridLines).toFixed(4);
            let x = paddingX + (i * (width - 2 * paddingX) / gridLines);
            ctx.fillText(xValue, x - 10, height - paddingY + 30);

            let yValue = (yMax * i / gridLines).toFixed(2);
            let y = height - paddingY - (i * (height - 2 * paddingY) / gridLines);
            ctx.fillText(yValue, paddingX - 50, y + 5);
        }

        ctx.font = "20px Arial";
        ctx.fillText("Distance (km)", width / 2 - 50, height - 5);

        ctx.save();
        ctx.translate(30, height / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText("Loss (dB)", 0, 0);
        ctx.restore();

        // Plot the line graph if events exist
        if (events.length > 0) {
            ctx.strokeStyle = "#00cfd4";
            ctx.lineWidth = 2; // Thin line
            ctx.beginPath();
            events.forEach((event, i) => {
                const x = paddingX + (event.distance / xMax) * (width - 2 * paddingX);
                const y = height - paddingY - (event.loss / yMax) * (height - 2 * paddingY);
                if (i === 0) {
                    ctx.moveTo(x, y); // Start at first point
                } else {
                    ctx.lineTo(x, y); // Draw line to next point
                }
            });
            ctx.stroke(); // Draw the line connecting all points

            // Draw points
            ctx.fillStyle = "#00cfd4";

            events.forEach(event => {
                const x = paddingX + (event.distance / xMax) * (width - 2 * paddingX);
                const y = height - paddingY - (event.loss / yMax) * (height - 2 * paddingY);
                ctx.beginPath();
                ctx.arc(x, y, 2, 0, 2 * Math.PI); // Reduced point size
                ctx.fill();
            });
        }
    }

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    const wavelengths = [1310, 1550];
    const distances = [500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 100000];

    let currentWavelengthIndex = 1;
    let currentDistanceIndex = 0;

    function updateAutoTestLabel() {
        document.getElementById("autoTestHeader").innerText =
            `Auto Test ${wavelengths[currentWavelengthIndex]}nm ${document.getElementById("distance").innerText} 3ns`;
    }

    function changeWavelength(direction) {
        currentWavelengthIndex = (currentWavelengthIndex + direction + wavelengths.length) % wavelengths.length;
        document.getElementById("wavelength").innerText = wavelengths[currentWavelengthIndex] + "nm";
        updateAutoTestLabel();
    }

    function changeDistance(direction) {
        currentDistanceIndex = (currentDistanceIndex + direction + distances.length) % distances.length;
        document.getElementById("distance").innerText =
            (distances[currentDistanceIndex] >= 1000 ? distances[currentDistanceIndex] / 1000 + "km" : distances[currentDistanceIndex] + "m");
        updateAutoTestLabel();
    }

    const autoTestButton = document.querySelector(".header-btn");
    const arrowGroup = document.querySelector(".arrow-group");
    const bottomButtons = document.querySelector(".bottom-buttons");
    const dangerIcon = document.getElementById("danger-icon");
    const graphContainer = document.getElementById("graph-container");
    const tableContainer = document.getElementById("table-container");

    let testStages = [
        "Initializing...",
        "Live Fiber Checking...",
        "Auto Parameter Checking...",
        "Fiber Testing...",
        "Curve Analysis..."
    ];

    let currentStageIndex = 0;
    let testInterval = null;

    function startAutoTest() {
        autoTestButton.innerText = "Stop";
        autoTestButton.style.backgroundColor = "red";
        autoTestButton.style.color = "white";
        autoTestButton.disabled = false;

        arrowGroup.style.visibility = "hidden";
        bottomButtons.style.visibility = "hidden";
        document.getElementById("progress-container").classList.remove("hidden");

        dangerIcon.style.display = "inline";
        currentStageIndex = 0;

        function updateProgress() {
            document.getElementById("progress-text").innerText = testStages[currentStageIndex];
            let progressPercentage = ((currentStageIndex + 1) / testStages.length) * 100;
            document.getElementById("progress-fill").style.width = progressPercentage + "%";

            currentStageIndex++;
            if (currentStageIndex >= testStages.length) {
                clearInterval(testInterval);
                completeAutoTest();
            }
        }

        updateProgress();
        testInterval = setInterval(updateProgress, 2000);
    }

    function completeAutoTest() {
        document.getElementById("progress-container").classList.add("hidden");
        dangerIcon.style.display = "none";

        resetAutoTestButton();
        
        graphContainer.style.display = "block";
        tableContainer.style.display = "block";
    }

    function stopAutoTest() {
        clearInterval(testInterval);

        document.getElementById("progress-container").classList.add("hidden");
        document.getElementById("progress-text").innerText = "";
        dangerIcon.style.display = "none";

        resetAutoTestButton();
    }
    

    function resetAutoTestButton() {
        autoTestButton.innerText = "Auto Test";
        autoTestButton.style.backgroundColor = "#00a383";
        autoTestButton.style.color = "white";
        autoTestButton.disabled = false;

        arrowGroup.style.visibility = "visible";
        bottomButtons.style.visibility = "visible";
    }

    autoTestButton.addEventListener("click", function () {
        if (autoTestButton.innerText === "Auto Test") {
            startAutoTest();
        } else {
            stopAutoTest();
        }
    });

    document.getElementById("prev-wavelength").addEventListener("click", () => changeWavelength(-1));
    document.getElementById("next-wavelength").addEventListener("click", () => changeWavelength(1));
    document.getElementById("prev-distance").addEventListener("click", () => changeDistance(-1));
    document.getElementById("next-distance").addEventListener("click", () => changeDistance(1));

    document.getElementById("wavelength").innerText = wavelengths[currentWavelengthIndex] + "nm";
    document.getElementById("distance").innerText =
        (distances[currentDistanceIndex] >= 1000 ? distances[currentDistanceIndex] / 1000 + "km" : distances[currentDistanceIndex] + "m");
    updateAutoTestLabel();

    let zoomX = 1;
    let zoomY = 1;

    // Example: Zoom In X
    function zoomInX() {
        zoomX *= 1.5;
        resizeCanvas();
    }

    // Example: Zoom Out X
    function zoomOutX() {
        zoomX /= 1.5;
        if (zoomX < 1) zoomX = 1;
        resizeCanvas();
    }

    // Example: Zoom In Y
    function zoomInY() {
        zoomY *= 1.5;
        resizeCanvas();
    }

    // Example: Zoom Out Y
    function zoomOutY() {
        zoomY /= 1.5;
        if (zoomY < 1) zoomY = 1;
        resizeCanvas();
    }
});