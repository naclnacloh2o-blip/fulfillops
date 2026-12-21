import { JSDOM } from "jsdom";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import React from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost:5173/imports" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location, Event: dom.window.Event });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, cleanup, waitFor, act } = await import("@testing-library/react");
const { OrdersPage } = await import("../src/features/orders/OrdersPage");

afterEach(() => cleanup());

test('B5 giữ đúng bộ lọc khi lệnh sửa liên hệ hoàn thành muộn',async()=>{
  const detail = {
    id: "11111111-1111-4111-8111-111111111111",
    order_code: "DH-QD01",
    recipient_name: "Khách cũ",
    delivery_address: "Địa chỉ cũ",
    recipient_phone: null,
    expected_delivery_at: null,
    status: "CONFIRMED",
    created_by: "coordinator-1",
    confirmed_at: "2026-12-13T01:00:00.000Z",
    cancelled_at: null,
    created_at: "2026-12-13T00:00:00.000Z",
    updated_at: "2026-12-13T01:00:00.000Z",
    version: 4,
    item_type_count: 1,
    order_total_vnd: "100000",
    can_edit_contact: true,
    items: [{
      id: "item-1",
      product_id: "product-1",
      product_code_snapshot: "AO-01",
      product_name_snapshot: "Áo",
      unit_snapshot: "cai",
      quantity: 10,
      unit_price_vnd_snapshot: "10000",
      unit_weight_kg_snapshot: null,
      line_total_vnd: "100000",
    }],
  };

  const listRequests: string[]=[];
  const json=(value:unknown)=>new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}});
  let finish!: (value:Response)=>void;
  const delayed=new Promise<Response>(resolve=>{finish=resolve});
  let saving=false;
  globalThis.fetch=async(input,init)=>{
    const url=String(input);
    if(url.startsWith('/api/orders?')){
      listRequests.push(url);
      const filtered=url.includes('fulfillment_status=DELIVERED');
      const items=filtered?[]:[detail];
      return json({items,pagination:{page:1,page_size:20,total_items:items.length,total_pages:items.length}});
    }
    if(url.startsWith('/api/products?'))return json({items:[],pagination:{page:1,page_size:100,total_items:0,total_pages:0}});
    if(url==='/api/orders/'+detail.id&&init?.method==='PATCH'){saving=true;return delayed;}
    if(url==='/api/orders/'+detail.id)return json(detail);
    throw Error('Unexpected '+url);
  };
  render(<OrdersPage role="COORDINATOR" />);
  fireEvent.click(await screen.findByRole('button',{name:'Chi tiết'}));
  fireEvent.click(await screen.findByRole('button',{name:'✎ Sửa địa chỉ / điện thoại'}));
  fireEvent.change(screen.getByLabelText(/Địa chỉ giao hàng/),{target:{value:'Địa chỉ mới'}});
  const reason=screen.queryByLabelText(/Lý do sửa đơn/);
  if(reason) fireEvent.change(reason,{target:{value:'Khách đổi điểm nhận'}});
  fireEvent.click(screen.getByRole('button',{name:/Lưu cập nhật đơn/}));
  await waitFor(()=>assert.equal(saving,true));
  const select=screen.getByLabelText("Kết quả thực hiện") as HTMLSelectElement;
  assert.equal(select.disabled,false);
  fireEvent.change(select,{target:{value:'DELIVERED'}});
  await waitFor(()=>assert.match(listRequests.at(-1)!,/fulfillment_status=DELIVERED/));
  await waitFor(()=>assert.equal(screen.queryByRole('cell',{name:'DH-QD01'}),null));
  await act(async()=>finish(json({...detail,version:5,delivery_address:'Địa chỉ mới'})));
  await screen.findByText('Đã cập nhật địa chỉ và điện thoại trước khi bàn giao cho bên vận chuyển.');
  console.log('listRequests',JSON.stringify(listRequests));
  console.log('filter',select.value,'unmatchedRowAppears',!!screen.queryByRole('cell',{name:'DH-QD01'}));
  assert.equal(select.value,'DELIVERED');
  assert.equal(!!screen.queryByRole('cell',{name:'DH-QD01'}),false);
});
