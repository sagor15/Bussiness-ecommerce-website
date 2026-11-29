import { env } from '../config/env.js';
const BASE='https://portal.packzy.com/api/v1';
function headers(){if(!env.STEADFAST_API_KEY||!env.STEADFAST_SECRET_KEY)throw new Error('Steadfast API credentials are not configured');return {'Api-Key':env.STEADFAST_API_KEY,'Secret-Key':env.STEADFAST_SECRET_KEY,'Content-Type':'application/json','Accept':'application/json'};}
export async function createSteadfastOrder(order){
 const address=typeof order.shipping_address==='string'?JSON.parse(order.shipping_address):order.shipping_address;
 const recipientAddress=[address?.address_line,address?.upazila,address?.district,address?.division].filter(Boolean).join(', ').slice(0,250);
 const response=await fetch(`${BASE}/create_order`,{method:'POST',headers:headers(),body:JSON.stringify({invoice:order.order_number,recipient_name:order.customer_name,recipient_phone:order.customer_phone,recipient_address:recipientAddress,cod_amount:Number(order.cod_amount||0),note:`Sagor Ventures ${order.order_number}`,item_description:order.item_description||'E-commerce parcel'})});
 const data=await response.json();const result=data.consignment||data.data?.consignment||data.data||data;if(!response.ok||!(result.consignment_id||result.tracking_code||data.consignment_id||data.tracking_code))throw new Error(data.message||'Steadfast parcel booking failed');return {...data,consignment:result};
}
export async function getSteadfastStatus(consignmentId){const response=await fetch(`${BASE}/status_by_cid/${encodeURIComponent(consignmentId)}`,{headers:headers()});const data=await response.json();if(!response.ok)throw new Error(data.message||'Courier status lookup failed');return data.data||data;}
