import Component from "@glimmer/component";
import { concat, fn } from "@ember/helper";
import { on } from "@ember/modifier";
import { action } from "@ember/object";
import { getOwner } from "@ember/owner";
import didInsert from "@ember/render-modifiers/modifiers/did-insert";
import willDestroy from "@ember/render-modifiers/modifiers/will-destroy";
import { service } from "@ember/service";
import getURL from "discourse/lib/get-url";
import { wantsNewWindow } from "discourse/lib/intercept-click";
import { eq } from "discourse/truth-helpers";
import { i18n } from "discourse-i18n";
import ChatUnreadIndicator from "discourse/plugins/chat/discourse/components/chat/header/icon/unread-indicator" with {
  discourseImport: "optional",
};
import PendingNavigation from "../lib/pending-navigation";

/**
 * The client's `GlobalHeader` navigation, rendered inside Discourse's own header
 * so the forum reads as the same product rather than a linked site.
 *
 * Catalog destinations are built from the `product_url` setting; the forum's own
 * destinations go through `getURL` so they keep Discourse's routing and work at
 * any mount point. Icons come from the Phosphor sprite in `header.html`,
 * matching the `react-icons/pi` glyphs the client uses.
 *
 * The Chat item carries chat's unread indicator, the way the client's own nav
 * item does. It is core's component rather than a count of our own, so the
 * member's `chat_header_indicator_preference` still decides what shows. That
 * makes the header chat icon a second door to the same room, so
 * `_suppressed.scss` hides it.
 */
export default class CjHeaderNav extends Component {
  /* The docked topic title needs the whole header width. */
  static shouldRender({ topicInfoVisible }) {
    return !topicInfoVisible;
  }

  @service currentUser;
  @service router;
  @service site;
  @service siteSettings;

  pending = new PendingNavigation(this.router, () => this.destinations);

  get productUrl() {
    return (settings.product_url || "").replace(/\/$/, "");
  }

  get links() {
    const product = this.productUrl;
    const username = this.currentUser?.username;
    const signIn = getURL("/login");

    const links = [
      {
        key: "forum",
        href: getURL("/latest"),
        icon: "users-three",
        section: "main",
      },
      {
        key: "lists",
        href: username ? `${product}/u/${username}/lists` : `${product}/lists`,
        icon: "list-star",
      },
      {
        key: "plays",
        href: username ? `${product}/u/${username}/plays` : signIn,
        icon: "play-circle",
        requiresAuth: !username,
      },
    ];

    if (this.siteSettings.chat_enabled) {
      links.push({
        key: "chat",
        href: getURL("/chat"),
        icon: "chats-circle",
        section: "chat",
        unread: Boolean(username && ChatUnreadIndicator),
      });
    }

    links.push({
      key: "market",
      href: username ? `${product}/profile` : signIn,
      icon: "storefront",
      caret: true,
      requiresAuth: !username,
    });

    if (this.site.mobileView) {
      return links.filter((link) => link.key === "market");
    }

    return links;
  }

  // Guests are sent to sign in, and Meu Comércio has no current state.
  get destinations() {
    return this.links.filter(
      ({ caret, requiresAuth }) => !caret && !requiresAuth
    );
  }

  get active() {
    if (this.pending.key) {
      return this.pending.key;
    }
    const route = this.router.currentRouteName || "";
    if (route.startsWith("chat")) {
      return "chat";
    }
    return route === "discovery" || route.startsWith("discovery.")
      ? "forum"
      : null;
  }

  @action
  select(link, event) {
    if (
      wantsNewWindow(event) ||
      event.altKey ||
      !this.destinations.some(({ key }) => key === link.key)
    ) {
      return;
    }
    // The drawer opens over this page, so the current item stays.
    const chat = getOwner(this).lookup("service:chat-state-manager");
    if (link.key === "chat" && chat?.isDrawerPreferred) {
      return;
    }
    this.pending.show(link.key);
  }

  @action
  setup() {
    this.pending.start();
  }

  @action
  teardown() {
    this.pending.stop();
  }

  <template>
    {{#if this.productUrl}}
      <nav
        class="cj-header-nav"
        aria-label={{i18n (themePrefix "header_nav.label")}}
        {{didInsert this.setup}}
        {{willDestroy this.teardown}}
      >
        {{#each this.links key="key" as |link|}}
          <a
            {{on "click" (fn this.select link)}}
            class="cj-nav-item
              {{if (eq link.key this.active) 'active'}}
              {{if link.requiresAuth 'requires-auth'}}"
            href={{link.href}}
            data-cj-nav={{link.key}}
            aria-current={{if (eq link.key this.active) "page"}}
          >
            <span class="cj-nav-item__icon">
              <svg class="cj-icon" aria-hidden="true">
                <use href={{concat "#cj-" link.icon}}></use>
              </svg>
              {{#unless link.caret}}
                <svg class="cj-icon" aria-hidden="true">
                  <use href={{concat "#cj-" link.icon "-fill"}}></use>
                </svg>
              {{/unless}}
            </span>
            {{#if link.unread}}
              <ChatUnreadIndicator />
            {{/if}}
            <span class="cj-nav-item__label">
              {{i18n (themePrefix (concat "header_nav." link.key))}}
            </span>
            {{#if link.caret}}
              <svg class="cj-nav-item__caret" aria-hidden="true">
                <use href="#cj-caret-down"></use>
              </svg>
            {{/if}}
          </a>
        {{/each}}
      </nav>
    {{/if}}
  </template>
}
