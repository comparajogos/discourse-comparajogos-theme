import { dependentKeyCompat } from "@ember/object/compat";
import { apiInitializer } from "discourse/lib/api";
import { SCROLLED_UP } from "discourse/services/scroll-direction";

/* Core restores the normal header when a member scrolls up inside a topic only
 * on phones without the mobile footer navigation. The header holds search, the
 * account menu and the product navigation, so restore it on every layout. */

export default apiInitializer((api) => {
  api.modifyClass(
    "service:header",
    (Superclass) =>
      class extends Superclass {
        @dependentKeyCompat
        get topicInfoVisible() {
          if (this.scrollDirection.lastScrollDirection === SCROLLED_UP) {
            return false;
          }

          return super.topicInfoVisible;
        }
      }
  );
});
