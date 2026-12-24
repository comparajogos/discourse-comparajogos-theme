import { visit } from "@ember/test-helpers";
import { test } from "qunit";
import { acceptance } from "discourse/tests/helpers/qunit-helpers";

const login = ".d-header .header-buttons .login-button";

acceptance("Compara Jogos header login - mobile footer", function (needs) {
  needs.mobileView();
  needs.settings({ mobile_footer_navigation: true });

  test("visitors log in from the header", async function (assert) {
    await visit("/latest");
    assert.dom(login).exists({ count: 1 }).isVisible();
  });
});

acceptance("Compara Jogos header login - core header", function (needs) {
  needs.mobileView();
  needs.settings({ mobile_footer_navigation: false });

  test("core's own button is not duplicated", async function (assert) {
    await visit("/latest");
    assert.dom(login).exists({ count: 1 });
  });
});

acceptance("Compara Jogos header login - member", function (needs) {
  needs.user();
  needs.mobileView();
  needs.settings({ mobile_footer_navigation: true });

  test("members get no login button", async function (assert) {
    await visit("/latest");
    assert.dom(login).doesNotExist();
  });
});
