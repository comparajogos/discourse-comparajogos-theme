import { apiInitializer } from "discourse/lib/api";
import { i18n } from "discourse-i18n";
import CjHelpIndex, {
  hasHelpIndex,
  isHelpIndexRoute,
} from "../components/cj-help-index";

export default apiInitializer((api) => {
  api.renderInOutlet("discovery-list-area", CjHelpIndex);
  api.addNavigationBarItem({
    name: "help-index",
    displayName: i18n(themePrefix("help_index.tab")),
    before: "latest",
    customFilter: (category, { tag, noSubcategories }) =>
      hasHelpIndex(category) && !tag && !noSubcategories,
    customHref: (category) => category.url,
    forceActive: (_category, _args, router) => isHelpIndexRoute(router),
  });
});
