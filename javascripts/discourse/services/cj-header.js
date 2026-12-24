import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";
import { isTesting } from "discourse/lib/environment";

const STALE_AFTER = 30_000;
const DEADLINE = 15_000;

/**
 * Counters and the Meu Comércio menu, read from the catalog so both headers
 * follow the same rules. The session cookie is host-only, so this works only
 * when the forum and the catalog share an origin.
 */
export default class CjHeader extends Service {
  @service currentUser;

  @tracked data = null;
  @tracked failed = false;

  refresh = () => {
    if (!document.hidden && Date.now() - this.#attemptedAt > STALE_AFTER) {
      this.load();
    }
  };
  // Coming back from the catalog usually means something was just resolved.
  restore = ({ persisted }) => {
    if (persisted) {
      this.load();
    }
  };
  #pending = null;
  #attemptedAt = 0;
  #idle = null;

  constructor() {
    super(...arguments);
    if (this.available && this.currentUser) {
      document.addEventListener("visibilitychange", this.refresh);
      window.addEventListener("pageshow", this.restore);
      if (isTesting()) {
        this.load();
      } else {
        // Leave the network to the page itself first.
        this.#idle = setTimeout(this.refresh, 1500);
      }
    }
  }

  willDestroy() {
    super.willDestroy(...arguments);
    clearTimeout(this.#idle);
    document.removeEventListener("visibilitychange", this.refresh);
    window.removeEventListener("pageshow", this.restore);
  }

  get product() {
    return (settings.product_url || "").replace(/\/$/, "");
  }

  get available() {
    try {
      return new URL(this.product).origin === window.location.origin;
    } catch {
      return false;
    }
  }

  get counts() {
    return this.data?.counts ?? {};
  }

  load() {
    this.#attemptedAt = Date.now();
    this.#pending ??= this.#fetch().finally(() => (this.#pending = null));
    return this.#pending;
  }

  async #token(retry = true) {
    const response = await fetch(`${this.product}/api/auth/token`, {
      signal: AbortSignal.timeout(DEADLINE),
    });
    if (response.ok) {
      return response.text();
    }
    // The sign-in chain ran but was refused, as when tabs race. The client
    // retries this once too.
    if (
      retry &&
      response.status === 401 &&
      response.url.includes("/api/auth/callback")
    ) {
      return this.#token(false);
    }
    throw new Error(`token responded ${response.status}`);
  }

  async #fetch() {
    try {
      const headers = {};
      if (this.currentUser) {
        headers.Authorization = `Bearer ${await this.#token()}`;
      }
      const response = await fetch(`${this.product}/api/forum-header`, {
        headers,
        signal: AbortSignal.timeout(DEADLINE),
      });
      if (!response.ok) {
        throw new Error(`header responded ${response.status}`);
      }
      const data = await response.json();
      // Impersonation can leave the catalog signed in as somebody else.
      if (data.userId !== (this.currentUser?.id ?? null)) {
        throw new Error("header belongs to another member");
      }
      if (this.isDestroying) {
        return;
      }
      // The catalog leaves out what it could not read.
      this.data = {
        ...this.data,
        ...data,
        counts: { ...this.data?.counts, ...data.counts },
      };
      this.failed = false;
    } catch {
      if (!this.isDestroying) {
        this.failed = true;
      }
    }
  }
}
