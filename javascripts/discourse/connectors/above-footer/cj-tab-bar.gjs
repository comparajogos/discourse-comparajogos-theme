import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { concat } from "@ember/helper";
import { action } from "@ember/object";
import didInsert from "@ember/render-modifiers/modifiers/did-insert";
import willDestroy from "@ember/render-modifiers/modifiers/will-destroy";
import { service } from "@ember/service";
import getURL from "discourse/lib/get-url";
import { eq } from "discourse/truth-helpers";
import { i18n } from "discourse-i18n";
import ChatUnreadIndicator from "discourse/plugins/chat/discourse/components/chat/header/icon/unread-indicator" with {
  discourseImport: "optional",
};

export default class CjTabBar extends Component {
  @service currentUser;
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

  get product() {
    return settings.product_url.replace(/\/$/, "");
  }

  get links() {
    const product = this.product;
    const user = this.currentUser?.username;
    const links = [
      { key: "home", href: `${product}/`, icon: "house" },
      { key: "forum", href: getURL("/latest"), icon: "users-three" },
      {
        key: "plays",
        href: user
          ? `${product}/plays`
          : `${product}/api/auth/login?returnPath=%2Fplays`,
        icon: "play-circle",
        login: !user,
      },
      {
        key: "lists",
        href: user
          ? `${product}/u/${encodeURIComponent(user)}/lists`
          : `${product}/lists`,
        icon: "list-star",
      },
    ];
    if (this.siteSettings.chat_enabled) {
      links.push({
        key: "chat",
        href: getURL("/chat"),
        icon: "chats-circle",
        unread: Boolean(user && ChatUnreadIndicator),
      });
    }
    return links;
  }

  get active() {
    return (
      this.preview ??
      (this.router.currentRouteName?.startsWith("chat") ? "chat" : "forum")
    );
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
    this.resetPreview();
    if (!link) {
      return;
    }

    this.preview = link.key;
    this.listeners = new AbortController();
    const options = { signal: this.listeners.signal, capture: true };
    signal.addEventListener("abort", this.resetPreview, options);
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

  @action
  setup() {
    window.navigation?.addEventListener("navigate", this.navigate);
  }

  @action
  teardown() {
    window.navigation?.removeEventListener("navigate", this.navigate);
    this.resetPreview();
  }

  <template>
    {{#if this.enabled}}
      <nav
        class="cj-tab-bar"
        data-mobile-navigation
        aria-label={{i18n (themePrefix "header_nav.mobile_label")}}
        {{didInsert this.setup}}
        {{willDestroy this.teardown}}
      >
        {{#each this.links key="key" as |link|}}
          {{#let (eq link.key this.active) as |active|}}
            <a
              href={{link.href}}
              class={{if link.login "raw-link"}}
              rel={{if link.login "nofollow"}}
              data-tab={{link.key}}
              aria-current={{if active "page"}}
            >
              <span class="cj-tab-icon">
                <svg aria-hidden="true"><use
                    href={{concat "#cj-" link.icon (if active "-fill" "")}}
                  ></use></svg>
                {{#if link.unread}}<ChatUnreadIndicator />{{/if}}
              </span>
              {{i18n (themePrefix (concat "header_nav." link.key))}}
            </a>
          {{/let}}
        {{/each}}
      </nav>
    {{/if}}
  </template>
}
