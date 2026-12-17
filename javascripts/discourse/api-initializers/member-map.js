import { apiInitializer } from "discourse/lib/api";
import loadScript from "discourse/lib/load-script";

const credit =
  '<a href="https://openfreemap.org/">OpenFreeMap</a> © <a href="https://openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function fitBrazil(map) {
  map.fitBounds(
    [
      [-34, -74],
      [5.4, -34],
    ],
    {
      animate: false,
      paddingTopLeft: [18, 80],
      paddingBottomRight: [18, 28],
    }
  );
}

// Locations builds a new cluster group on every search. Keep its own
// markers (including the user cards, avatar links and native filter).
function regroup(group) {
  if (
    !(group instanceof window.L.MarkerClusterGroup) ||
    group.options.maxClusterRadius === 44
  ) {
    return;
  }
  const members = group.getLayers();
  group.options.maxClusterRadius = 44;
  group.options.showCoverageOnHover = false;
  group.clearLayers();
  group.addLayers(members);
}

async function vectorLayer(map, root, controller) {
  const { signal } = controller;
  const dark = getComputedStyle(root)
    .getPropertyValue("--cj-map-filter")
    .includes("invert");
  const [response] = await Promise.all([
    fetch(
      "https://tiles.openfreemap.org/styles/" + (dark ? "fiord" : "liberty"),
      { signal }
    ),
    loadScript(new URL("/vendor/forum-map-v1.js", window.location.origin).href),
  ]);
  if (!response.ok) {
    return;
  }
  const style = window.cjMapStyle(await response.json(), dark);
  if (signal.aborted || !root.isConnected) {
    return;
  }
  const { L } = window;
  const tiles = [];
  map.eachLayer((layer) => {
    if (layer instanceof L.TileLayer) {
      tiles.push(layer);
    }
  });
  const base = window.MaplibreGLLeaflet.maplibreGL({
    style,
    interactive: false,
    attributionControl: false,
  });
  let credits;
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  signal.addEventListener(
    "abort",
    () => {
      window.clearTimeout(timeout);
      root.classList.remove("cj-vector-map");
      credits?.remove();
      if (!base.getMaplibreMap()) {
        base.onRemove = () => base.getContainer()?.remove();
      }
      base.remove();
      if (root.isConnected) {
        tiles.forEach((tile) => tile.addTo(map));
      }
    },
    { once: true }
  );
  base.addTo(map);
  const gl = base.getMaplibreMap();
  const fail = () => controller.abort();
  gl.once("webglcontextlost", fail);
  gl.on("error", fail);
  gl.once("load", () => {
    if (signal.aborted) {
      return;
    }
    gl.off("error", fail);
    window.clearTimeout(timeout);
    map.setMaxZoom(19);
    map.setMinZoom(1);
    tiles.forEach((tile) => tile.remove());
    root.classList.add("cj-vector-map");
    credits = L.control
      .attribution({ prefix: false, position: "bottomright" })
      .addTo(map);
    credits.addAttribution(credit);
  });
}

function enhance(map, root) {
  const input = root.querySelector(".map-search input[type=text]");
  const controller = new AbortController();
  const reset = () => {
    if (!root.isConnected || input?.value) {
      return;
    }
    if (map.getPane("mapPane").classList.contains("leaflet-zoom-anim")) {
      map.once("zoomend", () => requestAnimationFrame(reset));
      return;
    }
    fitBrazil(map);
  };
  if (input) {
    input.placeholder = "Buscar membro";
    input.setAttribute("aria-label", input.placeholder);
    input.addEventListener("input", () => requestAnimationFrame(reset), {
      signal: controller.signal,
    });
  }
  map.eachLayer(regroup);
  map.on("layeradd", ({ layer }) => regroup(layer));
  requestAnimationFrame(reset);
  vectorLayer(map, root, controller).catch(() => controller.abort());
  return () => {
    controller.abort();
    map.remove();
  };
}

export default apiInitializer((api) => {
  if (!api.container.lookup("service:site-settings").location_users_map) {
    return;
  }
  // Locations loads its own Leaflet lazily. Register before its load callback
  // creates the map, without requesting Leaflet on other forum pages.
  let active;
  function install(event) {
    if (
      event &&
      !event.target?.src?.includes("/discourse-locations/leaflet/leaflet.js")
    ) {
      return;
    }
    if (!window.L?.Map) {
      return;
    }
    document.removeEventListener("load", install, true);
    window.L.Map.addInitHook(function () {
      requestAnimationFrame(() => {
        const root = this.getContainer()?.closest(".users-map-container");
        if (root?.isConnected) {
          active?.dispose();
          active = { root, dispose: enhance(this, root) };
        }
      });
    });
  }
  if (window.L?.Map) {
    install();
  } else {
    document.addEventListener("load", install, true);
  }
  api.onPageChange(() => {
    requestAnimationFrame(() => {
      if (active && !active.root.isConnected) {
        active.dispose();
        active = null;
      }
    });
  });
});
