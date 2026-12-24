import Component from "@glimmer/component";
import { concat } from "@ember/helper";
import { service } from "@ember/service";
import { gt } from "discourse/truth-helpers";
import { i18n } from "discourse-i18n";

export default class CjCountBadge extends Component {
  @service cjHeader;

  get count() {
    return this.cjHeader.counts[this.args.type] ?? 0;
  }

  get label() {
    return this.count > 99 ? "99+" : this.count;
  }

  <template>
    {{#if (gt this.count 0)}}
      <span
        class="cj-count-badge cj-count-badge--{{@type}}
          {{if this.cjHeader.counts.reconnect 'has-reconnect'}}"
      >
        <span aria-hidden="true">{{this.label}}</span>
        <span class="sr-only">{{i18n
            (themePrefix (concat "header_nav.pending." @type))
            count=this.count
          }}</span>
      </span>
    {{/if}}
  </template>
}
