/** Whether the menu leads the views row, on the terms that hide core's copy. */
export default function menuInViews(capabilities, mobileTabBar) {
  return Boolean(
    settings.show_mobile_tab_bar &&
    settings.product_url &&
    mobileTabBar.enabled &&
    !capabilities.viewport.sm
  );
}
