"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Database = require("better-sqlite3");
test("order contact columns migrate existing orders and logs and migration is idempotent",()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"supply-migration-"));
 const file=path.join(dir,"old.sqlite");
 const old=new Database(file);
 old.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE COLLATE NOCASE,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'customer',active INTEGER NOT NULL DEFAULT 1,wc_customer_id TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE orders (id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL REFERENCES users(id),status TEXT NOT NULL DEFAULT 'Nieuw',total_cents INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
 INSERT INTO users (id,name,email,password_hash,wc_customer_id) VALUES (10,'Test','owner@example.com','test','15');
 INSERT INTO orders (id,user_id,total_cents) VALUES (7,10,2500);`);
 old.close();
 const saved=process.env.DB_PATH;
 process.env.DB_PATH=file;
 const modulePath=require.resolve("../src/db");
 try{
  for(let n=0;n<2;n++){
   delete require.cache[modulePath];
   const db=require(modulePath);
   const order=db.prepare("SELECT cc_emails,billing_override,total_cents FROM orders WHERE id=7").get();
   assert.deepEqual(order,{cc_emails:n?"cc@example.com":"",billing_override:null,total_cents:2500});
   assert.ok(db.prepare("PRAGMA table_info(mail_logs)").all().some(col=>col.name==="cc_emails"));
   db.prepare("UPDATE orders SET cc_emails=? WHERE id=7").run("cc@example.com");
   db.close();
  }
 }finally{
  delete require.cache[modulePath];
  if(saved===undefined)delete process.env.DB_PATH;else process.env.DB_PATH=saved;
  fs.rmSync(dir,{recursive:true,force:true});
 }
});
