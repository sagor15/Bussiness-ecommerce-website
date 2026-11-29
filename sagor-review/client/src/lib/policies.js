// Default policy texts for a Bangladesh online shop. They use live store settings (name, email, phone, address,
// delivery fee) but the wording and the numbers in POLICY below are DEFAULTS: edit them to match how you really
// operate and have them reviewed (SSLCOMMERZ and Bangladeshi consumer law expect them to match your practice).
export const POLICY = {
  returnWindowDays: 7,          // days after delivery to request a return
  refundWorkingDays: '7–10',    // working days to refund once the returned item is received and checked
  deliveryInsideDhaka: '1–3',   // working days
  deliveryOutsideDhaka: '3–7',  // working days
  unpaidOnlineExpiryMinutes: 30 // keep in sync with PENDING_PAYMENT_EXPIRE_MIN on the server
};

const taka = (n) => `৳${Number(n || 0).toLocaleString('en-BD')}`;

export function policyPages(store = {}) {
  const name = store.store_name || 'Sagor Ventures';
  const email = store.support_email || '';
  const phone = store.support_phone || '';
  const address = store.address || '';
  const contactLine = [email && `Email: ${email}`, phone && `Phone: ${phone}`, address && `Address: ${address}`].filter(Boolean);
  const contactText = contactLine.length ? contactLine.join(' · ') : 'Please use the contact page to reach us.';
  const fee = Number(store.delivery_fee || 0); const free = Number(store.free_delivery_threshold || 0);
  const P = POLICY;

  return {
    terms: { title: 'Terms & Conditions', updated: true, sections: [
      ['Agreement', `By browsing ${name} or placing an order you agree to these terms. If you do not agree, please do not use the website.`],
      ['Accounts', 'You must give correct name, phone and address. You are responsible for keeping your password safe and for activity under your account.'],
      ['Products and prices', 'All prices are in Bangladeshi Taka (BDT) and include applicable taxes unless stated otherwise. We try to keep descriptions, images and stock accurate; if a mistake is found we may correct it or cancel the affected order and refund any payment.'],
      ['Orders and payment', `You can pay by Cash on Delivery or online (cards, mobile banking and internet banking through SSLCOMMERZ). An order is confirmed after we accept it; for online payments, the order is confirmed once the payment is verified. If an online payment is not completed within ${P.unpaidOnlineExpiryMinutes} minutes, the order is cancelled automatically and the items are released back to stock.`],
      ['Cancellation', 'You can cancel an order from your account until it is shipped. Paid online orders are refunded as described in the Return & Refund Policy.'],
      ['Delivery and returns', 'Delivery is described in the Shipping & Delivery policy and returns in the Return & Refund Policy. Both form part of these terms.'],
      ['Coupons and offers', 'Coupons are limited by their stated conditions (minimum order, validity, usage limits) and cannot be exchanged for cash.'],
      ['Acceptable use', 'Do not misuse the site, attempt to disrupt it, place fake or fraudulent orders, or use it for anything unlawful. We may suspend accounts that do.'],
      ['Liability', 'To the extent allowed by law, we are not liable for indirect losses. Nothing here limits your rights under Bangladeshi consumer protection law.'],
      ['Governing law', 'These terms are governed by the laws of Bangladesh.'],
      ['Changes', 'We may update these terms. The version on this page applies to orders placed after the update.'],
      ['Contact', contactText]
    ] },
    privacy: { title: 'Privacy Policy', updated: true, sections: [
      ['What we collect', 'Name, email, phone number, delivery address, order history, and basic technical data. If you sign in with Google, we receive your name, email and profile picture from Google.'],
      ['Payments', 'Card, mobile-banking and internet-banking details are entered on the SSLCOMMERZ payment page. We never see or store them; we only receive the payment status and transaction reference.'],
      ['How we use it', 'To process and deliver orders, send order updates by email/SMS, provide support, prevent fraud and improve the shop.'],
      ['Who we share it with', 'Only service providers who need it to serve you: payment gateway (SSLCOMMERZ), courier companies (for example Steadfast) for delivery, and email/SMS providers for notifications. We do not sell your personal data.'],
      ['Storage on your device', 'We keep your login session on your device (browser storage) so you stay signed in. Clearing browser data or logging out removes it.'],
      ['Retention', 'We keep order records as long as needed for accounting, legal and support purposes, and keep account data until you ask us to delete it (orders we must retain may be kept in a limited form).'],
      ['Your choices', 'You can update your profile in your account, unsubscribe from marketing messages, and ask us to correct or delete your data by contacting us.'],
      ['Security', 'Passwords are stored hashed, traffic uses HTTPS, and access to customer data is restricted to authorised staff. No system is perfectly secure, so please choose a strong password.'],
      ['Contact', contactText]
    ] },
    returns: { title: 'Return & Refund Policy', updated: true, sections: [
      ['Return window', `You can request a return within ${P.returnWindowDays} days of delivery if the item is damaged, defective, wrong, or significantly different from its description.`],
      ['Condition', 'Items must be unused, in original packaging, with tags and accessories. We may refuse items that show use, damage after delivery, or missing parts.'],
      ['Not returnable', 'Items marked non-returnable on the product page, personal-care or hygiene items once opened, and gift cards or digital goods.'],
      ['How to request', `Contact us with your order number and photos of the problem within the return window. We will confirm the next step (pickup or drop-off) by phone/SMS. ${contactText}`],
      ['Refunds', `After we receive and check the item, we refund within ${P.refundWorkingDays} working days. Online payments are refunded to the original payment method through SSLCOMMERZ (your bank may need extra time). Cash on Delivery orders are refunded by bKash, Nagad or bank transfer to the account you provide.`],
      ['Delivery charges', 'If the return is due to our mistake (damaged, defective or wrong item) we refund the delivery charge too. For other returns the delivery charge is non-refundable.'],
      ['Cancelled orders', `Orders cancelled before shipping are refunded in full. Online-payment orders that are never paid are cancelled automatically after ${P.unpaidOnlineExpiryMinutes} minutes and no money is taken.`]
    ] },
    shipping: { title: 'Shipping & Delivery', updated: true, sections: [
      ['Where we deliver', 'We deliver across Bangladesh through trusted courier partners.'],
      ['Delivery time', `Inside Dhaka: ${P.deliveryInsideDhaka} working days. Outside Dhaka: ${P.deliveryOutsideDhaka} working days after the order is confirmed. Public holidays and bad weather can cause delays.`],
      ['Delivery charge', fee > 0 ? `A delivery charge of ${taka(fee)} applies${free > 0 ? `; orders of ${taka(free)} or more get free delivery` : ''}. The exact amount is shown at checkout before you pay.` : 'The delivery charge, if any, is shown at checkout before you pay.'],
      ['Tracking', 'You receive an email/SMS when your order is confirmed and when it is handed to the courier, with a tracking number when available.'],
      ['Cash on Delivery', 'Please keep the exact amount ready. Repeated refusal of COD parcels may lead us to require advance payment for future orders.'],
      ['Failed delivery', 'If we cannot reach you after several attempts, the parcel returns to us and we will contact you to re-send or cancel.'],
      ['Contact', contactText]
    ] },
    about: { title: `About ${name}`, sections: [
      ['Who we are', `${name} is a Bangladesh-based online shop offering carefully selected everyday essentials and distinctive finds.`],
      ['What we promise', 'Clear prices in BDT, honest product descriptions, secure payment through SSLCOMMERZ or Cash on Delivery, and support you can actually reach.'],
      ['Get in touch', contactText]
    ] },
    contact: { title: 'Contact us', sections: [
      ['Customer support', contactText],
      ['Before you write', 'Please keep your order number ready (you can find it in My Orders) so we can help faster.']
    ] }
  };
}
export const POLICY_LINKS = [['terms', 'Terms & Conditions'], ['privacy', 'Privacy Policy'], ['returns', 'Return & Refund'], ['shipping', 'Shipping & Delivery'], ['about', 'About us'], ['contact', 'Contact']];
