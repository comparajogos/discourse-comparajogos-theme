import assert from "node:assert/strict";
import { test } from "node:test";
import { priceNotification } from "../javascripts/discourse/lib/price-notification.js";

test("wishlist details include seller, damage and the supplied price drop", () => {
  const offer = priceNotification(
    "Oferta na lista de desejos",
    "Oath tem uma oferta a R$ 485,00\nVendido por ana · Usado · Com avarias · Antes: R$\u00a0550,00 (11,8% de redução)"
  );
  assert.deepEqual(offer, {
    name: "Oath",
    price: "R$ 485,00",
    previous: "R$\u00a0550,00",
    discount: "11,8%",
    details: "ana · Usado",
    damaged: true,
    label: "Lista de desejos",
  });
});

test("an alert can have no seller or price history", () => {
  const offer = priceNotification(
    "Alerta de preço",
    "Um por um por R$ 1.100,00"
  );
  assert.equal(offer.name, "Um por um");
  assert.equal(offer.label, "Preço-alvo atingido");
  assert.equal(offer.details, "");
  assert.equal(offer.discount, undefined);
});

test("unknown titles or incomplete prices keep the original message", () => {
  assert.equal(priceNotification("Outra", "Azul por R$ 99,00"), undefined);
  assert.equal(
    priceNotification("Alerta de preço", "Azul por R$ 99…"),
    undefined
  );
});
