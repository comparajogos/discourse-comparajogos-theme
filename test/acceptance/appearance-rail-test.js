import { click, settled, visit } from "@ember/test-helpers";
import { test } from "qunit";
import cookie from "discourse/lib/cookie";
import { acceptance } from "discourse/tests/helpers/qunit-helpers";
import { stubNonChannelAuthors } from "../helpers/channel-fixtures";

acceptance("Compara Jogos appearance rail", function (needs) {
  needs.user();
  needs.mobileView();
  needs.pretender(stubNonChannelAuthors);

  needs.hooks.afterEach(() => {
    cookie("forced_color_mode", "", { path: "/", expires: -1 });
  });

  test("changes the shared preference without leaving notifications", async function (assert) {
    await visit("/");
    const session = this.container.lookup("service:session");
    session.set("darkModeAvailable", true);
    session.set("defaultColorSchemeIsDark", false);
    const colors = this.container.lookup("service:interface-color");
    colors.colorMode = "light";
    await click(".d-header-icons .current-user button");
    assert
      .dom(".menu-tabs-container .cj-appearance-rail svg")
      .exists({ count: 3 });
    assert.dom(".cj-appearance-rail input[value=light]").isChecked();
    for (const mode of ["dark", "auto", "light"]) {
      const selector = `.cj-appearance-rail input[value=${mode}]`;
      await click(selector);
      assert.dom(selector).isChecked();
      assert.strictEqual(colors.colorMode, mode);
      assert.strictEqual(cookie("forced_color_mode"), mode);
      assert.dom("#user-menu-button-all-notifications").hasClass("active");
    }
    await click("#user-menu-button-profile");
    assert.dom("#user-menu-button-profile").hasClass("active");
    assert
      .dom(".menu-tabs-container .cj-appearance-rail svg")
      .exists({ count: 3 });
    assert.dom(".cj-appearance-rail input[value=light]").isChecked();
  });

  test("restores a storefront choice even with the menu closed", async function (assert) {
    await visit("/");
    const session = this.container.lookup("service:session");
    session.set("darkModeAvailable", true);
    session.set("defaultColorSchemeIsDark", false);
    const colors = this.container.lookup("service:interface-color");
    colors.colorMode = "light";
    cookie("forced_color_mode", "dark", { path: "/" });
    window.dispatchEvent(new Event("pageshow"));
    await settled();
    assert.strictEqual(colors.colorMode, "dark");
    cookie("forced_color_mode", "auto", { path: "/" });
    document.dispatchEvent(new Event("visibilitychange"));
    await settled();
    assert.strictEqual(colors.colorMode, "auto");
  });

  test("leaves the rail alone when dark mode is unavailable", async function (assert) {
    await visit("/");
    this.container.lookup("service:session").set("darkModeAvailable", false);
    await click(".d-header-icons .current-user button");
    assert.dom("#user-menu-button-profile").exists();
    assert.dom(".cj-appearance-rail").doesNotExist();
  });
});
