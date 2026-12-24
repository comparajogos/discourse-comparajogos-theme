import Component from "@glimmer/component";
import { service } from "@ember/service";
import routeAction from "discourse/helpers/route-action";
import { apiInitializer } from "discourse/lib/api";
import DButton from "discourse/ui-kit/d-button";

// Core's mobile footer moves logging in to a floating button. The storefront
// keeps it in the header at every width.
class CjHeaderLogin extends Component {
  @service currentUser;
  @service header;
  @service mobileTabBar;

  get show() {
    return (
      !this.currentUser &&
      this.mobileTabBar.enabled &&
      !this.header.headerButtonsHidden.includes("login")
    );
  }

  <template>
    {{#if this.show}}
      <DButton
        class="btn-primary btn-small login-button"
        @action={{routeAction "showLogin"}}
        @label="log_in"
      />
    {{/if}}
  </template>
}

export default apiInitializer((api) => {
  api.headerButtons.add("cj-login", CjHeaderLogin);
});
