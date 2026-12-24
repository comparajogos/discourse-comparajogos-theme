import { click, settled, triggerEvent, visit } from "@ember/test-helpers";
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

const link = (key) => `.cj-header-nav [data-cj-nav="${key}"]`;

acceptance("Compara Jogos header nav - pending item", function () {
  test("a click lights its item before the destination loads", async function (assert) {
    await visit("/latest");
    const stop = (event) => event.preventDefault();
    window.addEventListener("click", stop);
    try {
      await click(link("lists"));
      assert.dom(link("lists")).hasAttribute("aria-current", "page");
      assert.dom(".cj-header-nav [aria-current]").exists({ count: 1 });
      assert
        .dom(`${link("lists")} .cj-icon:last-child use`)
        .hasAttribute("href", "#cj-list-star-fill");
      window.dispatchEvent(new Event("pageshow"));
      await settled();
      assert.dom(link("forum")).hasAttribute("aria-current", "page");
      await triggerEvent(link("lists"), "click", { metaKey: true });
      assert
        .dom(link("forum"))
        .hasAttribute("aria-current", "page", "new-window clicks do nothing");
    } finally {
      window.removeEventListener("click", stop);
    }
  });

  test("items that ask guests to sign in do not stay lit", async function (assert) {
    for (const key of ["plays", "market"]) {
      await visit("/latest");
      await click(link(key));
      assert.dom(".login-fullpage").exists();
      assert.dom(".cj-header-nav [aria-current]").doesNotExist();
    }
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
