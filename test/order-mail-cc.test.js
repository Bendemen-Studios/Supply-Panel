"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const nodemailer = require("nodemailer");
process.env.SMTP_HOST="mock";
process.env.SMTP_USER="test@example.com";
process.env.SMTP_PASS="mock";
process.env.PANEL_PUBLIC_URL="https://panel.example.com";
process.env.WC_SSO_URL="https://shop.example.com";
process.env.WC_SSO_SECRET="w".repeat(48);
process.env.SESSION_SECRET="p".repeat(48);
const messages=[];
nodemailer.createTransport=()=>({sendMail:async opts=>{messages.push(opts);return {accepted:opts.envelope.to};}});
const {sendAutomatedOrderEmail,sendScheduledOrderReminder,sendSecurityCodeEmail}=require("../src/order-mail");
const {verifyPayment}=require("../src/order-contact");
test("all order mail templates send CC, invoice and order-specific payment link without account-login link",async()=>{
 const order={id:12,user_id:8,wc_order_id:"99",wc_customer_id:"7",account_email:"owner@example.com",wc_status:"pending",number:"SUPPLY-012",total:"10.00",currency:"EUR"};
 const to=order.account_email,cc=["finance@example.com","admin@example.com"],invoiceAttachment={filename:"invoice.pdf",content:Buffer.from("%PDF-test")};
 await sendAutomatedOrderEmail({to,cc,order,invoiceAttachment});
 for(const daysBefore of [7,3])await sendScheduledOrderReminder({to,cc,order,daysBefore,orderDate:"2026-12-20",invoiceAttachment});
 for(const message of messages){
   assert.deepEqual(message.cc,cc);
   assert.deepEqual(message.envelope.to,[to,...cc]);
   assert.ok(message.attachments.some(a=>a.filename==="invoice.pdf"));
   assert.match(message.html,/Bekijk bestelling/);
   assert.match(message.html,/Betaal direct/);
   assert.doesNotMatch(message.html,/email-login/);
   const token=message.text.match(/email-pay\?token=([^\s]+)/)[1];
   assert.equal(verifyPayment(decodeURIComponent(token),process.env.SESSION_SECRET).order_id,12);
 }
 await sendAutomatedOrderEmail({to,order:{...order,wc_status:"completed"},invoiceAttachment});
 assert.doesNotMatch(messages.at(-1).html,/Betaal direct/);
 await sendSecurityCodeEmail({to,code:"123456"});
 assert.deepEqual(messages.at(-1).envelope.to,[to]);
 assert.equal(messages.at(-1).cc,undefined);
});
