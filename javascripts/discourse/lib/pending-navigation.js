import { tracked } from "@glimmer/tracking";
import { bind } from "discourse/lib/decorators";

/**
 * The link being opened, from the click until its page replaces this one.
 * `getLinks` returns `{ key, href, section }`; `section` marks forum routes.
 */
export default class PendingNavigation {
  @tracked key = null;

  constructor(router, getLinks) {
    this.router = router;
    this.getLinks = getLinks;
  }

  start() {
    window.navigation?.addEventListener("navigate", this.navigate);
    this.router.on("routeDidChange", this.finishRoute);
  }

  stop() {
    window.navigation?.removeEventListener("navigate", this.navigate);
    this.router.off("routeDidChange", this.finishRoute);
    this.reset();
  }

  show(key, signal) {
    this.reset();
    this.key = key;
    this.listeners = new AbortController();
    const options = { signal: this.listeners.signal, capture: true };
    signal?.addEventListener("abort", this.reset, options);
    // WebKit may stop a load silently. Listen only while a preview is visible.
    for (const event of ["pageshow", "click", "native:navigate"]) {
      window.addEventListener(event, this.reset, options);
    }
  }

  @bind
  reset() {
    this.listeners?.abort();
    this.key = null;
  }

  @bind
  navigate({ destination, signal }) {
    if (destination.sameDocument || signal.aborted) {
      return;
    }
    const link = this.getLinks().find(
      ({ href }) => new URL(href, window.location.href).href === destination.url
    );
    if (link) {
      this.show(link.key, signal);
    } else {
      this.reset();
    }
  }

  // A route finishing late must not clear a tap that is leaving the forum.
  // The app drops the switch instead, and this view stays.
  @bind
  finishRoute() {
    if (
      document.documentElement.hasAttribute("data-native-shell") ||
      this.getLinks().find(({ key }) => key === this.key)?.section
    ) {
      this.reset();
    }
  }
}
