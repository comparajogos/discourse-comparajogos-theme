// Mirrors the client. Both kinds arrive as compara_alert with a plain-text
// message from update-price-event. Leave unfamiliar formats to the caller.
export function priceNotification(title, message) {
  const wishlist = title === "Oferta na lista de desejos";
  if (
    (!wishlist && title !== "Alerta de preço") ||
    typeof message !== "string"
  ) {
    return;
  }

  const [summary, ...lines] = message.split("\n");
  const separator = wishlist ? " tem uma oferta a " : " por ";
  const index = summary.lastIndexOf(separator);
  const price = summary.slice(index + separator.length);
  if (index < 1 || !/^R\$\s?[\d.]+,\d{2}$/.test(price)) {
    return;
  }

  const details = lines
    .join("\n")
    .replace(/^Vendido por /, "")
    .split(" · ");
  const reduction =
    /^Antes: (R\$\s?[\d.]+,\d{2}) \((\d+(?:,\d+)?%) de redução\)$/.exec(
      details.at(-1)
    );
  if (reduction) {
    details.pop();
  }
  const damaged = details.at(-1) === "Com avarias";
  if (damaged) {
    details.pop();
  }

  return {
    name: summary.slice(0, index),
    price,
    previous: reduction?.[1],
    discount: reduction?.[2],
    details: details.join(" · "),
    damaged,
    label: wishlist ? "Lista de desejos" : "Preço-alvo atingido",
  };
}
