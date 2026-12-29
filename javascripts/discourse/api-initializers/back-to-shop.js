import { apiInitializer } from "discourse/lib/api";
import { withoutPrefix } from "discourse/lib/get-url";

// The header's back arrow only knows forum pages. Return to the shop when the
// page was opened from there.
export default apiInitializer((api) => {
  const historyStore = api.container.lookup("service:history-store");
  const tabBar = api.container.lookup("service:mobile-tab-bar");
  const returnToList = tabBar.goBack;

  const openedInBrowserFromShop = () => {
    if (!document.referrer || historyStore.hasPastEntries) {
      return false;
    }
    const { origin, pathname } = new URL(document.referrer);
    return (
      origin === location.origin &&
      withoutPrefix(pathname) === pathname &&
      (window.navigation?.canGoBack ?? history.length > 1)
    );
  };

  tabBar.goBack = () => {
    if (historyStore.get("opened-from-shop")) {
      window.dispatchEvent(new Event("native:back"));
    } else if (openedInBrowserFromShop()) {
      history.back();
    } else {
      returnToList();
    }
  };
});
