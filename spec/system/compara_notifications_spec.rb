# frozen_string_literal: true

RSpec.describe "Compara notifications in the user menu" do
  fab!(:user)

  let(:product_url) { "http://compara.localhost:#{Capybara.server_port}" }

  before do
    skip "needs the discourse-comparajogos plugin" if !Notification.types[:compara_activity]
    theme = upload_theme
    theme.update_setting(:product_url, product_url)
    theme.save!
    Notification.create!(
      user: user,
      notification_type: Notification.types[:compara_activity],
      data: {
        title: "Troca aceita",
        message: "Bia aceitou <b>a troca</b>.",
        link: "/srv/status",
        icon: "right-left",
      }.to_json,
    )
    sign_in(user)
  end

  it "shows the notification and leaves the forum when clicked" do
    visit "/latest"
    find("#toggle-current-user").click

    item = find("li.compara-activity")
    expect(item).to have_css(".d-icon-right-left")
    expect(item).to have_content("Troca aceita")
    expect(item).to have_content("Bia aceitou <b>a troca</b>.")
    expect(item.find("a")[:href]).to eq("#{product_url}/srv/status")

    item.find("a").click
    expect(page).to have_current_path("#{product_url}/srv/status", url: true)
  end

  it "shows the product image like an avatar" do
    SiteSetting.show_user_menu_avatars = true
    Notification.create!(
      user: user,
      notification_type: Notification.types[:compara_alert],
      data: {
        title: "Alerta de preço",
        message: "Azul por R$ 90\nLoja <b>A</b>",
        link: "/item/azul",
        image: "https://img.example/azul.jpg",
      }.to_json,
    )
    visit "/latest"
    find("#toggle-current-user").click
    expect(page).to have_css("li.compara-alert img.avatar[src='https://img.example/azul.jpg']")
    expect(
      page.evaluate_script(
        "document.querySelector('li.compara-alert .item-description').innerText",
      ),
    ).to eq("Azul por R$ 90\nLoja <b>A</b>")
    expect(
      page.evaluate_script(
        "getComputedStyle(document.querySelector('li.compara-alert img.avatar')).objectFit",
      ),
    ).to eq("cover")
  end

  it "gives each type its own tab" do
    Notification.create!(
      user: user,
      notification_type: Notification.types[:compara_alert],
      data: { title: "Alerta de preço", message: "Azul", link: "/item/azul" }.to_json,
    )
    visit "/latest"
    find("#toggle-current-user").click
    expect(page).to have_css("#user-menu-button-compara-alert .badge-notification", text: "1")

    find("#user-menu-button-compara-activity").click
    expect(page).to have_css("#quick-access-compara-activity li.compara-activity")
    expect(page).to have_css(
      "#user-menu-button-compara-activity use[href='#cj-ph-bold-shopping-cart']",
      visible: :all,
    )
    expect(page).to have_css("symbol#cj-ph-bold-shopping-cart", visible: :all)
    expect(page).to have_no_css("#quick-access-compara-activity li.compara-alert")

    find("#quick-access-compara-activity .notifications-dismiss").click
    expect(page).to have_no_css("#user-menu-button-compara-activity .badge-notification")
    expect(page).to have_css("#user-menu-button-compara-alert .badge-notification", text: "1")
  end

  it "reloads the list when switching between its tabs" do
    visit "/latest"
    find("#toggle-current-user").click
    find("#user-menu-button-compara-activity").click
    expect(page).to have_css("#quick-access-compara-activity li.compara-activity")

    find("#user-menu-button-compara-alert").click
    expect(page).to have_css(
      "#quick-access-compara-alert .empty-state, #quick-access-compara-alert .empty-state__container",
    )
    expect(page).to have_no_css("#quick-access-compara-alert li.compara-activity")

    find("#user-menu-button-compara-activity").click
    expect(page).to have_css("#quick-access-compara-activity li.compara-activity")
  end
end
