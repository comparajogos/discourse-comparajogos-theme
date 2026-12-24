import Component from "@glimmer/component";
import { service } from "@ember/service";
import MobileTabBarViews from "discourse/components/mobile-tab-bar/views";
import getURL from "discourse/lib/get-url";
import { i18n } from "discourse-i18n";
import CjForumMenu from "../../components/cj-forum-menu";
import menuInViews from "../../lib/views-menu";

/** Core lists combined tags by latest only and gives them no views row. */
export default class CjCombinedTagsViews extends Component {
  @service capabilities;
  @service mobileTabBar;
  @service router;

  get shouldRender() {
    return (
      this.args.outletArgs.additionalTags?.length &&
      menuInViews(this.capabilities, this.mobileTabBar)
    );
  }

  get url() {
    return getURL(this.router.currentURL);
  }

  <template>
    {{#if this.shouldRender}}
      <MobileTabBarViews>
        <CjForumMenu />
        <div class="mobile-tab-bar__view-group">
          <ul id="navigation-bar" class="nav nav-pills">
            <li class="nav-item_latest active">
              <a href={{this.url}} class="active" aria-current="page">
                {{i18n "filters.latest.title"}}
              </a>
            </li>
          </ul>
        </div>
      </MobileTabBarViews>
    {{/if}}
  </template>
}
