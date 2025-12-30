const cellWidth = 65;
const cellHeight = 42;
const cellGap = 8;

const svg = d3.select("#ratings-grid");
const tooltip = d3.select("body").append("div").attr("class", "tooltip");

const STORAGE_KEY = "seriesRatingsGrid_v1";
let data = [];

/* =========================
   STORAGE
========================= */
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    data = JSON.parse(saved);
    return true;
  }
  return false;
}

/* =========================
   HELPERS
========================= */
function ratingColor(r) {
  if (r >= 9.7) return "#1DA1F2";
  if (r >= 9.0) return "#186A3B";
  if (r >= 8.0) return "#28B463";
  if (r >= 7.1) return "#F4D03F";
  if (r >= 6.0) return "#F39C12";
  if (r >= 4.1) return "#E74C3C";
  return "#633974";
}

function ratingTextClass(r) {
  if (r >= 9.7 || r >= 9.0 || r < 6.0) return "rating-text-light";
  return "rating-text-dark";
}

/* =========================
   GRID MGMT
========================= */
function updateGridSize(seasons, episodes) {
  const newData = [];
  for (let s = 1; s <= seasons; s++) {
    const existingEpisodes = data.filter(d => d.season === s);
    for (let e = 1; e <= episodes; e++) {
      const existing = existingEpisodes.find(d => d.episode === e);
      newData.push(existing ?? { season: s, episode: e, rating: null });
    }
  }
  data = newData;
  saveData();
}

/* =========================
   RENDER
========================= */
function render() {
  const seasons = d3.max(data, d => d.season);
  const episodes = d3.max(data, d => d.episode);

  svg.attr("width", seasons * (cellWidth + cellGap) + 60)
     .attr("height", episodes * (cellHeight + cellGap) + 80);

  // === Chart Title & Show Name Update ===
  const showNameValue = document.getElementById("showName").value.trim();
  const chartTitleText = showNameValue 
    ? `My ${showNameValue} Custom Rating` 
    : "My Custom Show Rating";
  document.getElementById("chartTitle").textContent = chartTitleText;
  d3.select("#showNameDisplay").text(showNameValue || "");

  /* ====== Season labels ====== */
  const seasonLabels = svg.selectAll(".season-label-group")
    .data(d3.range(1, seasons + 1));

  seasonLabels.join(
  enter => {
    const g = enter.append("g")
      .attr("class", "season-label-group")
      .attr("transform", d => `translate(${(d - 1) * (cellWidth + cellGap) + 40}, 20)`)
      .style("cursor", "pointer")
      .on("click", async (e, seasonNumber) => {
        // OPEN MODAL
        const value = await openModal(`How many episodes for Season ${seasonNumber}?`);
        if (value === null) return; // user cancelled

        const n = parseInt(value);
        if (isNaN(n) || n < 1) {
          alert("Invalid number of episodes! Must be 1 or more.");
          return;
        }

        const existingEpisodes = data.filter(d => d.season === seasonNumber);
        if (n > existingEpisodes.length) {
          for (let e = existingEpisodes.length + 1; e <= n; e++) {
            data.push({ season: seasonNumber, episode: e, rating: null });
          }
        } else if (n < existingEpisodes.length) {
          data = data.filter(d => !(d.season === seasonNumber && d.episode > n));
        }

        saveData();
        render();
      });

    g.append("rect") // hitbox
      .attr("width", cellWidth)
      .attr("height", cellHeight / 2)
      .attr("fill", "transparent");

    g.append("text")
      .attr("x", cellWidth / 2)
      .attr("y", cellHeight / 4)
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "central")
      .attr("class", "label-text")
      .style("font-size", "22px")
      .text(d => `S${d}`);
  },
  update => {
    update.attr("transform", d => `translate(${(d - 1) * (cellWidth + cellGap) + 40}, 20)`);
    update.select("text").text(d => `S${d}`).style("font-size", "22px");
  },
  exit => exit.remove()
);


  /* ====== Episode labels ====== */
  const episodeLabels = svg.selectAll(".episode-label")
    .data(d3.range(1, episodes + 1));

  episodeLabels.join(
    enter => enter.append("text")
      .attr("class", "label-text episode-label")
      .attr("x", 18)
      .attr("y", d => (d - 1) * (cellHeight + cellGap) + 30 + cellHeight / 2 + 20)
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "central")
      .style("font-size", "22px")
      .text(d => `E${d}`),
    update => update
      .attr("y", d => (d - 1) * (cellHeight + cellGap) + 30 + cellHeight / 2 + 20)
      .text(d => `E${d}`),
    exit => exit.remove()
  );

 /* ====== Cells ====== */
