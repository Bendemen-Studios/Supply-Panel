"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const {parseCc,ccForRecipient,validateBilling,billingForOrder,paymentToken,verifyPayment,canPay} = require("../src/order-contact");
test("CC input supports separators, deduplicates, excludes To and rejects invalid addresses",()=>{
  assert.deepEqual(parseCc("A@example.com; b@example.com\na@example.com"),["a@example.com","b@example.com"]);
  assert.deepEqual(ccForRecipient("A@example.com,b@example.com","a@example.com"),["b@example.com"]);
  assert.deepEqual(parseCc(""),[]);
  assert.throws(()=>parseCc("no-email"));
  assert.throws(()=>parseCc(Array(21).fill(0).map((_,i)=>i+"@example.com").join(",")));
});
test("billing override is isolated to order and supports clearing optional fields",()=>{
  const customer={customer_email:"account@example.com",billing_first_name:"Account"};
  const billing=validateBilling({first_name:"Factuur",last_name:"",company:"",address_1:"Straat 1",address_2:"",postcode:"1234 AB",city:"Rotterdam",state:"",country:"nl",phone:"",email:"billing@example.com"});
  assert.equal(billing.country,"NL");
  assert.equal(billingForOrder({...customer,billing_override:JSON.stringify(billing)}).email,"billing@example.com");
  assert.equal(billingForOrder(customer).first_name,"Account");
  assert.throws(()=>validateBilling({...billing,email:"invalid"}));
});
test("payment token is scoped, time-limited, tamper resistant and not an email-login token",()=>{
  const secret="a".repeat(48), order={id:123,user_id:9,wc_order_id:"42",wc_status:"pending"};
  const now=1000000, token=paymentToken(order,secret,now);
  const claims=verifyPayment(token,secret,now);
  assert.deepEqual(claims,{order_id:123,user_id:9,wc_order_id:"42",exp:now+432000});
  assert.equal(verifyPayment(token+"f",secret,now),null);
  assert.equal(verifyPayment(token,"b".repeat(48),now),null);
  assert.equal(verifyPayment(token,secret,now+432001),null);
  const [encoded]=token.split(".");
  const loginSignature=crypto.createHmac("sha256",secret).update(encoded).digest("hex");
  assert.equal(verifyPayment(encoded+"."+loginSignature,secret,now),null);
  assert.equal(canPay(order),true);
  assert.equal(canPay({...order,wc_status:"completed"}),false);
  assert.equal(canPay({...order,workflow_status:"cancelled"}),false);
});
