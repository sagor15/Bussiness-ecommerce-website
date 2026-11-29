import { notifyOrderLater } from '../services/notify.js';
import { Router } from 'express';
import { pool } from '../config/database.js';
import { validateSslCommerzPayment } from '../services/sslcommerz.js';
import { env } from '../config/env.js';
const router=Router();
async function processCallback(req,res){
  const isIpn=req.path.endsWith('/ipn');
  const finish=(url,status=200)=>isIpn?res.status(status).json({received:true}):res.redirect(url);
  const payload={...req.query,...req.body}; const tranId=String(payload.tran_id||'');
  if(!tranId){return finish(`${env.CLIENT_ORIGIN}/?payment=invalid`,400);}
  try{
    const [[payment]]=await pool.execute(`SELECT p.id,p.order_id,p.amount,p.currency,p.payment_status,o.order_number FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.provider='sslcommerz' AND p.provider_transaction_id=? LIMIT 1`,[tranId]);
    if(!payment) return finish(`${env.CLIENT_ORIGIN}/?payment=not_found`,404);
    let validation=null;
    if(payload.val_id && ['success','ipn'].includes(req.params.result||'success')) validation=await validateSslCommerzPayment(String(payload.val_id));
    if(validation && ['VALID','VALIDATED'].includes(validation.status) && Number(validation.amount).toFixed(2)===Number(payment.amount).toFixed(2) && validation.currency==='BDT' && validation.tran_id===tranId && Number(validation.risk_level||0)===0){
      // The browser redirect and the IPN both arrive; only the first one should write the timeline entry.
      if(payment.payment_status!=='paid'){
        await pool.execute(`UPDATE payments SET payment_status='paid',paid_at=COALESCE(paid_at,NOW()) WHERE id=?`,[payment.id]);
        await pool.execute(`UPDATE orders SET order_status=IF(order_status='pending','confirmed',order_status) WHERE id=?`,[payment.order_id]);
        await pool.execute(`INSERT INTO order_tracking_events(order_id,status,note,source) VALUES(?,'payment_paid','SSLCOMMERZ payment verified','payment_gateway')`,[payment.order_id]);
        const [[after]]=await pool.execute('SELECT order_status FROM orders WHERE id=?',[payment.order_id]);
        if(after?.order_status==='cancelled') await pool.execute(`INSERT INTO order_tracking_events(order_id,status,note,source) VALUES(?,'payment_after_cancel','Payment received after the order was cancelled (auto-expiry). Refund the customer or re-create the order.','payment_gateway')`,[payment.order_id]);
        else notifyOrderLater(payment.order_id,'confirmed');
      }
      return finish(`${env.CLIENT_ORIGIN}/?payment=success&order=${encodeURIComponent(payment.order_number)}`);
    }
    if(validation && Number(validation.risk_level||0)===1) return finish(`${env.CLIENT_ORIGIN}/?payment=review&order=${encodeURIComponent(payment.order_number)}`);
    if(payload.status && ['FAILED','CANCELLED','EXPIRED','UNATTEMPTED'].includes(String(payload.status).toUpperCase())) await pool.execute(`UPDATE payments SET payment_status='failed' WHERE id=? AND payment_status<>'paid'`,[payment.id]);
    return finish(`${env.CLIENT_ORIGIN}/?payment=failed&order=${encodeURIComponent(payment.order_number)}`);
  }catch(error){console.error('SSLCOMMERZ callback error:',error.message);return finish(`${env.CLIENT_ORIGIN}/?payment=verification_error`,500);}
}
router.post('/sslcommerz/success',(req,res)=>{req.params.result='success';return processCallback(req,res);});
router.post('/sslcommerz/ipn',(req,res)=>{req.params.result='ipn';return processCallback(req,res);});
router.post('/sslcommerz/fail',(req,res)=>{req.params.result='fail';return processCallback(req,res);});
router.post('/sslcommerz/cancel',(req,res)=>{req.params.result='cancel';return processCallback(req,res);});
export default router;
