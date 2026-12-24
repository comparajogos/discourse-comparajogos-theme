import Component from "@glimmer/component";
import { concat } from "@ember/helper";
import { on } from "@ember/modifier";
import { action } from "@ember/object";
import didInsert from "@ember/render-modifiers/modifiers/did-insert";
import { service } from "@ember/service";
import { wantsNewWindow } from "discourse/lib/intercept-click";
import dIcon from "discourse/ui-kit/helpers/d-icon";
import { i18n } from "discourse-i18n";

const PLACEHOLDERS = [1, 2, 3];

export default class CjMarketMenu extends Component {
  @service cjHeader;

  get menu() {
    return this.cjHeader.data?.market;
  }

  get loading() {
    return !this.cjHeader.data && !this.cjHeader.failed;
  }

  get sections() {
    return this.menu.sections.map(({ title, onboarding, items }) => ({
      title,
      onboarding,
      items: items.map((item) => ({
        ...item,
        href: `${this.cjHeader.product}${item.href}`,
        icon: `cj-ph-regular-${item.icon}`,
        count: item.count > 99 ? "99+" : item.count,
      })),
    }));
  }

  @action
  load() {
    if (!this.cjHeader.data) {
      this.cjHeader.failed = false;
    }
    this.cjHeader.load();
  }

  @action
  closeOnLink(event) {
    if (event.target.closest("a") && !wantsNewWindow(event)) {
      this.args.close();
    }
  }

  <template>
    {{! template-lint-disable no-invalid-interactive }}
    <div
      class="cj-market-menu"
      {{didInsert this.load}}
      {{on "click" this.closeOnLink}}
    >
      <h2 class="cj-market-menu__title">{{i18n
          (themePrefix "header_nav.market")
        }}</h2>
      {{#if this.menu}}
        {{#each this.sections key="@index" as |section|}}
          <div
            class="cj-market-menu__section
              {{if section.onboarding 'is-divided'}}"
          >
            {{#if section.title}}
              <h3 class="cj-market-menu__heading">{{section.title}}</h3>
            {{/if}}
            {{#each section.items key="href" as |item|}}
              <a class="cj-market-menu__item raw-link" href={{item.href}}>
                {{dIcon item.icon}}
                {{item.label}}
                {{#if item.count}}
                  <span
                    class="cj-market-menu__count
                      {{if item.warning 'is-warning'}}"
                  >
                    <span aria-hidden="true">{{item.count}}</span>
                    <span class="sr-only">{{item.countLabel}}</span>
                  </span>
                {{/if}}
              </a>
            {{/each}}
          </div>
        {{/each}}
        <div class="cj-market-menu__help">
          <h3 class="cj-market-menu__heading">{{i18n
              (themePrefix "header_nav.help")
            }}</h3>
          <div class="cj-market-menu__help-links">
            {{#each this.menu.help key="href" as |link|}}
              <a
                href={{link.href}}
                target="_blank"
                rel="noopener noreferrer"
              >{{link.label}}</a>
            {{/each}}
          </div>
        </div>
      {{else if this.loading}}
        <div aria-hidden="true">
          {{#each PLACEHOLDERS as |row|}}
            <div class="cj-market-menu__item" data-row={{row}}>
              <span class="cj-market-menu__placeholder"></span>
            </div>
          {{/each}}
        </div>
      {{else}}
        <a
          class="cj-market-menu__item raw-link"
          href={{concat this.cjHeader.product "/profile"}}
        >
          {{dIcon "cj-ph-regular-storefront"}}
          {{i18n (themePrefix "header_nav.market")}}
        </a>
      {{/if}}
    </div>
  </template>
}
