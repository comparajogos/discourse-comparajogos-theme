import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { concat, fn } from "@ember/helper";
import { on } from "@ember/modifier";
import { action } from "@ember/object";
import didInsert from "@ember/render-modifiers/modifiers/did-insert";
import willDestroy from "@ember/render-modifiers/modifiers/will-destroy";
import { service } from "@ember/service";
import getURL, { withoutPrefix } from "discourse/lib/get-url";
import { wantsNewWindow } from "discourse/lib/intercept-click";
import { eq } from "discourse/truth-helpers";
import { i18n } from "discourse-i18n";
import ChatUnreadIndicator from "discourse/plugins/chat/discourse/components/chat/header/icon/unread-indicator" with {
  discourseImport: "optional",
};

const TabLinks = <template>
  {{#each @links key="key" as |link|}}
    {{#let (eq link.key @active) as |active|}}
      <a
        {{on "click" (fn @select link)}}
        href={{link.href}}
        data-handoff={{link.handoff}}
        class={{unless link.section "raw-link"}}
        rel={{if link.login "nofollow"}}
        data-tab={{link.key}}
        aria-current={{if active "page"}}
      >
        <span class="cj-tab-icon">
          <svg aria-hidden="true"><use
              href={{concat "#cj-" link.icon}}
            ></use></svg>
          {{#each link.parts as |part|}}
            <svg
              class={{concat "tab-" part}}
              viewBox="0 0 256 256"
              aria-hidden="true"
            ><use href={{concat "#cj-" link.icon "-" part}}></use></svg>
          {{else}}
            <svg aria-hidden="true"><use
                href={{concat "#cj-" link.icon "-fill"}}
              ></use></svg>
          {{/each}}
          {{#if link.unread}}<ChatUnreadIndicator />{{/if}}
        </span>
        {{i18n (themePrefix (concat "header_nav." link.key))}}
      </a>
    {{/let}}
  {{/each}}
</template>;

export default class CjTabBar extends Component {
  @service currentUser;
  @service mobileTabBar;
  @service router;
  @service site;
  @service siteSettings;

  @tracked preview;

  get enabled() {
    return (
      settings.show_mobile_tab_bar &&
      this.site.mobileView &&
      settings.product_url
    );
  }

  get docked() {
    return (
      this.siteSettings.mobile_footer_navigation && this.mobileTabBar.enabled
    );
  }

  // Core registers this slot only while its footer is mounted. Add a sibling
  // so the views, their scroll behavior and their lifecycle stay with core.
  get footer() {
    return this.mobileTabBar.viewsSlot?.closest(".mobile-tab-bar");
  }

  @action
  select(link, event) {
    if (wantsNewWindow(event) || event.altKey) {
      return;
    }
    this.showPreview(link.key);
    if (!this.docked || !link.section) {
      return;
    }
    if (this.mobileTabBar.tabs.some(({ key }) => key === link.section)) {
      event.preventDefault();
      this.mobileTabBar.selectTab(link.section);
    }
  }

  get product() {
    return settings.product_url.replace(/\/$/, "");
  }

  get links() {
    const product = this.product;
    const user = this.currentUser?.username;
    const links = [
      { key: "home", handoff: true, href: `${product}/`, icon: "house" },
      {
        key: "forum",
        section: "main",
        href: getURL("/latest"),
        icon: "users-three",
        parts: ["left", "right", "center"],
      },
      {
        key: "plays",
        handoff: Boolean(user),
        href: user
          ? `${product}/plays`
          : `${product}/api/auth/login?returnPath=%2Fplays`,
        icon: "play-circle",
        parts: ["base", "play"],
        login: !user,
      },
      {
        key: "lists",
        handoff: true,
        href: user
          ? `${product}/u/${encodeURIComponent(user)}/lists`
          : `${product}/lists`,
        icon: "list-star",
        parts: ["base", "star"],
      },
    ];
    if (this.siteSettings.chat_enabled) {
      links.push({
        key: "chat",
        section: "chat",
        href: getURL("/chat"),
        icon: "chats-circle",
        parts: ["back", "front"],
        unread: Boolean(user && ChatUnreadIndicator),
      });
    }
    return links;
  }

  get active() {
    if (this.preview) {
      return this.preview;
    }
    const route = this.router.currentRouteName;
    // No route is current until the first page has loaded.
    const chat =
      route && route !== "loading"
        ? route.startsWith("chat")
        : /^\/chat(\/|$)/.test(withoutPrefix(window.location.pathname));
    return chat ? "chat" : "forum";
  }

  @action
  navigate({ destination, signal }) {
    if (destination.sameDocument || signal.aborted) {
      return;
    }
    const link = this.links.find(
      (item) =>
        new URL(item.href, window.location.href).href === destination.url
    );
    if (link) {
      this.showPreview(link.key, signal);
    } else {
      this.resetPreview();
    }
  }

  // Light the tab on tap. Routes only become current once their page has loaded.
  showPreview(key, signal) {
    this.resetPreview();
    this.preview = key;
    this.listeners = new AbortController();
    const options = { signal: this.listeners.signal, capture: true };
    signal?.addEventListener("abort", this.resetPreview, options);
    // WebKit may stop a load silently. Listen only while a preview is visible.
    for (const event of ["pageshow", "click", "native:navigate"]) {
      window.addEventListener(event, this.resetPreview, options);
    }
  }

  @action
  resetPreview() {
    this.listeners?.abort();
    this.preview = null;
  }

  // A route finishing late must not clear a tap that is leaving the forum.
  // The app drops the switch instead, and this view stays.
  @action
  finishRoute() {
    if (
      document.documentElement.hasAttribute("data-native-shell") ||
      this.links.find(({ key }) => key === this.preview)?.section
    ) {
      this.resetPreview();
    }
  }

  // The app opens this view on another tab. Light it before the view shows.
  @action
  arrive({ detail }) {
    const link = this.links.find(
      ({ section, href }) =>
        section && new URL(href, window.location.href).href === detail
    );
    if (link && link.key !== this.active) {
      this.showPreview(link.key);
    }
  }

  @action
  setup() {
    window.addEventListener("native:navigate", this.arrive);
    window.navigation?.addEventListener("navigate", this.navigate);
    this.router.on("routeDidChange", this.finishRoute);
    document.dispatchEvent(new Event("tab-bar:ready"));
  }

  @action
  teardown() {
    window.removeEventListener("native:navigate", this.arrive);
    window.navigation?.removeEventListener("navigate", this.navigate);
    this.router.off("routeDidChange", this.finishRoute);
    this.resetPreview();
  }

  <template>
    {{#if this.enabled}}
      {{#if this.docked}}
        {{#if this.footer}}
          {{#in-element this.footer insertBefore=null}}
            <div
              class="cj-tab-bar cj-tab-bar--docked"
              data-mobile-navigation
              {{didInsert this.setup}}
              {{willDestroy this.teardown}}
            >
              <TabLinks
                @links={{this.links}}
                @active={{this.active}}
                @select={{this.select}}
              />
            </div>
          {{/in-element}}
        {{/if}}
      {{else}}
        <nav
          class="cj-tab-bar"
          data-mobile-navigation
          aria-label={{i18n (themePrefix "header_nav.mobile_label")}}
          {{didInsert this.setup}}
          {{willDestroy this.teardown}}
        >
          <TabLinks
            @links={{this.links}}
            @active={{this.active}}
            @select={{this.select}}
          />
        </nav>
      {{/if}}
    {{/if}}
  </template>
}
