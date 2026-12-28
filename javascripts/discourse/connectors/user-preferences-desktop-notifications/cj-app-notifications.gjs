import Component from "@glimmer/component";
import { i18n } from "discourse-i18n";

/** The apps have their own push, which core's control cannot change. */
export default class CjAppNotifications extends Component {
  static shouldRender({ model }) {
    return (
      model.isCurrent &&
      document.documentElement.hasAttribute("data-native-shell")
    );
  }

  <template>
    <div class="instructions">{{i18n (themePrefix "app_notifications")}}</div>
  </template>
}