const grid = svg.selectAll(".cell")
  .data(data, d => `${d.season}-${d.episode}`);

grid.join(
  enter => {
    const g = enter.append("g").attr("class", "cell")
      .attr("transform", d =>
        `translate(${(d.season - 1) * (cellWidth + cellGap) + 40},
                   ${(d.episode - 1) * (cellHeight + cellGap) + 50})`
      );

    g.append("rect")
      .attr("width", cellWidth)
      .attr("height", cellHeight)
      .attr("rx", 6)
      .attr("fill", d => d.rating === null ? "#ACACAC" : ratingColor(d.rating))
      .style("cursor", "pointer")
      .on("click", async (e, d) => {
        const input = await openModal(
          `Enter rating for Season ${d.season}, Episode ${d.episode}:`,
          true,
          d.rating !== null ? d.rating.toString() : ""
        );

        if (input !== null) {
          let n = parseFloat(input);
          if (isNaN(n) || n <= 0) {
            alert("Invalid rating! Must be greater than 0.");
            return;
          }
          if (n > 10) n /= 10; // convert 1–100 → 0.1–10.0
          d.rating = Math.round(n * 10) / 10;
          saveData();
          render();
        }
      })
      .on("mouseover", (e, d) => {
        tooltip.style("opacity", 1)
          .html(`Season ${d.season}, Episode ${d.episode}<br>Rating: ${d.rating === null ? "?" : d.rating}`)
          .style("left", e.pageX + 10 + "px")
          .style("top", e.pageY + 10 + "px");
      })
      .on("mousemove", (e) => {
        tooltip.style("left", e.pageX + 10 + "px")
          .style("top", e.pageY + 10 + "px");
      })
      .on("mouseout", () => tooltip.style("opacity", 0));

    g.append("text")
      .attr("x", cellWidth / 2)
      .attr("y", cellHeight / 2)
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "central")
      .attr("class", d => d.rating === null ? "rating-unrated" : ratingTextClass(d.rating))
      .style("font-size", "22px")
      .text(d => d.rating === null ? "?" : d.rating.toFixed(1));
  },
  update => {
    update.attr("transform", d =>
      `translate(${(d.season - 1) * (cellWidth + cellGap) + 40},
                 ${(d.episode - 1) * (cellHeight + cellGap) + 50})`
    );
    update.select("rect").attr("fill", d => d.rating === null ? "#ACACAC" : ratingColor(d.rating));
    update.select("text")
      .attr("class", d => d.rating === null ? "rating-unrated" : ratingTextClass(d.rating))
      .style("font-size", "22px")
      .text(d => d.rating === null ? "?" : d.rating.toFixed(1));
  },
  exit => exit.remove()
);

}

/* =========================
   CONTROLS
========================= */
d3.select("#updateGrid").on("click", () => {
  const seasons = parseInt(document.getElementById("numSeasons").value);
  const episodes = parseInt(document.getElementById("numEpisodes").value);
  if (isNaN(seasons) || seasons < 1 || isNaN(episodes) || episodes < 1) {
    alert("Invalid seasons or episodes! Must be 1 or more.");
    return;
  }
  updateGridSize(seasons, episodes);
  render();
});

d3.select("#clearData").on("click", async () => {
  const result = await openModal(
    "Are you sure you want to clear all ratings and reset the grid?",
    false // no input box
  );

  if (result) {
    localStorage.removeItem(STORAGE_KEY);
    updateGridSize(3, 10); // reset to default 3 seasons, 10 episodes
    data.forEach(d => d.rating = null);
    document.getElementById("showName").value = "";
    d3.select("#showNameDisplay").text("");
    render();
  }
});





  localStorage.removeItem(STORAGE_KEY);
  updateGridSize(3, 10);
  data.forEach(d => d.rating = null);
  document.getElementById("showName").value = "";
  d3.select("#showNameDisplay").text("");
  render();
;

/* =========================
   SAVE AS IMAGE
========================= */
d3.select("#saveImage").on("click", () => {
  const unrated = data.some(d => d.rating === null);

  if (unrated) {
    // Show modal confirmation if there are unrated episodes
    openModal(
      "You have unrated episodes. Are you sure you want to save the image?",
      false, // no input field
      "",
      [
        { text: "Cancel", action: () => closeModal() },
        { text: "Save Anyway", action: () => {
            closeModal(true);
            saveImage(); // call the actual save function below
          }
        }
      ]
    );
  } else {
    saveImage();
  }
});

