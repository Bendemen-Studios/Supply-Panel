"use strict";
const crypto = require("node:crypto");
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i;
const BILLING_FIELDS = {first_name:120,last_name:120,company:180,address_1:200,address_2:200,postcode:30,city:120,state:120,country:2,phone:40,email:254};
function validEmail(value) {
  return typeof value === "string" && value.length <= 254 && EMAIL.test(value);
}
function parseCc(raw) {
  if (typeof raw !== "string") throw new Error("Ongeldige CC-adressen.");
  const emails = [...new Set(raw.split(/[,;\s]+/).filter(Boolean).map(s => s.toLowerCase()))];
  if (emails.length > 20 || emails.some(email => !validEmail(email))) throw new Error("Gebruik maximaal 20 geldige CC-e-mailadressen, gescheiden door komma, puntkomma of een nieuwe regel.");
  return emails;
}
function ccForRecipient(raw, to) {
  return parseCc(raw || "").filter(email => email !== String(to).toLowerCase());
}
function validateBilling(raw) {
  const values = {};
  for (const [field, max] of Object.entries(BILLING_FIELDS)) {
    if (typeof raw[field] !== "string" || raw[field].trim().length > max || /[\r\n\x00]/.test(raw[field])) throw new Error("Controleer de factuurgegevens.");
    values[field] = raw[field].trim();
  }
  values.country = values.country.toUpperCase();
  if (!/^[A-Z]{2}$/.test(values.country) || !validEmail(values.email) || !values.first_name || !values.address_1 || !values.postcode || !values.city) throw new Error("Vul minimaal voornaam, adres, postcode, plaats, landcode en een geldig factuur-e-mailadres in.");
  return values;
}
function customerBilling(order) {
  return Object.fromEntries(Object.keys(BILLING_FIELDS).map(key => [key, String((key === "email" ? order.customer_email : order["billing_" + key]) || (key === "country" ? "NL" : ""))]));
}
function billingForOrder(order) {
  return order.billing_override ? JSON.parse(order.billing_override) : customerBilling(order);
}
const PAY_TTL = 5 * 24 * 60 * 60;
function signPayment(claims, secret) {
  const encoded = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return encoded + "." + crypto.createHmac("sha256", secret).update("supply-payment-v1:" + encoded).digest("hex");
}
function paymentToken(order, secret, now = Math.floor(Date.now()/1000)) {
  return signPayment({order_id:Number(order.id),user_id:Number(order.user_id),wc_order_id:String(order.wc_order_id),exp:now+PAY_TTL}, secret);
}
function verifyPayment(token, secret, now = Math.floor(Date.now()/1000)) {
  if (typeof secret !== "string" || secret.length < 32 || typeof token !== "string" || token.length > 1024) return null;
  const [encoded, signature, extra] = token.split(".");
  if (extra !== undefined || !encoded || !/^[a-f0-9]{64}$/.test(signature || "")) return null;
  const expected = crypto.createHmac("sha256", secret).update("supply-payment-v1:" + encoded).digest();
  if (!crypto.timingSafeEqual(Buffer.from(signature,"hex"), expected)) return null;
  try {
    const c = JSON.parse(Buffer.from(encoded,"base64url").toString("utf8"));
    return Number.isSafeInteger(c.order_id) && c.order_id > 0 && Number.isSafeInteger(c.user_id) && c.user_id > 0 && /^\d+$/.test(c.wc_order_id) && Number.isSafeInteger(c.exp) && c.exp >= now && c.exp <= now+PAY_TTL ? c : null;
  } catch (_) { return null; }
}
function canPay(order) {
  return !!order.wc_order_id && order.workflow_status !== "cancelled" && ["pending","failed"].includes(String(order.wc_status).toLowerCase());
}
module.exports = {parseCc,ccForRecipient,validEmail,BILLING_FIELDS,validateBilling,billingForOrder,customerBilling,paymentToken,verifyPayment,canPay};
