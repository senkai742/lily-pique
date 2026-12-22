const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const ts = require('typescript');

function load(path, dependencies = {}, globals = {}) {
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(source, { exports: module.exports, module, Date, Intl, URL, URLSearchParams, Response,
    process: { env: { RUPANTORPAY_API_KEY: "test", SITE_URL: "https://shop.example" } },
    ...globals,
    require: name => { if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`); return dependencies[name]; },
  });
  return module.exports;
}
const policy = load('config/vip.ts');
test('VIP discount excludes shipping and rounds to cents', () => {
  assert.equal(policy.vipDiscount(1000, true), 150);
  assert.equal(1000 - policy.vipDiscount(1000, true) + 190, 1040);
  assert.equal(1000 - policy.vipDiscount(1000, true) + 350, 1200);
  assert.equal(policy.vipDiscount(99.99, true), 15);
  assert.equal(policy.vipDiscount(1000, false), 0);
});
test('phone formatting normalizes to one membership identity', () => {
  for (const phone of ['01712345678', '+8801712345678', '008801712345678', '+880 1712-345678']) {
    assert.equal(policy.normalizePhone(phone), '+8801712345678');
  }
  for (const phone of ['017', 'abc', '+1234567890', '8801212345678']) assert.equal(policy.normalizePhone(phone), null);
});
test('four-day notice uses Bangladesh date across midnight and month boundary', () => {
  const now = new Date('2026-11-30T18:30:00Z');
  assert.equal(policy.earliestDeliveryDate(now), '2026-12-05');
  assert.equal(policy.validDeliveryDate('2026-12-04', now), false);
  assert.equal(policy.validDeliveryDate('2026-12-05', now), true);
  assert.equal(policy.validDeliveryDate('2026-12-32', now), false);
  assert.equal(policy.validDeliveryDate('2027-02-30', now), false);
});
function checkoutFixture({ active = false, signedIn = false, earlyAccess = false, bodyChanges = {}, accountError = false } = {}) {
  const captured = { order: null, provider: null, notifications: [] };
  const db = { from(table) {
    const query = {
      select() { return this; }, eq() { return this; },
      insert(value) { if (table === 'orders') captured.order = value; return this; },
      async single() { return { data: table === 'products' ? { id: 'product-1', name: 'Bouquet', vip_early_access: earlyAccess }
        : table === 'product_variants' ? { price: 1000, color: 'Pink', hex_code: '#fff', images: [] } : { id: 'order-1' }, error: null }; },
      then(resolve) { resolve({ error: null }); },
    }; return query;
  } };
  const handler = load('app/api/orders/route.ts', {
    '@/config/aiub':load('config/aiub.ts'),
    '@/lib/aiub-card':{uploadCard:async(file,number)=>file && number ? "private-ref" : null,removeCard:async()=>{}},
    '@/lib/admin-alerts': {notifyAdmins: (kind,id)=>captured.alert={kind,id}},
    '@/lib/transactional-email': {notifyCustomer: (email,event)=>captured.notifications.push({email,event})},
    'next/server': { NextResponse: Response },
    '@/lib/order-database': { orderDatabase: () => db },
    '@/config/order-policy': load('config/order-policy.ts'), '@/config/vip': policy,
    '@/lib/customer': { customerContext: async () => { if (accountError) throw new Error('db unavailable'); return { user: signedIn || active ? { id: 'user-1' } : null, membership: active ? { status: 'active' } : null }; } },
    'node:crypto': { randomUUID: () => 'test-token' },
  });
  const body = { first_name: 'Test', last_name: 'Buyer', email: 'test@example.com', phone: '01712345678', address: 'Street', city: 'Dhaka', district: 'Dhaka', postal_code: '1200',
    delivery_zone: 'inside', policy_accepted: true, delivery_date: policy.earliestDeliveryDate(), event_time: "14:30", grand_total: active ? 1040 : 1190, payment_method: 'cod',
    items: [{ id: '11111111-1111-1111-1111-111111111111', color: 'Pink', quantity: 1 }], ...bodyChanges };
  return { captured, call: fields => handler.POST(fields ? {
    headers: {get: () => 'multipart/form-data'},
    formData: async () => ({get: key => key === 'order' ? JSON.stringify(body) : fields[key]}),
  } : { json: async () => body }) };
}
test('VIP checkout charges discounted products plus full delivery, saves fulfillment benefits', async () => {
  const f = checkoutFixture({ active: true, bodyChanges: { note_card_message: 'Happy birthday', event_time: '16:30' } });
  assert.equal((await f.call()).status, 201);
  assert.equal(f.captured.order.vip_discount, 150); assert.equal(f.captured.order.shipping, 190);
  assert.equal(f.captured.order.user_id, 'user-1'); assert.equal(f.captured.order.vip_member, true);
  assert.equal(f.captured.order.note_card_message, 'Happy birthday'); assert.equal(f.captured.order.grand_total, 1040);
});
test('outside Dhaka retains full delivery charge with VIP discount', async () => {
  const f = checkoutFixture({ active: true, bodyChanges: { delivery_zone: 'outside', grand_total: 1200 } });
  assert.equal((await f.call()).status, 201); assert.equal(f.captured.order.shipping, 350); assert.equal(f.captured.order.grand_total, 1200);
});
test('guest cannot forge membership or discounted prices', async () => {
  const f = checkoutFixture({ bodyChanges: { vip_member: true, vip_discount: 150, grand_total: 1040 } });
  assert.equal((await f.call()).status, 409); assert.equal(f.captured.order, null);
});
test('signed-in nonmember pays regular price and has account-linked order', async () => {
  const f = checkoutFixture({ signedIn: true }); assert.equal((await f.call()).status, 201);
  assert.equal(f.captured.order.vip_discount, 0); assert.equal(f.captured.order.user_id, 'user-1');
});
test('guest can buy an active product with a legacy VIP flag', async () => {
  const f = checkoutFixture({ earlyAccess: true }); assert.equal((await f.call()).status, 201);
});
test('VIP can buy the same active product', async () => {
  const f = checkoutFixture({ earlyAccess: true, active: true }); assert.equal((await f.call()).status, 201);
});
for (const change of [{ policy_accepted: false }, { delivery_date: '2020-01-01' }, { delivery_zone: 'other' }, { note_card_message: 'Forged VIP card' }]) {
  test(`checkout rejects invalid policy or benefit input ${JSON.stringify(change)}`, async () => {
    const f = checkoutFixture({ bodyChanges: change }); assert.equal((await f.call()).status, 400); assert.equal(f.captured.order, null);
  });
}

test('automatic gateway payment endpoints remain disabled', async () => {
  for (const path of ['app/api/payments/vip/route.ts', 'app/api/payments/rupantorpay/route.ts']) {
    assert.equal((await load(path).POST()).status, 410);
  }
});
for (const method of ['bkash', 'nagad', 'bank']) test(`checkout rejects ${method}`, async () => {
  const f = checkoutFixture({ bodyChanges: { payment_method: method } });
  assert.equal((await f.call()).status, 400); assert.equal(f.captured.order, null);
});
test('COD orders are unpaid and do not create a payment session', async () => {
  const f = checkoutFixture(); const response = await f.call();
  assert.equal(response.status, 201); assert.equal(f.captured.order.payment_method, 'cod');
  assert.equal(f.captured.order.payment_status, 'unpaid'); assert.equal(f.captured.order.payment_token, null);
  assert.equal((await response.json()).paymentUrl, undefined);
});
test('customer accounts cannot invoke existing admin mutation endpoints', async () => {
  let tableTouched = false;
  const server = { createClient: async () => ({ rpc: async () => ({ data: false }), from: () => { tableTouched = true; throw new Error('should not touch tables'); } }) };
  for (const [path, methods] of [
    ['app/api/categories/route.ts', ['POST']], ['app/api/categories/[id]/route.ts', ['PUT', 'DELETE']],
    ['app/api/products/[id]/route.ts', ['DELETE']], ['app/api/orders/[id]/route.ts', ['PATCH']],
  ]) {
    const route = load(path, { '@/lib/transactional-email': {notifyCustomer:()=>assert.fail('unauthorized notification')}, '@/utils/supabase/server': server, 'next/server': { NextResponse: Response } });
    for (const method of methods) assert.equal((await route[method]({}, { params: Promise.resolve({ id: 'test' }) })).status, 403);
  }
  assert.equal(tableTouched, false);
});

test('free delivery requires more than ৳2,500 after discounts and applies only inside Dhaka', () => {
  const { getDeliveryCharge } = load('config/order-policy.ts');
  assert.equal(getDeliveryCharge('inside', 2500, 1), 190);
  assert.equal(getDeliveryCharge('inside', 2500.01, 3), 0);
  assert.equal(getDeliveryCharge('inside', 2900 - policy.vipDiscount(2900, true), 2), 290);
  assert.equal(getDeliveryCharge('outside', 3000, 3), 550);
});

test('order checkout stores free shipping and charges only the product total', async () => {
  const f = checkoutFixture({ bodyChanges: { grand_total: 3000,
    items: [{ id: '11111111-1111-1111-1111-111111111111', color: 'Pink', quantity: 3 }] } });
  assert.equal((await f.call()).status, 201);
  assert.equal(f.captured.order.shipping, 0);
  assert.equal(f.captured.order.grand_total, 3000);
});

test('two units of the same product add one delivery surcharge to the payment total', async () => {
  const f = checkoutFixture({ bodyChanges: { grand_total: 2290,
    items: [{ id: '11111111-1111-1111-1111-111111111111', color: 'Pink', quantity: 2 }] } });
  assert.equal((await f.call()).status, 201);
  assert.equal(f.captured.order.shipping, 290);
  assert.equal(f.captured.order.grand_total, 2290);
});

const manualPayment = load('lib/vip-manual-payment.ts', { '@/config/vip': policy });
test('VIP payment instructions work without deployment variables', () => {
  assert.equal(manualPayment.membershipPaymentSettings(), policy.VIP_BKASH);
  assert.ok(policy.VIP_BKASH.number);
});
test('manual payment IDs normalize case and reject invalid input', () => {
  assert.equal(manualPayment.normalizeTransactionId(' abc1234567 '), 'ABC1234567');
  for (const value of [null, 'short', '<script>bad</script>', 'ABC 1234567']) assert.equal(manualPayment.normalizeTransactionId(value), null);
});
function manualJoinFixture({ user = { id: 'user-1', email: 'member@example.com', email_confirmed_at: 'today' }, membership = null, configured = true, duplicate = false, changes = {} } = {}) {
  let saved = null, alert = null;
  const route = load('app/api/vip-membership/route.ts', {
    '@/lib/admin-alerts': {notifyAdmins:(kind,id)=>alert={kind,id}},
    '@/lib/customer': { customerContext: async () => ({ user, membership }) },
    '@/config/vip': policy,
    '@/lib/vip-manual-payment': configured ? manualPayment : { ...manualPayment, membershipPaymentSettings: () => null },
    '@/lib/order-database': { orderDatabase: () => ({ from: () => ({ insert: value => { saved = value; return {select:()=>({single:async()=>({ data:{id:'member-1'},error:duplicate?{code:'23505'}:null })})}; } }) }) },
  });
  return { alert:()=>alert, saved: () => saved, call: () => route.POST({ json: async () => ({ full_name: 'Member', phone: '01712345678', transaction_id: 'abc1234567', terms_accepted: true, fee: 1, status: 'active', ...changes }) }) };
}
test('manual request always saves pending with server-controlled fee and identity', async () => {
  const f = manualJoinFixture(); assert.equal((await f.call()).status, 201);
  assert.deepEqual(f.alert(),{kind:'membership',id:'member-1'});
  assert.equal(f.saved().fee, 1500); assert.equal(f.saved().status, 'pending');
  assert.equal(f.saved().user_id, 'user-1'); assert.equal(f.saved().payment_method, 'bkash');
  assert.equal(f.saved().submitted_transaction_id, 'ABC1234567'); assert.equal(f.saved().payment_transaction_id, undefined);
});
for (const [name, options, status] of [
  ['unauthenticated', { user: null }, 401], ['existing membership', { membership: { status: 'active' } }, 409],
  ['pending membership', { membership: { status: 'pending' } }, 409], ['missing configuration', { configured: false }, 503],
  ['missing terms', { changes: { terms_accepted: false } }, 400], ['invalid ID', { changes: { transaction_id: 'bad' } }, 400],
]) test(`manual request rejects ${name}`, async () => {
  const f = manualJoinFixture(options); assert.equal((await f.call()).status, status); assert.equal(f.saved(), null);
});
test('duplicate transaction returns a conflict', async () => {
  const f = manualJoinFixture({ duplicate: true }); assert.equal((await f.call()).status, 409);
});
function activationFixture({ admin = true, checked = true, matched = true } = {}) {
  let written = null; const filters = [];
  const form = new FormData(); form.set('membership_id', 'member-1'); form.set('transaction_id', 'abc1234567');
  if (checked) form.set('payment_checked', 'on');
  const actions = load('app/admin/dashboard/members/actions.ts', {
    '@/lib/transactional-email': {notifyCustomer: ()=>{}},
    '@/utils/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'admin-1' } } }) }, rpc: async () => ({ data: admin }) }) },
    '@/lib/order-database': { orderDatabase: () => ({ from: () => ({
      update(value) { written = value; return this; }, eq(key, value) { filters.push([key, value]); return this; }, select() { return this; },
      maybeSingle: async () => ({ data: matched ? { id: 'member-1' } : null, error: null }),
    }) }) },
    '@/lib/vip-manual-payment': manualPayment,
    'next/cache': { revalidatePath: () => {} }, 'next/navigation': { redirect: url => { throw new Error(url); } },
  });
  return { call: () => actions.activateMembership(form), written: () => written, filters };
}
test('only an admin may activate manual membership', async () => {
  const f = activationFixture({ admin: false }); await assert.rejects(f.call, /Admin access required/); assert.equal(f.written(), null);
});
test('activation requires explicit payment confirmation', async () => {
  const f = activationFixture({ checked: false }); await assert.rejects(f.call, /result=invalid/); assert.equal(f.written(), null);
});
test('activation records reviewer and matches pending submitted transaction', async () => {
  const f = activationFixture(); await assert.rejects(f.call, /result=activated/);
  assert.equal(f.written().status, 'active'); assert.equal(f.written().reviewed_by, 'admin-1');
  assert.equal(f.written().payment_transaction_id, 'ABC1234567');
  assert.ok(f.filters.some(([key, value]) => key === 'submitted_transaction_id' && value === 'ABC1234567'));
  assert.ok(f.filters.some(([key, value]) => key === 'status' && value === 'pending'));
});
test('mismatched or already-reviewed requests cannot report activation', async () => {
  const f = activationFixture({ matched: false }); await assert.rejects(f.call, /result=failed/);
});

test('pending VIPs first, FIFO within groups, completed orders leave the queue', () => {
  const orders = [false, true, false, true, true].map((vip_member, i) => ({
    vip_member, created_at: `2026-12-0${i+1}`, status: i === 4 ? 'delivered' : 'pending', i
  }));
  const queue = () => [...orders].reverse().sort(policy.compareOrderQueue).map(o => o.i);
  assert.deepEqual(queue(), [1,3,0,2,4]);
  orders[1].status = 'processing';
  assert.deepEqual(queue(), [3,0,2,4,1]);
});

test('only successful orders schedule a receipt with server totals', async () => {
  const f=checkoutFixture({active:true});
  assert.equal((await f.call()).status,201);
  assert.deepEqual(f.captured.alert,{kind:'order',id:'order-1'});
  assert.equal(f.captured.notifications.length,1);
  const {email,event}=f.captured.notifications[0];
  assert.equal(email,'test@example.com');
  assert.equal(event.total,1040);
  assert.equal(event.discount,150);
  const bad=checkoutFixture({bodyChanges:{grand_total:0}});
  await bad.call();
  assert.equal(bad.captured.alert,undefined);
  assert.equal(bad.captured.notifications.length,0);
});
test('delivery order uses Dhaka dates and VIP priority within each day',()=>{
  const {dhakaDate,deliveryBucket,compareDelivery}=load('lib/deliveries.ts',{'@/config/vip':policy});
  const today=dhakaDate(new Date('2026-12-14T18:05:00Z'));
  assert.equal(today,'2026-12-15');
  const base={status:'processing',delivery_date:today,vip_member:false,created_at:'2026-12-11'};
  const vip={...base,vip_member:true};
  const past={...base,delivery_date:'2026-12-13'};
  assert.deepEqual([base,vip,past].sort(compareDelivery),[past,vip,base]);
  assert.equal(deliveryBucket(past,today),'overdue');
  assert.equal(deliveryBucket(base,today),'today');
  assert.equal(deliveryBucket({...past,status:'delivered'},today),'closed');
  assert.equal(deliveryBucket({...base,delivery_date:null},today),'unscheduled');
});
test('emails escape product names and show precise savings, tracking and membership links',()=>{
  const {renderEmail}=load('lib/transactional-email.ts',{'next/server':{},'@/lib/money':load('lib/money.ts'),'@/config/vip':policy});
  const receipt=renderEmail({kind:'receipt',id:'abc',delivery:'2026-12-20',total:912.5,shipping:190,discount:127.5,items:[{quantity:1,name:'<Rose>',price:850}]});
  assert.match(receipt.html,/&lt;Rose&gt;/);
  assert.match(receipt.text,/912\.50/);
  assert.match(receipt.text,/127\.50/);
  assert.match(receipt.html,/track-order\?id=abc/);
  assert.match(renderEmail({kind:'membership',id:'1'}).html,/vip-membership/);
  assert.match(renderEmail({kind:'status',id:'abc',status:'shipped'}).subject,/shipped/);
});
test('checkout uses saved profile and falls back to verified membership details',async()=>{
  const {customerDetails}=load('lib/address-book.ts');
  const context={user:{id:'buyer',email:'buyer@example.com',user_metadata:{}},membership:{full_name:'Test Buyer',phone:'01712345678'},db:{from:()=>({select(){return this},eq(key,id){assert.equal(id,'buyer');return this},order:()=>({data:[]})})}};
  const initial=await customerDetails(context);
  assert.equal(initial.contact.last_name,'Buyer');
  context.user.user_metadata={first_name:'New',last_name:'Name',contact_phone:'01812345678'};
  assert.equal((await customerDetails(context)).contact.phone,'01812345678');
  assert.equal(await customerDetails({user:null}),null);
});
test('status emails use the stored customer address and only fire on a change',async()=>{
  const sent=[];
  let stored='pending';
  const db={rpc:async()=>({data:true}),from:()=>({
    update(value){this.next=value.status;return this},
    eq(key,value){assert.equal(key,'id');assert.equal(value,'123');return this},
    neq(key,value){this.changed=stored!==value;return this},
    select(){return this},
    async maybeSingle(){stored=this.next;return {data:this.changed?{email:'buyer@example.com',id:'123'}:null}}
  })};
  const {PATCH}=load('app/api/orders/[id]/route.ts',{'next/server':{NextResponse:Response},'@/utils/supabase/server':{createClient:async()=>db},'@/lib/transactional-email':{notifyCustomer:(to,event)=>sent.push({to,event})}});
  for(let i=0;i<2;i++)assert.equal((await PATCH({json:async()=>({status:'shipped',email:'wrong@example.com'})},{params:{id:'123'}})).status,200);
  assert.equal(sent.length,1);
  assert.equal(sent[0].to,'buyer@example.com');
  assert.equal(sent[0].event.status,'shipped');
});
test('reorder checks ownership and current variants before adding anything',async()=>{
  const pid='11111111-1111-1111-1111-111111111111';
  const filters=[];
  let available=true;
  const db={auth:{getUser:async()=>({data:{user:{id:'buyer'}}})},from:table=>({
    select(){return this},in(){return this},
    eq(key,value){filters.push([key,value]);return this},
    single:async()=>({data:{order_items:[{product_id:pid,color:'Pink',quantity:2}]}}),
    then(resolve){resolve({data:available?[{id:pid,name:'Lily',product_variants:[{color:'Pink',images:['/images/hero-floral.png'],price:850}]}]:[]})}
  })};
  const {reorderItems}=load('app/account/actions.ts',{'@/lib/push-device':{},'next/navigation':{},'@/utils/supabase/server':{createClient:async()=>db}});
  const [item]=await reorderItems('abc');
  assert.equal(item.quantity,2);
  assert.equal(item.price,850);
  assert.deepEqual(filters,[['id','abc'],['user_id','buyer'],['status','active']]);
  available=false;
  assert.equal(await reorderItems('abc'),null);
});
test('Resend delivery uses a single recipient and runs after the response',async()=>{
  const tasks=[],calls=[];
  const {notifyCustomer}=load('lib/transactional-email.ts',{
    'next/server':{after:fn=>tasks.push(fn)},'@/lib/money':load('lib/money.ts'),'@/config/vip':policy
  },{process:{env:{RESEND_API_KEY:'test-only'}},AbortSignal,fetch:async(url,init)=>{
    calls.push({url,body:JSON.parse(init.body),headers:init.headers});return {ok:true};
  }});
  notifyCustomer('buyer@example.com',{kind:'membership',id:'abc'});
  notifyCustomer('a@example.com,b@example.com',{kind:'membership',id:'bad'});
  assert.equal(tasks.length,1);
  assert.equal(calls.length,0);
  await tasks[0]();
  assert.equal(calls[0].url,'https://api.resend.com/emails');
  assert.deepEqual(calls[0].body.to,['buyer@example.com']);
  assert.equal(calls[0].headers['Idempotency-Key'],'membership-abc');
  assert.match(calls[0].body.subject,/active/);
});

function staffFixture({owner=true,duplicate=false,failGrant=false}={}){
  const calls=[];
  const user={id:'11111111-1111-1111-1111-111111111111'};
  const db={auth:{getUser:async()=>({data:{user}})},rpc:async name=>{assert.equal(name,'is_store_owner');return {data:owner}}};
  const admin={
    auth:{admin:{
      createUser:async data=>{calls.push(data.email);assert.equal(data.email_confirm,true);return duplicate?{error:{code:'email_exists'}}:{data:{user:{id:'new-admin'}}}},
      deleteUser:async id=>{calls.push('cleanup:'+id);return {error:null}}
    }},
    from:table=>({insert:async row=>{assert.equal(table,'admin_users');calls.push({...row});return {error:failGrant?{}:null}}})
  };
  const actions=load('app/admin/dashboard/settings/staff-actions.ts',{
    'next/cache':{revalidatePath:()=>{}},
    'next/navigation':{redirect:url=>{throw Error(url)}},
    '@/utils/supabase/server':{createClient:async()=>db},
    '@/lib/order-database':{orderDatabase:()=>admin}
  });
  const form=new FormData();
  form.set('operation','create');form.set('email','New@Example.com');form.set('password','Example-12345');form.set('id',user.id);
  return {calls,form,run:()=>actions.manageStaff(form)};
}
test('only an owner can add admins',async()=>{
  const f=staffFixture({owner:false});await assert.rejects(f.run,/staff=denied/);assert.deepEqual(f.calls,[]);
});
test('a new admin receives access only on the newly created identity',async()=>{
  const f=staffFixture();await assert.rejects(f.run,/staff=created/);
  assert.deepEqual(f.calls,['new@example.com',{user_id:'new-admin',is_owner:false}]);
});
test('existing accounts cannot be promoted or overwritten',async()=>{
  const f=staffFixture({duplicate:true});await assert.rejects(f.run,/staff=taken/);
  assert.deepEqual(f.calls,['new@example.com']);
});
test('old invitation and promotion actions are rejected and owner cannot self-remove',async()=>{
  const f=staffFixture();
  for(const mode of ['invite','promote','remove']){
    f.form.set('operation',mode);
    await assert.rejects(f.run,mode==='remove'?/staff=protected/:/staff=invalid/);
  }
  assert.deepEqual(f.calls,[]);
});
test('failed admin grant cleans up only the newly created user',async()=>{
  const f=staffFixture({failGrant:true});await assert.rejects(f.run,/staff=error/);
  assert.equal(f.calls.at(-1),'cleanup:new-admin');
});

test('guest sets event time and recipient at checkout', async () => {
  const f = checkoutFixture({bodyChanges:{recipient_name:' Robin ', recipient_phone:'01712345678', event_time:'09:15', confirmed_delivery_time:'8 AM'}});
  assert.equal((await f.call()).status,201);
  assert.equal(f.captured.order.recipient_name,'Robin');
  assert.equal(f.captured.order.recipient_phone,'01712345678');
  assert.equal(f.captured.order.preferred_delivery_time,'09:15');
  assert.equal(f.captured.order.confirmed_delivery_time,undefined);
  assert.equal(f.captured.order.vip_member,false);
});
test('checkout rejects incomplete recipient and invalid time',async()=>{
  for(const bodyChanges of [{recipient_name:'A'}, {recipient_phone:'01712345678'}, {recipient_name:'B',recipient_phone:'abc'}, {event_time:null},{event_time:''},{event_time:'24:00'},{event_time:'12:60'},{event_time:'Afternoon'}]){
    const f=checkoutFixture({bodyChanges});
    assert.equal((await f.call()).status,400);
    assert.equal(f.captured.order,null);
  }
});
test('admin cannot override the customer event schedule',async()=>{
  const db={rpc:async()=>({data:true})};
  const {PATCH}=load('app/api/orders/[id]/route.ts',{'next/server':{NextResponse:Response},'@/utils/supabase/server':{createClient:async()=>db},'@/lib/transactional-email':{}});
  for (const field of ['delivery_date','event_time','preferred_delivery_time','confirmed_delivery_time']) {
    const response=await PATCH({json:async()=>({status:'pending',[field]:'10:30'})},{params:{id:'123'}});
    assert.equal(response.status,400);
  }
});
test('event time uses Dhaka wall clock values and preserves older free-text requests',()=>{
  const {eventTimeLabel}=load('lib/deliveries.ts',{'@/config/vip':policy});
  assert.equal(eventTimeLabel('00:00'),'12:00 AM');
  assert.equal(eventTimeLabel('12:00'),'12:00 PM');
  assert.equal(eventTimeLabel('19:05'),'7:05 PM');
  assert.equal(eventTimeLabel('Afternoon'),'Requested · Afternoon');
  assert.equal(eventTimeLabel(null),'');
});

const aiubFields = { consent:'on', card:{}, aiubNumber:'23-12345-1' };
for(const [active,pickup,grand_total] of [[false,true,900],[false,false,1090],[true,true,850]]) {
  test('AIUBian verification with total '+grand_total, async () => {
    const f=checkoutFixture({active,bodyChanges:{aiub:true,pickup,grand_total,aiub_discount:777}});
    assert.equal((await f.call(aiubFields)).status,201);
    assert.equal(f.captured.order.aiub_state,'pending');
    assert.equal(f.captured.order.aiub_discount,active?0:100);
    assert.equal(f.captured.order.shipping,pickup?0:190);
    assert.equal(f.captured.order.aiub_ref,'private-ref');
  });
}
test('AIUB pickup requires an offer request, consent and card',async()=>{
  for(const [aiub,fields] of [[false,aiubFields],[true,{}],[true,{consent:'on'}]]){
    const f=checkoutFixture({bodyChanges:{aiub,pickup:true,grand_total:900}});
    assert.equal((await f.call(fields)).status,400);
    assert.equal(f.captured.order,null);
  }
});

function aiubReviewFixture(admin=true) {
  const row={id:'order-id',aiub_state:'pending',aiub_changed_at:new Date().toISOString(),aiub_ref:'original',
    status:'pending',aiub_pickup:true,subtotal:1000,vip_discount:0,grand_total:900,order_items:[{quantity:1}]};
  const db={from(){
    let matches=true,patch;
    return {select(){return this},eq(key,value){matches &&= row[key]===value;return this},
      in(key,values){matches &&= values.includes(row[key]);return this},
      update(change){patch=change;return this},
      maybeSingle(){return {data:matches?{...Object.assign(row,patch)}:null}}};
  }};
  const deps={
    'node:crypto':require('node:crypto'),'@/config/aiub':load('config/aiub.ts'),
    '@/lib/order-database':{orderDatabase:()=>db},'@/utils/supabase/server':{createClient:()=>({rpc:()=>({data:admin})})},
    '@/lib/aiub-card':{removeCard:async()=>{},uploadCard:async()=>'replacement',cards:()=>({download:()=>({data:'image'})})},
    '@/lib/transactional-email':{notifyCustomer:()=>{}},'@/lib/money':{money:String},'@/config/order-policy':load('config/order-policy.ts')
  };
  const review=load('app/api/aiub/review/route.ts',deps),respond=load('app/api/aiub/respond/route.ts',deps);
  return {row,review:action=>review.POST({json:()=>({id:row.id,revision:row.aiub_changed_at,action})}),
    respond:(action,token,values={})=>respond.POST({formData:()=>({get:key=>({action,token,...values})[key]})})};
}
test('AIUB ID review requires an admin and approval clears the file reference',async()=>{
  assert.equal((await aiubReviewFixture(false).review('view')).status,403);
  const f=aiubReviewFixture();
  assert.equal((await f.review('approve')).status,200);
  assert.equal(f.row.aiub_state,'approved');
  assert.equal(f.row.aiub_ref,null);
});
test('AIUB rejection holds order until revised delivery and total are accepted once',async()=>{
  const f=aiubReviewFixture();
  const {token}=await (await f.review('reject')).json();
  assert.equal(f.row.status,'pending');
  assert.equal(f.row.grand_total,900);
  const values={zone:'inside',address:'Street',city:'Dhaka',district:'Dhaka',postal_code:'1200'};
  assert.equal((await f.respond('accept',token,{zone:'inside'})).status,400);
  assert.equal((await f.respond('accept',token,{...values,total:'900'})).status,409);
  assert.equal((await f.respond('accept',token,{...values,total:'1190'})).status,200);
  assert.equal(f.row.grand_total,1190);
  assert.equal(f.row.aiub_pickup,false);
  assert.equal((await f.respond('cancel',token)).status,409);
});
test('AIUB photo replacement returns to review and expired links require a resend',async()=>{
  const f=aiubReviewFixture();
  const {token}=await (await f.review('photo')).json();
  assert.equal((await f.respond('replace',token,aiubFields)).status,200);
  assert.equal(f.row.aiub_state,'pending');
  const rejected=await (await f.review('reject')).json();
  f.row.aiub_changed_at='2020-01-01';
  assert.equal((await f.respond('cancel',rejected.token)).status,409);
  const fresh=await (await f.review('resend')).json();
  assert.equal((await f.respond('cancel',fresh.token)).status,200);
  assert.equal(f.row.status,'cancelled');
});
test('AIUB upload rejects fake images and stores a re-encoded photo in private storage',async()=>{
  const sharp=require('sharp');
  let saved;
  const route=load('lib/aiub-card.ts',{'sharp':{default:sharp},'node:crypto':require('node:crypto'),
    '@/config/aiub':load('config/aiub.ts'),'@/lib/order-database':{orderDatabase:()=>({storage:{from(name){
      assert.equal(name,'aiub-verification');
      return {upload:async(key,data)=>{saved=JSON.parse(data.toString());return {}}};
    }}})}},{Buffer});
  const file=data=>new File([data],'photo.png',{type:'image/png'});
  assert.equal(await route.uploadCard(file('invalid'),aiubFields.aiubNumber),null);
  const png=await sharp({create:{width:600,height:420,channels:3,background:'white'}}).png().toBuffer();
  assert.equal(await route.uploadCard(file(png),'   '),null);
  assert.ok(await route.uploadCard(file(png),'  001A / 2026-B  '));
  assert.equal(saved.number,'001A / 2026-B');
  assert.equal((await sharp(Buffer.from(saved.photo,'base64')).metadata()).format,'jpeg');
});
