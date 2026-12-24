import Component from "@glimmer/component";
import { service } from "@ember/service";
import MenuButton from "discourse/components/mobile-tab-bar/menu-button";
import menuInViews from "../lib/views-menu";

/** Core's menu button, at the start of the mobile views row. */
export default class CjForumMenu extends Component {
  @service capabilities;
  @service mobileTabBar;

  get shouldRender() {
    return menuInViews(this.capabilities, this.mobileTabBar);
  }

  <template>
    {{#if this.shouldRender}}
      <MenuButton />
    {{/if}}
  </template>
}