// Helper function for actual saving logic (your original save code)
function saveImage() {
  const chartElement = document.getElementById("chartContainer");
  const seasons = d3.max(data, d => d.season);
  const episodes = d3.max(data, d => d.episode);

  const gridWidth = seasons * (cellWidth + cellGap) + 60;
  const legendItems = chartElement.querySelectorAll(".legend-item");
  let legendWidth = 0;
  if (legendItems.length > 0) {
    const lastItem = legendItems[legendItems.length - 1];
    const rect = lastItem.getBoundingClientRect();
    const containerRect = chartElement.getBoundingClientRect();
    legendWidth = rect.right - containerRect.left + 10;
  }

  const captureWidth = Math.max(gridWidth, legendWidth);
  const captureHeight = episodes * (cellHeight + cellGap) + 100;

  const originalWidth = chartElement.style.width;
  const originalHeight = chartElement.style.height;
  const originalOverflow = chartElement.style.overflow;

  chartElement.style.width = captureWidth + "px";
  chartElement.style.height = captureHeight + "px";
  chartElement.style.overflow = "visible";

  html2canvas(chartElement, {
    backgroundColor: "#0b0b0b",
    scale: 2
  }).then(canvas => {
    chartElement.style.width = originalWidth;
    chartElement.style.height = originalHeight;
    chartElement.style.overflow = originalOverflow;

    const showNameValue = document.getElementById("showName").value.trim();
    const fileName = showNameValue 
      ? `My ${showNameValue} Custom Rating.png` 
      : "My Custom Show Rating.png";

    const pngLink = document.createElement("a");
    pngLink.download = fileName;
    pngLink.href = canvas.toDataURL("image/png");
    pngLink.click();
  });
}


/* =========================
   START SCREEN
========================= */
const startBtn = document.getElementById("startBtn");
const startScreen = document.getElementById("start-screen");
const appRoot = document.getElementById("app-root");

startBtn.addEventListener("click", () => {
  startScreen.classList.add("hidden");
  setTimeout(() => {
    startScreen.style.display = "none";
    appRoot.style.display = "block";
    render();
  }, 400);
});

/* =========================
   INIT
========================= */
if (!loadData()) updateGridSize(3, 10);

const showNameInput = document.getElementById("showName");
const chartTitle = document.getElementById("chartTitle");

showNameInput.addEventListener("input", () => {
  const value = showNameInput.value.trim();
  chartTitle.textContent = value 
    ? `My ${value} Custom Rating` 
    : "My Custom Show Rating";
});
// =====================
// MODAL SYSTEM
// =====================

const modal = document.getElementById("modal");
const modalOverlay = document.getElementById("modalOverlay");
const modalText = document.getElementById("modalText");
const modalInput = document.getElementById("modalInput");
const modalOkBtn = document.getElementById("modalOk");
const modalCancelBtn = document.getElementById("modalCancel");

let modalCallback = null;

/**
 * Opens the modal
 * @param {string} message - Text shown in modal
 * @param {boolean} useInput - Whether to show input box
 * @param {string} defaultValue - Default input value
 * @returns {Promise<any>}
 */
function openModal(message, useInput = true, defaultValue = "") {
  modalText.textContent = message;

  if (useInput && modalInput) {
    modalInput.style.display = "block";
    modalInput.value = defaultValue;
    modalInput.focus();
  } else if (modalInput) {
    modalInput.style.display = "none";
  }

  modal.style.display = "flex";

  return new Promise(resolve => {
    modalCallback = resolve;
  });
}

/**
 * Closes modal and returns result
 * @param {any} result
 */
function closeModal(result) {
  modal.style.display = "none";

  if (modalCallback) {
    modalCallback(result);
    modalCallback = null;
  }
}

// OK button
modalOkBtn.addEventListener("click", () => {
  if (modalInput && modalInput.style.display !== "none") {
    closeModal(modalInput.value);
  } else {
    closeModal(true);
  }
});

// Cancel button
modalCancelBtn.addEventListener("click", () => {
  closeModal(null);
});

// Click outside modal closes it
modalOverlay.addEventListener("click", () => {
  closeModal(null);
});
