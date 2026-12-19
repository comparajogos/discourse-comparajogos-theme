import { trustHTML } from "@ember/template";
import UserMenuNotificationsList from "discourse/components/user-menu/notifications-list";
import { apiInitializer } from "discourse/lib/api";
import { escapeExpression } from "discourse/lib/utilities";
import Site from "discourse/models/site";
import { i18n } from "discourse-i18n";

const ICONS = {
  compara_alert: "tag",
  compara_activity: "cart-shopping",
};
const ALLOWED_ICONS = new Set([
  "tag",
  "cart-shopping",
  "right-left",
  "gavel",
]);

function isComparaNotification({ notification_type }) {
  const types = Site.currentProp("notification_types");
  return Object.keys(ICONS).some((type) => types[type] === notification_type);
}

class ComparaNotificationsList extends UserMenuNotificationsList {
  get dismissTypes() {
    return this.filterByTypes;
  }

  get renderDismissConfirmation() {
    return false;
  }
}

export default apiInitializer((api) => {
  // The Phosphor component has no drawing for this one.
  api.replaceIcon("cart-shopping", "cj-ph-bold-shopping-cart");

  api.registerValueTransformer(
    "user-menu-notification-item-acting-user-avatar",
    ({ value, context: { notification } }) => {
      const { image } = notification.data;
      return isComparaNotification(notification) && /^https?:\/\//.test(image)
        ? image
        : value;
    }
  );

  Object.entries(ICONS).forEach(([type, fallbackIcon]) => {
    api.registerNotificationTypeRenderer(
      type,
      (NotificationTypeBase) =>
        class extends NotificationTypeBase {
          get icon() {
            const icon = this.notification.data.icon;
            return ALLOWED_ICONS.has(icon) ? icon : fallbackIcon;
          }

          get label() {
            return this.notification.data.title;
          }

          get description() {
            return trustHTML(
              escapeExpression(this.notification.data.message).replaceAll(
                "\n",
                "<br>"
              )
            );
          }

          get linkHref() {
            const { link } = this.notification.data;
            return link?.startsWith("/")
              ? `${(settings.product_url || "").replace(/\/$/, "")}${link}`
              : link;
          }

          get linkTitle() {
            return this.notification.data.title;
          }
        }
    );
  });

  Object.entries(ICONS).forEach(([type, tabIcon]) => {
    // Ember keeps the previous tab's list when both tabs share a class.
    const TabList = class extends ComparaNotificationsList {};
    api.registerUserMenuTab(
      (UserMenuTab) =>
        class extends UserMenuTab {
          id = type.replace("_", "-");
          icon = tabIcon;
          panelComponent = TabList;
          notificationTypes = [type];

          get shouldDisplay() {
            return type in this.site.notification_types;
          }

          get count() {
            return this.getUnreadCountForType(type);
          }

          get title() {
            return i18n(themePrefix(`notification_tabs.${type}`));
          }

          get linkWhenActive() {
            return `${this.currentUser.path}/notifications`;
          }
        }
    );
  });
});
