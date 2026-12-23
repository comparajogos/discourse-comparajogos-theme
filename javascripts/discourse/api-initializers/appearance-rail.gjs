import Component from "@glimmer/component";
import { registerDestructor } from "@ember/destroyable";
import { concat, fn } from "@ember/helper";
import { on } from "@ember/modifier";
import { service } from "@ember/service";
import { apiInitializer } from "discourse/lib/api";
import cookie from "discourse/lib/cookie";
import { eq } from "discourse/truth-helpers";
import dIcon from "discourse/ui-kit/helpers/d-icon";
import { i18n } from "discourse-i18n";

const options = [
  { mode: "auto", icon: "desktop" },
  { mode: "dark", icon: "moon" },
  { mode: "light", icon: "sun" },
];

function applyMode(colors, mode) {
  if (mode === "auto") {
    colors.useAutoMode();
  } else if (mode === "dark") {
    colors.forceDarkMode();
  } else if (mode === "light") {
    colors.forceLightMode();
  }
}

class AppearanceRail extends Component {
  @service interfaceColor;

  get mode() {
    return this.interfaceColor.colorMode ?? "auto";
  }

  <template>
    {{#if this.interfaceColor.selectorAvailable}}
      <fieldset class="cj-appearance-rail">
        <legend class="sr-only">{{i18n
            "sidebar.footer.interface_color_selector.title"
          }}</legend>
        {{#each options as |option|}}
          {{#let
            (i18n
              (concat "sidebar.footer.interface_color_selector." option.mode)
            )
            as |modeLabel|
          }}
            <label title={{modeLabel}}>
              <input
                type="radio"
                name="cj-appearance"
                aria-label={{modeLabel}}
                value={{option.mode}}
                checked={{eq this.mode option.mode}}
                {{on "change" (fn applyMode this.interfaceColor option.mode)}}
              />
              {{dIcon option.icon}}
            </label>
          {{/let}}
        {{/each}}
      </fieldset>
    {{/if}}
  </template>
}

export default apiInitializer((api) => {
  api.renderInOutlet("user-menu-tabs-list__after", AppearanceRail);

  // React can change the shared device preference while this page is cached.
  const colors = api.container.lookup("service:interface-color");
  const sync = () => {
    if (!colors.selectorAvailable || document.hidden) {
      return;
    }
    const mode = cookie("forced_color_mode");
    if (mode !== colors.colorMode) {
      applyMode(colors, mode);
    }
  };
  window.addEventListener("pageshow", sync);
  document.addEventListener("visibilitychange", sync);
  registerDestructor(colors, () => {
    window.removeEventListener("pageshow", sync);
    document.removeEventListener("visibilitychange", sync);
  });
});
