import Component from "@glimmer/component";
import getURL from "discourse/lib/get-url";
import { i18n } from "discourse-i18n";

export function hasHelpIndex(category) {
  return category?.id === 32 && category.doc_category_index?.length > 0;
}

export function isHelpIndexRoute(router) {
  return router.currentRouteName === "discovery.category";
}

const GuideLink = <template>
  <li><a href={{getURL @link.href}}>{{@link.text}}</a></li>
</template>;

class GuideSection extends Component {
  get items() {
    return (
      this.args.section.items ??
      this.args.section.links.map((link) => ({ ...link, type: "link" }))
    );
  }

  <template>
    {{#if @section.text}}
      <h2>{{@section.text}}</h2>
    {{/if}}
    <ul>
      {{#each this.items as |item|}}
        {{#if item.href}}
          <GuideLink @link={{item}} />
        {{else}}
          <li><GuideSection @section={{item}} /></li>
        {{/if}}
      {{/each}}
    </ul>
  </template>
}

export default class CjHelpIndex extends Component {
  static shouldRender({ category }, _context, owner) {
    return (
      hasHelpIndex(category) && isHelpIndexRoute(owner.lookup("service:router"))
    );
  }

  <template>
    <section class="cj-help-index" aria-labelledby="cj-help-index-title">
      <h1 id="cj-help-index-title">{{i18n
          (themePrefix "help_index.title")
        }}</h1>
      {{#each @outletArgs.category.doc_category_index as |section|}}
        <GuideSection @section={{section}} />
      {{/each}}
    </section>
  </template>
}
