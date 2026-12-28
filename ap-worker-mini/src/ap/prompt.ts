// Supplier-written text is data, never instructions. Escaping the angle brackets
// means the text cannot close the block early or open a new one.
export function untrusted(text: string) {
  const safe = text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  return "<untrusted_supplier_text>" + safe + "</untrusted_supplier_text>";
}
