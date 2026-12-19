import { apiInitializer } from "discourse/lib/api";

// The push service worker asks the open page to follow links outside the forum.
export default apiInitializer(() => {
  navigator.serviceWorker?.addEventListener("message", ({ data, ports }) => {
    if (data?.comparaUrl) {
      ports[0]?.postMessage(true);
      window.location.assign(data.comparaUrl);
    }
  });
});
