import { apiInitializer } from "discourse/lib/api";
import getURL, { withoutPrefix } from "discourse/lib/get-url";

export default apiInitializer((api) => {
  if (!document.documentElement.hasAttribute("data-native-shell")) {
    return;
  }

  const router = api.container.lookup("service:router");
  const historyStore = api.container.lookup("service:history-store");
  const chat = api.container.lookup("service:chat-state-manager");

  // The apps sign in through the browser when they see a request for /login.
  // Google and saved passwords do not work inside them.
  for (const name of ["login", "signup"]) {
    api.modifyClass(
      `route:${name}`,
      (Superclass) =>
        class extends Superclass {
          beforeModel(transition) {
            const login = getURL("/login");
            if (this.currentUser || location.pathname === login) {
              return super.beforeModel(...arguments);
            }
            if (transition.from) {
              transition.abort();
            } else {
              router.replaceWith("/latest");
            }
            location.assign(login);
          }
        }
    );
  }

  let pending;
  window.addEventListener("native:navigate", (event) => {
    if (
      event.defaultPrevented ||
      typeof event.detail !== "string" ||
      !event.detail.startsWith(location.origin + "/")
    ) {
      return;
    }
    const url = new URL(event.detail);
    const current = url.href === location.href;
    const remember = () => {
      if (event.fromShop !== undefined) {
        historyStore.set("opened-from-shop", event.fromShop);
      }
    };
    if (current && !pending) {
      event.preventDefault();
      remember();
      return;
    }
    const { pathname, search, hash } = url;
    // Leave anchors and non-page destinations to normal document navigation.
    if (
      hash ||
      !pathname.startsWith(getURL("/")) ||
      !/^\/(t|chat|latest|c|tag|g|u|live)(\/|$)/.test(withoutPrefix(pathname))
    ) {
      return;
    }
    // On wide screens the router would open the chat drawer, not the page.
    if (
      chat?.isDrawerPreferred &&
      !chat.isFullPageActive &&
      /^\/chat(\/|$)/.test(withoutPrefix(pathname))
    ) {
      return;
    }
    event.preventDefault();
    // Chat and profile routes redirect before their content is ready.
    const transition = router.transitionTo(withoutPrefix(pathname) + search);
    pending = transition;
    event.transition = transition
      .followRedirects()
      .then(remember)
      .finally(() => {
        if (pending === transition) {
          pending = null;
        }
      });
  });
});
