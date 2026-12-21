const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const api=require(process.cwd()+'/backend/test/fulfillment-fixture.cjs').setup(after);
test('Order audit accepts pagination only', async ()=>{
  const co=await api.login('coordinator01');
  const code='qa-'+randomUUID().slice(0,10);
  const product=await api.post('/products',co,{product_code:code,name:'Sản phẩm kiểm thử',unit:'cai',current_unit_price_vnd:'1200'});
  const order=await api.post('/orders',co,{order_code:code,recipient_name:'Khách thử',recipient_phone:'0900002211',delivery_address:'Địa chỉ thử',items:[{product_id:product.id,quantity:1}]});
  const base='/orders/'+order.id+'/audit';
  const before=await api.get(base+'?page=1&page_size=20',co);
  assert.ok(before.items.length);
  const statuses=[];
  for(const q of ['status=CONFIRMED','fulfillment_status=DELIVERED','expected_delivery_at=2030-08-13']){
    const result=await api.send(base+'?'+q,{session:co});
    statuses.push(result.status);
    console.log(q, result.status, result.data.code || 'OK', 'sameRows', JSON.stringify(before.items)===JSON.stringify(result.data.items));
  }
  assert.deepEqual(statuses,[400,400,400]);
});
