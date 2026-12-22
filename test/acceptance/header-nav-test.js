import { visit } from "@ember/test-helpers";
import { test } from "qunit";
import getURL from "discourse/lib/get-url";
import { acceptance, exists } from "discourse/tests/helpers/qunit-helpers";

acceptance("Compara Jogos header nav", function (needs) {
  needs.settings({ chat_enabled: true });

  test("it renders the cross-product navigation in the header", async function (assert) {
    await visit("/latest");

    assert.true(exists(".d-header .cj-header-nav"));
    assert.true(
      exists('.cj-header-nav .cj-nav-item[data-cj-nav="forum"].active'),
      "the forum link is current while browsing discovery"
    );
  });

  test("guests can browse lists and chat", async function (assert) {
    await visit("/latest");

    assert
      .dom('[data-cj-nav="lists"]')
      .doesNotHaveClass("requires-auth")
      .hasAttribute("href", `${settings.product_url.replace(/\/$/, "")}/lists`);
    assert
      .dom('[data-cj-nav="chat"]')
      .doesNotHaveClass("requires-auth")
      .hasAttribute("href", getURL("/chat"));
    assert.dom('[data-cj-nav="plays"]').hasClass("requires-auth");
  });
});

acceptance("Compara Jogos header nav - mobile", function (needs) {
  needs.mobileView();

  test("it keeps only Meu Comércio in the compact header", async function (assert) {
    await visit("/latest");

    assert
      .dom('.cj-header-nav .cj-nav-item[data-cj-nav="market"]')
      .isVisible("the market remains available beside search");
    assert
      .dom('.cj-header-nav .cj-nav-item[data-cj-nav="forum"]')
      .doesNotExist("destinations owned by the bottom bar stay out of the row");
  });
});
