# frozen_string_literal: true

RSpec.describe "Compara Jogos market menu" do
  fab!(:user)
  let!(:theme) { upload_theme }

  let(:header) do
    {
      userId: user.id,
      counts: { trades: 2, plays: 3, market: 4, reconnect: 1 },
      market: {
        sections: [
          {
            items: [
              { href: "/profile/edit", label: "Dados cadastrais", icon: "user-circle" }
            ]
          },
          {
            items: [
              { href: "/my-orders", label: "Compras", icon: "shopping-bag", count: 1 },
              { href: "/account/bids", label: "Meus Lances", icon: "gavel" }
            ]
          },
          {
            title: "Menu do(a) Vendedor(a)",
            items: [
              { href: "/my-offers", label: "Anúncios", icon: "storefront" },
              { href: "/my-sales", label: "Vendas", icon: "handshake", count: 2 },
              { href: "/wallet", label: "Financeiro", icon: "wallet" },
              {
                href: "/account/integrations",
                label: "Integrações",
                icon: "plug",
                count: 1,
                warning: true
              }
            ]
          }
        ],
        help: [
          { href: "/f/a", label: "Comprador" },
          { href: "/f/b", label: "Vendedor" },
          { href: "/f/c", label: "FAQ" }
        ]
      }
    }
  end

  before do
    theme.update_setting(:product_url, Discourse.base_url)
    theme.save!
    SiteSetting.default_locale = "pt_BR"
    SiteSetting.chat_enabled = true
    page.driver.with_browser_page do |browser|
      browser.route(
        "**/api/auth/token",
        ->(route, _) { route.fulfill(status: 200, body: "jwt") }
      )
      browser.route(
        "**/api/forum-header",
        ->(route, _) do
          route.fulfill(
            status: 200,
            contentType: "application/json",
            body: header.to_json
          )
        end
      )
    end
    sign_in(user)
  end

  def colors(selectors)
    page.evaluate_script(<<~JS, selectors)
      (selectors => {
        const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d");
        const hex = color => {
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          return "#" + [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
            .map(value => value.toString(16).padStart(2, "0")).join("");
        };
        return selectors.map(selector => {
          const style = getComputedStyle(document.querySelector(selector));
          return [hex(style.backgroundColor), hex(style.color)];
        });
      })(arguments[0])
    JS
  end

  def expect_menu
    expect(page).to have_css(".cj-market-menu__item", count: 7)
    broken = page.evaluate_script(<<~JS)
      [...document.querySelectorAll(".cj-market-menu__item svg use")].filter(
        use => !document.querySelector(use.getAttribute("href"))
      ).length
    JS
    expect(broken).to eq(0)
    if ENV["CJ_SHOTS"]
      page.save_screenshot("#{ENV["CJ_SHOTS"]}/#{RSpec.current_example.full_description.parameterize}.png")
    end
  end

  surfaces = {
    "light" => {
      menu: %w[#ffffff #09090b],
      sheet: "#f5f5f5",
      trades: "#006aaf"
    },
    "dark" => {
      menu: %w[#18181b #fafafa],
      sheet: "#161616",
      trades: "#0089d0"
    }
  }

  surfaces.each do |mode, surface|
    context "with the #{mode} scheme" do
      before do
        name = "Compara Jogos #{mode.capitalize}"
        scheme = theme.color_schemes.find_by!(name: name)
        theme.update!(color_scheme: scheme, dark_color_scheme: scheme)
      end

      def expect_client_badges(trades)
        expect(
          colors(
            %w[
              .cj-count-badge--trades
              .cj-count-badge--plays
              .cj-count-badge--market
            ]
          )
        ).to eq(
          [[trades, "#fafafa"], %w[#00a63e #fafafa], %w[#ffb900 #020618]]
        )
      end

      it "opens below the desktop item in the client's colours" do
        [1000, 1440].each do |width|
          resize_window(width: width, height: 900) do
            visit("/latest")
            expect(page).to have_css(".cj-count-badge--market", text: "4")
            expect_client_badges(surface[:trades])
            find('[data-cj-nav="market"]').click
            expect_menu
            item = find('[data-cj-nav="market"]').rect
            menu = find('.fk-d-menu[data-identifier="cj-market-menu"]').rect
            expect(menu["y"] - item["y"] - item["height"]).to be_within(1).of(5)
            expect(menu["width"]).to eq(224)
            covered =
              page.evaluate_script(
                "!document.elementFromPoint(#{menu["x"] + 20}, #{menu["y"] + 2}).closest('.fk-d-menu')"
              )
            expect(covered).to eq(false)
            popup =
              '.fk-d-menu[data-identifier="cj-market-menu"] .fk-d-menu__inner-content'
            sales = '.cj-market-menu a[href$="/my-sales"]'
            expect(
              [
                colors([popup])[0][0],
                colors([sales])[0][1]
              ]
            ).to eq(surface[:menu])
            expect(colors(["#{sales} .cj-market-menu__count"])).to eq(
              [%w[#155dfc #ffffff]]
            )
          end
        end
      end

      it "opens as a sheet on phones in the client's colours", mobile: true do
        SiteSetting.chat_allowed_groups = Group::AUTO_GROUPS[:everyone]
        channel = Fabricate(:category_channel)
        channel.add(user)
        message = Fabricate(:chat_message, chat_channel: channel)
        channel.update!(last_message: message)
        visit("/latest")
        expect(page).to have_css(
          ".cj-tab-bar .cj-count-badge--trades",
          text: "2"
        )
        expect(page).to have_css(
          ".cj-tab-bar .cj-count-badge--plays",
          text: "3"
        )
        expect_client_badges(surface[:trades])
        dot = find(".cj-tab-bar .chat-channel-unread-indicator").rect
        icon = find('.cj-tab-bar [data-tab="chat"] .cj-tab-icon').rect
        expect(dot["x"]).to be >= icon["x"] + icon["width"]
        find('[data-cj-nav="market"]').click
        expect(page).to have_css(".fk-d-menu-modal .cj-market-menu__title")
        expect_menu
        expect(
          colors(
            [".fk-d-menu-modal .d-modal__container", ".cj-market-menu__item"]
          ).then { |sheet, row| [sheet[0], row[1]] }
        ).to eq([surface[:sheet], surface[:menu][1]])
      end
    end
  end
end
