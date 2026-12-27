const assert = require('node:assert/strict');
const base = process.env.TEST_BASE;
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base || '') || process.env.FULFILLOPS_TEST_ALLOW_WRITES !== 'yes') {
  throw new Error('Use a local server backed by a disposable test database and set FULFILLOPS_TEST_ALLOW_WRITES=yes. This test creates and changes data.');
}
const origin = 'http://localhost:5173';
const password = process.env.FULFILLOPS_DEMO_PASSWORD || 'FulfillOps-Demo-2026!';
const suffix = Date.now().toString(36);
async function login(username) {
  const response = await fetch(base + '/api/auth/login', { method: 'POST', headers: {origin, 'content-type':'application/json'}, body: JSON.stringify({username,password}) });
  assert.equal(response.status, 200, `login ${username}`);
  const cookies = response.headers.getSetCookie().map(x => x.split(';')[0]);
  const csrf = decodeURIComponent(cookies.find(x => x.startsWith('fulfillops_csrf=')).split('=').slice(1).join('='));
  return { cookie: cookies.join('; '), csrf };
}
async function req(path, {session, method='GET', body, form, expected=200, originValue=origin, csrf=true}={}) {
  const headers = {};
  if (session) headers.cookie = session.cookie;
  if (method !== 'GET') { headers.origin = originValue; if (session && csrf) headers['x-csrf-token'] = session.csrf; }
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(base + path, {method, headers, body: form || (body === undefined ? undefined : JSON.stringify(body))});
  const data = response.status === 204 ? null : await response.json();
  assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
  return data;
}
(async () => {
  await req('/api/products', {expected:401});
  const co = await login('coordinator01'), wh = await login('warehouse01'), dr = await login('driver01');
  await req('/api/products', {session:dr, expected:403});
  await req('/api/products', {session:co, method:'POST', body:{}, csrf:false, expected:403});
  await req('/api/products', {session:co, method:'POST', body:{}, originValue:'http://bad.example', expected:403});
  await req('/api/products', {session:co, method:'POST', body:{product_code:'!',name:'',unit:'cai',current_unit_price_vnd:'-1'}, expected:422});
  const p1 = await req('/api/products', {session:co, method:'POST', expected:201, body:{product_code:'test-a-'+suffix,name:'Ban phim mau',unit:'cai',current_unit_price_vnd:'0'}});
  const p2 = await req('/api/products', {session:co, method:'POST', expected:201, body:{product_code:'test-b-'+suffix,name:'Chuot mau',unit:'cai',current_unit_price_vnd:'25'}});
  assert.equal(p1.current_unit_price_vnd,'0');
  const listed = await req('/api/products?page=1&page_size=100', {session:co});
  assert.ok(listed.items.some(x => x.id === p1.id && x.product_code === p1.product_code));
  const warehouse = await req('/api/warehouses', {session:co, method:'POST', expected:201, body:{warehouse_code:'test-kho-'+suffix,name:'Kho test',address:'Dia chi test'}});
  await req(`/api/warehouses/${warehouse.id}/inventory/${p1.id}`, {session:co, method:'PUT', body:{quantity:0}});
  const known = await req(`/api/warehouses/${warehouse.id}/inventory?product_code=${p1.product_code}`, {session:wh});
  const unknown = await req(`/api/warehouses/${warehouse.id}/inventory?product_code=${p2.product_code}`, {session:wh});
  assert.equal(known.inventory_status,'KNOWN'); assert.equal(known.items[0].quantity,0);
  assert.equal(unknown.inventory_status,'UNKNOWN'); assert.equal(unknown.items.length,0);
  await req(`/api/warehouses/${warehouse.id}/inventory/${p1.id}`, {session:wh,method:'PUT',body:{quantity:1},expected:403});
  const order = await req('/api/orders', {session:co,method:'POST',expected:201,body:{order_code:'test-dh-'+suffix,recipient_name:'Khach mau',delivery_address:'Dia chi mau',items:[{product_id:p1.id,quantity:1},{product_id:p2.id,quantity:2}]}});
  const availability = await req(`/api/orders/${order.id}/availability`,{session:wh});
  const result = availability.warehouses.find(x => x.warehouse_id === warehouse.id);
  assert.equal(result.status,'SHORTAGE'); assert.equal(result.items.find(x=>x.product_code===p1.product_code).available_quantity,0); assert.equal(result.items.find(x=>x.product_code===p2.product_code).status,'UNKNOWN'); assert.equal(availability.reservation_created,false);
  await req(`/api/orders/${order.id}/availability`,{session:dr,expected:403});
  const detail = await req(`/api/orders/${order.id}`,{session:dr});
  assert.ok(!('recipient_name' in detail) && !('delivery_address' in detail) && !('unit_price_vnd_snapshot' in detail.items[0]));
  await req(`/api/products/${p1.id}`,{session:co,method:'PATCH',body:{name:'Ten moi',current_unit_price_vnd:'99'}});
  const saved = await req(`/api/orders/${order.id}`,{session:co});
  assert.equal(saved.items.find(x=>x.product_id===p1.id).product_name_snapshot,'Ban phim mau');
  assert.equal(saved.items.find(x=>x.product_id===p1.id).unit_price_vnd_snapshot,'0');
  await req(`/api/orders/${order.id}/confirm`,{session:co,method:'POST'});
  await req(`/api/orders/${order.id}/confirm`,{session:co,method:'POST',expected:409});
  await req(`/api/orders/${order.id}/cancel`,{session:co,method:'POST'});
  await req(`/api/orders/${order.id}`,{session:co,method:'PATCH',body:{recipient_name:'Sua sau huy',reason:'Thử sửa đơn đã hủy'},expected:409});
  const racing = await req('/api/orders', {session:co,method:'POST',expected:201,body:{order_code:'test-race-'+suffix,recipient_name:'Khach mau',delivery_address:'Dia chi mau',items:[{product_id:p1.id,quantity:1}]}});
  const concurrent = await Promise.all([1, 2].map(() => fetch(`${base}/api/orders/${racing.id}/confirm`, {method:'POST',headers:{origin,cookie:co.cookie,'x-csrf-token':co.csrf}})));
  assert.deepEqual(concurrent.map(r => r.status).sort(), [200,409]);
  const csvHead='order_code,recipient_name,delivery_address,product_code,quantity\n';
  let form=new FormData(); form.append('file',new Blob([csvHead+`test-invalid-${suffix},Khach,Dia chi,${p1.product_code},1\ntest-invalid2-${suffix},Khach,Dia chi,missing-${suffix},1\n`],{type:'text/csv'}),'bad.csv');
  await req('/api/order-imports/csv',{session:co,method:'POST',form,expected:422});
  const noPartial = await req(`/api/orders?q=test-invalid-${suffix}`,{session:co}); assert.equal(noPartial.pagination.total_items,0);
  form=new FormData(); form.append('file',new Blob([csvHead+`test-csv-${suffix},Khach,Dia chi,${p1.product_code},1\n`],{type:'text/csv'}),'ok.csv');
  const imported=await req('/api/order-imports/csv',{session:co,method:'POST',form,expected:201}); assert.equal(imported.created_order_count,1);
  if (process.env.TEST_DATABASE_URL) {
    const dbUrl = new URL(process.env.TEST_DATABASE_URL);
    if (!['localhost', '127.0.0.1'].includes(dbUrl.hostname) || !dbUrl.pathname.startsWith('/fulfillops_test')) throw new Error('TEST_DATABASE_URL must point to an isolated local fulfillops_test database.');
    const { Client } = require('pg');
    const db = new Client({connectionString:process.env.TEST_DATABASE_URL});
    const trigger = `test_csv_fail_${suffix}`;
    const first = `test-tx-a-${suffix}`, second = `test-tx-b-${suffix}`;
    await db.connect();
    try {
      await db.query(`CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.order_code = '${second}' THEN RAISE EXCEPTION 'test write failure'; END IF; RETURN NEW; END $$`);
      await db.query(`CREATE TRIGGER ${trigger} BEFORE INSERT ON orders FOR EACH ROW EXECUTE FUNCTION ${trigger}()`);
      const failing = new FormData();
      failing.append('file',new Blob([csvHead+`${first},Khach,Dia chi,${p1.product_code},1\n${second},Khach,Dia chi,${p1.product_code},1\n`],{type:'text/csv'}),'rollback.csv');
      await req('/api/order-imports/csv',{session:co,method:'POST',form:failing,expected:500});
      const check = await db.query('SELECT count(*)::int AS n FROM orders WHERE order_code = ANY($1)', [[first,second]]);
      assert.equal(check.rows[0].n,0,'database write failure must roll back the whole import');
      console.log('TC-029 PASS: PostgreSQL fault during second order rolls back both CSV orders');
    } finally {
      await db.query(`DROP TRIGGER IF EXISTS ${trigger} ON orders`);
      await db.query(`DROP FUNCTION IF EXISTS ${trigger}()`);
      await db.end();
    }
  } else {
    console.log('SKIP: PostgreSQL write-failure rollback test requires TEST_DATABASE_URL');
  }
  console.log('PASS: auth/roles/CSRF, product validation/zero, inventory known-zero/unknown, order snapshot/lifecycle/concurrent confirm/availability, CSV success and no partial writes via HTTP');
})().catch(err => { console.error(err.message); process.exitCode=1; });
