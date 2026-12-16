"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const axiosPath=require.resolve("axios");
require(axiosPath);
const calls=[];
require.cache[axiosPath].exports=async opts=>{
 calls.push(opts);
 return {status:200,headers:{},data:{id:99,billing:opts.data.billing}};
};
process.env.WC_STORE_URL="https://shop.example.com";
process.env.WC_BRIDGE_SECRET="s".repeat(48);
const woo=require("../src/woocommerce");
test("billing edit sends only the order billing to WooCommerce, not customer or order items",async()=>{
 const billing={first_name:"New",email:"billing@example.com",company:""};
 await woo.updateWooOrderBilling(99,billing);
 assert.equal(calls[0].method,"PUT");
 assert.match(calls[0].url,/orders\/99$/);
 assert.deepEqual(calls[0].data,{billing});
});
test("order created before Woo connection uses per-order billing override",async()=>{
 const billing={first_name:"New",email:"billing@example.com",company:""};
 await woo.createWooOrder({id:1,wc_customer_id:"7",customer_email:"account@example.com",billing_override:JSON.stringify(billing)},[]);
 assert.deepEqual(calls[1].data.billing,billing);
 assert.equal(calls[1].data.customer_id,7);
});
