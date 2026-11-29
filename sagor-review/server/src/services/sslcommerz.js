import { env } from '../config/env.js';

const base = env.SSL_COMMERZ_SANDBOX === 'true' ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com';
function requiredCredentials(){ if(!env.SSL_COMMERZ_STORE_ID || !env.SSL_COMMERZ_STORE_PASSWORD) throw new Error('SSLCOMMERZ merchant credentials are not configured'); }
export async function startSslCommerzPayment({orderId,orderNumber,total,customer,attempt}){
  requiredCredentials();
  const tranId=`SV-${orderNumber}-${orderId}${attempt?`-R${attempt}`:''}`;
  if (Number(total) < 10 || Number(total) > 500000) throw new Error('SSLCOMMERZ supports transaction amounts from BDT 10 to BDT 500000');
  const body = new URLSearchParams({
    store_id:env.SSL_COMMERZ_STORE_ID,store_passwd:env.SSL_COMMERZ_STORE_PASSWORD,total_amount:Number(total).toFixed(2),currency:'BDT',tran_id:tranId,
    success_url:`${env.PUBLIC_API_URL}/api/payments/sslcommerz/success`,fail_url:`${env.PUBLIC_API_URL}/api/payments/sslcommerz/fail`,cancel_url:`${env.PUBLIC_API_URL}/api/payments/sslcommerz/cancel`,ipn_url:`${env.PUBLIC_API_URL}/api/payments/sslcommerz/ipn`,
    cus_name:customer.name,cus_email:customer.email||'customer@sagorventures.local',cus_phone:customer.phone,cus_add1:'Bangladesh',cus_city:'Dhaka',cus_country:'Bangladesh',shipping_method:'NO',product_name:'Sagor Ventures Order',product_category:'E-commerce',product_profile:'physical-goods',num_of_item:'1'
  });
  const response=await fetch(`${base}/gwprocess/v4/api.php`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
  const data=await response.json(); if(!response.ok || data.status!=='SUCCESS' || !data.GatewayPageURL) throw new Error(data.failedreason||'SSLCOMMERZ session creation failed');
  // The gateway session response does not echo tran_id, so return the id we sent; the payment callback looks it up.
  return {...data,tran_id:tranId};
}
export async function validateSslCommerzPayment(valId){
  requiredCredentials();
  const url=new URL(`${base}/validator/api/validationserverAPI.php`);url.searchParams.set('val_id',valId);url.searchParams.set('store_id',env.SSL_COMMERZ_STORE_ID);url.searchParams.set('store_passwd',env.SSL_COMMERZ_STORE_PASSWORD);url.searchParams.set('format','json');
  const response=await fetch(url);const data=await response.json();if(!response.ok)throw new Error('SSLCOMMERZ validation request failed');return data;
}
