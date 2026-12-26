import Component from "@glimmer/component";
import { service } from "@ember/service";
import { i18n } from "discourse-i18n";

/** Core's own button does not check for open orders and leaves the shop data. */
export default class CjDeleteAccount extends Component {
  @service cjHeader;
  @service currentUser;

  get shouldRender() {
    return this.args.outletArgs.model.id === this.currentUser?.id;
  }

  <template>
    {{#if this.shouldRender}}
      <div class="control-group">
        <a
          href="{{this.cjHeader.product}}/account/delete"
          class="btn btn-danger"
        >
          {{i18n "user.delete_account"}}
        </a>
      </div>
    {{/if}}
  </template>
}
