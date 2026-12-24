import Component from "@glimmer/component";
import { concat, fn } from "@ember/helper";
import { on } from "@ember/modifier";
import { action } from "@ember/object";
import { getOwner } from "@ember/owner";
import didInsert from "@ember/render-modifiers/modifiers/did-insert";
import willDestroy from "@ember/render-modifiers/modifiers/will-destroy";
import { service } from "@ember/service";
import DMenu from "discourse/float-kit/components/d-menu";
import getURL from "discourse/lib/get-url";
import { wantsNewWindow } from "discourse/lib/intercept-click";
import { eq } from "discourse/truth-helpers";
import { i18n } from "discourse-i18n";
import ChatUnreadIndicator from "discourse/plugins/chat/discourse/components/chat/header/icon/unread-indicator" with {
  discourseImport: "optional",
};
import PendingNavigation from "../lib/pending-navigation";
import CjCountBadge from "./cj-count-badge";
import CjMarketMenu from "./cj-market-menu";

const MarketTrigger = <template>
  <button type="button" ...attributes>{{yield}}</button>
</template>;

const MarketLabel = <template>
  <svg class="cj-icon" aria-hidden="true">
    <use href="#cj-storefront"></use>
  </svg>
  <CjCountBadge @type="market" />
  <span class="cj-nav-item__label">
    {{i18n (themePrefix "header_nav.market")}}
  </span>
  <svg class="cj-nav-item__caret" aria-hidden="true">
    <use href="#cj-caret-down"></use>
  </svg>
</template>;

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
 *
 * Meu Comércio opens the client's own menu. Where the catalog lives on another
 * origin its session cannot be read, so the item stays a plain link.
 */
export default class CjHeaderNav extends Component {
  /* The docked topic title needs the whole header width. */
  static shouldRender({ topicInfoVisible }) {
    return !topicInfoVisible;
  }

  @service cjHeader;
  @service currentUser;
  @service router;
  @service site;
  @service siteSettings;

  pending = new PendingNavigation(this.router, () => this.links);

  get productUrl() {
    return (settings.product_url || "").replace(/\/$/, "");
  }

  get links() {
    const product = this.productUrl;
    const username = this.currentUser?.username;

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
        badge: "trades",
      },
      {
        key: "plays",
        href: `${product}/plays`,
        icon: "play-circle",
        badge: "plays",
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

    return this.site.mobileView ? [] : links;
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
    if (wantsNewWindow(event) || event.altKey) {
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
              <svg class="cj-icon" aria-hidden="true">
                <use href={{concat "#cj-" link.icon "-fill"}}></use>
              </svg>
            </span>
            {{#if link.unread}}
              <ChatUnreadIndicator />
            {{/if}}
            {{#if link.badge}}
              <CjCountBadge @type={{link.badge}} />
            {{/if}}
            <span class="cj-nav-item__label">
              {{i18n (themePrefix (concat "header_nav." link.key))}}
            </span>
          </a>
        {{/each}}
        {{#if this.cjHeader.available}}
          <DMenu
            @identifier="cj-market-menu"
            @modalForMobile={{true}}
            @placement="bottom-start"
            @offset={{5}}
            @crossAxisShift={{false}}
            @ariaLabel={{i18n (themePrefix "header_nav.market")}}
            @triggerComponent={{MarketTrigger}}
            class="cj-nav-item {{unless this.currentUser 'requires-auth'}}"
            data-cj-nav="market"
          >
            <:trigger><MarketLabel /></:trigger>
            <:content as |menu|>
              <CjMarketMenu @close={{menu.close}} />
            </:content>
          </DMenu>
        {{else}}
          <a
            class="cj-nav-item {{unless this.currentUser 'requires-auth'}}"
            href={{concat this.productUrl "/profile"}}
            data-cj-nav="market"
          ><MarketLabel /></a>
        {{/if}}
      </nav>
    {{/if}}
  </template>
}
