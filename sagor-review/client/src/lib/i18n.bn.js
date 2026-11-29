// English -> Bangla (বাংলা) dictionary for the admin panel.
// Keys are the exact English text (trimmed). Fragments such as "orders ·" exist because React renders
// "{count} orders · {total}" as separate text nodes. Add new admin text here to translate it.
export const BN = {
  // --- Navigation & chrome
  'SAGOR VENTURES': 'সাগর ভেঞ্চার্স', 'Sagor Ventures': 'সাগর ভেঞ্চার্স', 'Control Center': 'কন্ট্রোল সেন্টার',
  'Overview': 'ওভারভিউ', 'Products': 'পণ্য', 'Orders': 'অর্ডার', 'Categories': 'ক্যাটাগরি', 'Customers': 'গ্রাহক',
  'Activity log': 'অ্যাক্টিভিটি লগ', 'Inventory': 'ইনভেন্টরি', 'Coupons': 'কুপন', 'Reports': 'রিপোর্ট', 'Reviews': 'রিভিউ',
  'Staff': 'স্টাফ', 'Settings': 'সেটিংস', 'Sign out': 'সাইন আউট', 'Refresh': 'রিফ্রেশ', 'Section': 'বিভাগ',
  'Administration /': 'অ্যাডমিনিস্ট্রেশন /', 'Dashboard overview': 'ড্যাশবোর্ড ওভারভিউ',
  dashboard: 'ড্যাশবোর্ড', products: 'পণ্য', orders: 'অর্ডার', categories: 'ক্যাটাগরি', customers: 'গ্রাহক', activity: 'অ্যাক্টিভিটি লগ',
  inventory: 'ইনভেন্টরি', coupons: 'কুপন', reports: 'রিপোর্ট', reviews: 'রিভিউ', staff: 'স্টাফ', settings: 'সেটিংস',
  'Add product': 'পণ্য যোগ করুন', 'Loading live data…': 'ডেটা লোড হচ্ছে…', 'Loading…': 'লোড হচ্ছে…', 'Loading order…': 'অর্ডার লোড হচ্ছে…',

  // --- Login
  'Admin sign in': 'অ্যাডমিন সাইন ইন', 'Email': 'ইমেইল', 'Password': 'পাসওয়ার্ড', 'Sign in securely': 'নিরাপদে সাইন ইন করুন', 'Signing in…': 'সাইন ইন হচ্ছে…',
  'Use an existing active admin or super_admin account. Customer accounts cannot access this panel.': 'সক্রিয় অ্যাডমিন বা সুপার অ্যাডমিন অ্যাকাউন্ট ব্যবহার করুন। গ্রাহকের অ্যাকাউন্ট দিয়ে এই প্যানেলে ঢোকা যায় না।',
  'এই অ্যাকাউন্টে Admin access নেই': 'এই অ্যাকাউন্টে অ্যাডমিন অ্যাক্সেস নেই',

  // --- Dashboard
  'Total sales': 'মোট বিক্রয়', 'Recent orders': 'সাম্প্রতিক অর্ডার', 'Top selling products': 'সবচেয়ে বেশি বিক্রীত পণ্য',
  'No orders recorded yet.': 'এখনো কোনো অর্ডার নেই।', 'Sales data will appear after orders are recorded.': 'অর্ডার হলে বিক্রয়ের তথ্য এখানে দেখা যাবে।',
  'Low-stock products:': 'কম স্টকের পণ্য:', 'Sales · last 30 days': 'বিক্রয় · শেষ ৩০ দিন', 'No sales in the last 30 days.': 'শেষ ৩০ দিনে কোনো বিক্রয় নেই।',
  'Orders by status': 'অবস্থা অনুযায়ী অর্ডার', 'No orders yet.': 'এখনো কোনো অর্ডার নেই।', 'Low stock (5 or fewer)': 'কম স্টক (৫ বা তার কম)',
  'Manage stock →': 'স্টক পরিচালনা →', 'All published products are well stocked.': 'সব প্রকাশিত পণ্যের স্টক যথেষ্ট আছে।',
  'sold': 'বিক্রি হয়েছে', 'left': 'বাকি', 'orders ·': 'অর্ডার ·', 'Daily sales bars': 'দৈনিক বিক্রয়ের চার্ট',

  // --- Products
  'Product': 'পণ্য', 'SKU': 'এসকেইউ', 'Price': 'মূল্য', 'Stock': 'স্টক', 'Status': 'অবস্থা', 'Actions': 'অ্যাকশন', 'Action': 'অ্যাকশন',
  'No category': 'কোনো ক্যাটাগরি নেই', 'Edit': 'সম্পাদনা', 'Archive': 'আর্কাইভ', 'Edit product': 'পণ্য সম্পাদনা',
  'No products yet. Click “Add product” to create the first one.': 'এখনো কোনো পণ্য নেই। প্রথম পণ্য তৈরি করতে “পণ্য যোগ করুন” চাপুন।',
  'Product name': 'পণ্যের নাম', 'Slug (optional)': 'স্লাগ (ঐচ্ছিক)', 'Price (BDT)': 'মূল্য (টাকা)', 'Compare at price': 'পূর্বের/তুলনামূলক মূল্য',
  'Stock quantity': 'স্টকের পরিমাণ', 'Image URL': 'ছবির লিংক', 'Category': 'ক্যাটাগরি', 'Short description': 'সংক্ষিপ্ত বিবরণ',
  'Description': 'বিবরণ', 'Featured product': 'ফিচার্ড পণ্য', 'Save product': 'পণ্য সংরক্ষণ করুন', 'Saving…': 'সংরক্ষণ হচ্ছে…', 'Cancel': 'বাতিল',
  'Draft': 'ড্রাফট', 'Published': 'প্রকাশিত', 'Pending': 'অপেক্ষমাণ', 'Archived': 'আর্কাইভ করা', draft: 'ড্রাফট', published: 'প্রকাশিত', archived: 'আর্কাইভ করা',

  // --- Orders
  'Order': 'অর্ডার', 'Customer': 'গ্রাহক', 'Total': 'মোট', 'Payment': 'পেমেন্ট', 'Details': 'বিস্তারিত', 'Approve': 'অনুমোদন', 'Processing': 'প্রসেসিং',
  'Ship': 'শিপ করুন', 'Delivered': 'ডেলিভারি হয়েছে', 'Book Steadfast': 'স্টেডফাস্ট বুক করুন', 'Refresh tracking': 'ট্র্যাকিং রিফ্রেশ',
  'Search order no., name or phone': 'অর্ডার নং, নাম বা ফোন দিয়ে খুঁজুন', 'All statuses': 'সব অবস্থা', 'Search': 'খুঁজুন', 'No orders found.': 'কোনো অর্ডার পাওয়া যায়নি।',
  'Coupon': 'কুপন', pending: 'অপেক্ষমাণ', confirmed: 'নিশ্চিত', processing: 'প্রসেসিং', shipped: 'শিপ হয়েছে', delivered: 'ডেলিভারি হয়েছে',
  cancelled: 'বাতিল', refunded: 'ফেরত দেওয়া হয়েছে', unpaid: 'অপরিশোধিত', paid: 'পরিশোধিত', failed: 'ব্যর্থ', Paid: 'পরিশোধিত', Unpaid: 'অপরিশোধিত',
  Confirmed: 'নিশ্চিত', Shipped: 'শিপ হয়েছে', Cancelled: 'বাতিল', Refunded: 'ফেরত দেওয়া হয়েছে', Failed: 'ব্যর্থ',
  'Courier booked. Consignment:': 'কুরিয়ার বুক হয়েছে। কনসাইনমেন্ট:', 'Courier status refreshed:': 'কুরিয়ারের অবস্থা হালনাগাদ হয়েছে:',

  // --- Order details popup
  'Placed': 'অর্ডার করা হয়েছে', 'Delivery address': 'ডেলিভারির ঠিকানা', 'Items (': 'আইটেম (', 'Subtotal': 'সাবটোটাল', 'Discount': 'ছাড়', 'Delivery': 'ডেলিভারি',
  'Free': 'ফ্রি', 'Courier': 'কুরিয়ার', 'Not booked yet': 'এখনো বুক করা হয়নি', 'No payment record': 'কোনো পেমেন্ট রেকর্ড নেই', 'Cash on delivery': 'ক্যাশ অন ডেলিভারি',
  'Online (SSLCOMMERZ)': 'অনলাইন (SSLCOMMERZ)', 'Timeline': 'টাইমলাইন', 'Show less': 'কম দেখান', 'Print': 'প্রিন্ট', 'Close': 'বন্ধ করুন', 'Paid': 'পরিশোধিত',
  'Customer reviews': 'গ্রাহকের রিভিউ', 'SSLCOMMERZ': 'SSLCOMMERZ', 'admin': 'অ্যাডমিন', 'customer': 'গ্রাহক', 'system': 'সিস্টেম', 'steadfast': 'স্টেডফাস্ট',
  'payment gateway': 'পেমেন্ট গেটওয়ে', 'payment_gateway': 'পেমেন্ট গেটওয়ে', 'Order placed': 'অর্ডার দেওয়া হয়েছে', 'Courier In Transit': 'কুরিয়ার পথে আছে',
  'Payment Paid': 'পেমেন্ট সম্পন্ন', 'Courier Booked': 'কুরিয়ার বুক হয়েছে', 'Courier Delivered': 'কুরিয়ারে ডেলিভারি হয়েছে', 'Courier Pending': 'কুরিয়ার অপেক্ষমাণ',
  'Courier Picked Up': 'কুরিয়ার সংগ্রহ করেছে', 'Courier Returned': 'কুরিয়ার ফেরত', 'Cancelled by customer': 'গ্রাহক বাতিল করেছেন',

  // --- Customers
  'No customer accounts found yet.': 'এখনো কোনো গ্রাহক অ্যাকাউন্ট নেই।', 'Search name, email, phone': 'নাম, ইমেইল বা ফোন দিয়ে খুঁজুন', 'View': 'দেখুন',
  'No phone': 'ফোন নেই', 'Saved addresses': 'সংরক্ষিত ঠিকানা', 'None': 'নেই', 'No orders': 'কোনো অর্ডার নেই', 'Suspend': 'সাময়িক বন্ধ', 'Reactivate': 'আবার চালু করুন',
  'Status:': 'অবস্থা:', active: 'সক্রিয়', suspended: 'স্থগিত', 'Active': 'সক্রিয়', 'Inactive': 'নিষ্ক্রিয়',
  'Suspend this customer? They will be blocked from ordering.': 'এই গ্রাহককে স্থগিত করবেন? তিনি আর অর্ডার করতে পারবেন না।', 'Reactivate this customer?': 'এই গ্রাহককে আবার সক্রিয় করবেন?',
  '· default': '· ডিফল্ট', '· joined': '· যোগ দিয়েছেন', 'Customer active': 'গ্রাহক সক্রিয় করা হয়েছে', 'Customer suspended': 'গ্রাহক স্থগিত করা হয়েছে',

  // --- Categories & activity
  'No categories found.': 'কোনো ক্যাটাগরি পাওয়া যায়নি।', 'Actor': 'কে করেছেন', 'Entity': 'বিষয়', 'Date': 'তারিখ', 'IP': 'আইপি', 'System': 'সিস্টেম',
  'No activity recorded yet.': 'এখনো কোনো কার্যক্রম নথিভুক্ত হয়নি।',

  // --- Settings
  'Store settings': 'স্টোর সেটিংস', 'These values are saved to the database.': 'এই তথ্যগুলো ডাটাবেসে সংরক্ষিত হয়।', 'Store name': 'স্টোরের নাম', 'Support email': 'সাপোর্ট ইমেইল',
  'Support phone': 'সাপোর্ট ফোন', 'Store address': 'স্টোরের ঠিকানা', 'Currency (BDT/USD)': 'মুদ্রা (BDT/USD)', 'Delivery fee': 'ডেলিভারি ফি', 'Free delivery threshold': 'ফ্রি ডেলিভারির সীমা',
  'Maintenance mode': 'রক্ষণাবেক্ষণ মোড', 'Save settings': 'সেটিংস সংরক্ষণ করুন', 'Storefront theme': 'স্টোরফ্রন্ট থিম',
  'Choose one of four standard color themes. Theme changes require a separate admin password.': 'চারটি স্ট্যান্ডার্ড রঙের থিমের একটি বেছে নিন। থিম বদলাতে আলাদা অ্যাডমিন পাসওয়ার্ড লাগবে।',
  'Forest & Gold': 'ফরেস্ট ও গোল্ড', 'Ocean Blue': 'ওশান ব্লু', 'Royal Plum': 'রয়্যাল প্লাম', 'Terracotta': 'টেরাকোটা', 'Separate theme admin password': 'থিমের জন্য আলাদা অ্যাডমিন পাসওয়ার্ড',
  'Enter separate admin password': 'আলাদা অ্যাডমিন পাসওয়ার্ড দিন', 'Save theme securely': 'নিরাপদে থিম সংরক্ষণ করুন', 'Selected': 'নির্বাচিত',
  'Theme successfully updated. Refresh the storefront to see the selected theme.': 'থিম সফলভাবে বদলানো হয়েছে। নির্বাচিত থিম দেখতে স্টোরফ্রন্ট রিফ্রেশ করুন।',
  'Store settings saved': 'স্টোর সেটিংস সংরক্ষিত হয়েছে',

  // --- Coupons
  'New coupon': 'নতুন কুপন', 'Edit coupon': 'কুপন সম্পাদনা', 'Code': 'কোড', 'Min order': 'ন্যূনতম অর্ডার', 'Used': 'ব্যবহৃত', 'Valid until': 'মেয়াদ',
  'No expiry': 'মেয়াদ নেই', 'Disabled': 'বন্ধ', 'No coupons yet.': 'এখনো কোনো কুপন নেই।', 'Type': 'ধরন', 'Percentage (%)': 'শতাংশ (%)', 'Fixed amount (৳)': 'নির্দিষ্ট টাকা (৳)',
  'Value': 'মান', 'Minimum order (৳)': 'ন্যূনতম অর্ডার (৳)', 'Max discount (৳, optional)': 'সর্বোচ্চ ছাড় (৳, ঐচ্ছিক)', 'Total usage limit (blank = unlimited)': 'মোট ব্যবহারের সীমা (ফাঁকা = অসীম)',
  'Uses per customer (0 = unlimited)': 'প্রতি গ্রাহকের ব্যবহার (০ = অসীম)', 'Starts': 'শুরু', 'Expires': 'শেষ', 'Save coupon': 'কুপন সংরক্ষণ করুন', 'Coupon saved': 'কুপন সংরক্ষিত হয়েছে', 'Discounts given': 'প্রদত্ত ছাড়',

  // --- Inventory
  'Stock levels': 'স্টকের অবস্থা', 'Movement history': 'স্টক পরিবর্তনের ইতিহাস', 'Search name or SKU': 'নাম বা এসকেইউ দিয়ে খুঁজুন', 'Low stock only': 'শুধু কম স্টক', 'In stock': 'স্টকে আছে',
  'Adjust': 'সমন্বয়', 'Change': 'পরিবর্তন', 'After': 'পরে', 'Note': 'নোট', 'By': 'কে', 'When': 'কখন', 'Nothing to show.': 'দেখানোর মতো কিছু নেই।', 'Update stock': 'স্টক হালনাগাদ করুন',
  'Current stock:': 'বর্তমান স্টক:', '. Use a positive number to add, negative to remove.': '। যোগ করতে ধনাত্মক, কমাতে ঋণাত্মক সংখ্যা দিন।', 'Reason': 'কারণ',
  'Restock (new supply)': 'রিস্টক (নতুন সরবরাহ)', 'Correction': 'সংশোধন', 'e.g. supplier delivery, damaged items': 'যেমন: সরবরাহকারীর ডেলিভারি, ক্ষতিগ্রস্ত পণ্য',
  adjustment: 'সমন্বয়', restock: 'রিস্টক', order: 'অর্ডার', return: 'ফেরত', 'Stock updated. New quantity:': 'স্টক হালনাগাদ হয়েছে। নতুন পরিমাণ:',

  // --- Reports
  'From': 'শুরুর তারিখ', 'To': 'শেষ তারিখ', 'Apply': 'প্রয়োগ করুন', 'Export orders (CSV)': 'অর্ডার এক্সপোর্ট (CSV)', 'Revenue': 'আয়', 'Avg order': 'গড় অর্ডার',
  'Cancelled/refunded': 'বাতিল/ফেরত', 'Top products': 'সেরা পণ্য', 'By payment method': 'পেমেন্ট পদ্ধতি অনুযায়ী', 'Top districts': 'সেরা জেলা', 'No data.': 'তথ্য নেই।',

  // --- Reviews
  'No reviews yet. Customers can review products after delivery.': 'এখনো কোনো রিভিউ নেই। ডেলিভারির পর গ্রাহকরা রিভিউ দিতে পারবেন।', 'Hide': 'লুকান', 'Show': 'দেখান',

  // --- Staff
  'Staff accounts': 'স্টাফ অ্যাকাউন্ট', 'Add / update staff': 'স্টাফ যোগ / হালনাগাদ', 'Account email': 'অ্যাকাউন্টের ইমেইল', 'Save staff access': 'স্টাফের অ্যাক্সেস সংরক্ষণ করুন',
  'The person must already have a customer account. Saving replaces their roles.': 'ব্যক্তির আগে থেকেই গ্রাহক অ্যাকাউন্ট থাকতে হবে। সংরক্ষণ করলে তাঁর রোল বদলে যাবে।',
  'Remove staff': 'স্টাফ সরান', 'Staff access saved': 'স্টাফের অ্যাক্সেস সংরক্ষিত হয়েছে', 'Staff access removed': 'স্টাফের অ্যাক্সেস সরানো হয়েছে',
  'all permissions': 'সব অনুমতি', 'no permissions assigned': 'কোনো অনুমতি দেওয়া হয়নি', 'Catalog Manager': 'ক্যাটালগ ম্যানেজার', 'Order Manager': 'অর্ডার ম্যানেজার', 'Customer Support': 'গ্রাহক সহায়তা',
  super_admin: 'সুপার অ্যাডমিন',

  // --- Misc statuses / sources
  'in transit': 'পথে আছে', 'picked up': 'সংগ্রহ করা হয়েছে', returned: 'ফেরত এসেছে', 'courier booked': 'কুরিয়ার বুক হয়েছে', 'payment paid': 'পেমেন্ট সম্পন্ন',
  migration: 'মাইগ্রেশন', 'Order record imported into tracking timeline': 'অর্ডার রেকর্ড ট্র্যাকিং টাইমলাইনে যোগ করা হয়েছে',

  // --- Activity log actions / entities
  'order.status_changed': 'অর্ডারের অবস্থা পরিবর্তন', 'product.created': 'পণ্য তৈরি', 'product.updated': 'পণ্য হালনাগাদ', 'product.archived': 'পণ্য আর্কাইভ',
  'category.created': 'ক্যাটাগরি তৈরি', 'category.updated': 'ক্যাটাগরি হালনাগাদ', 'category.deleted': 'ক্যাটাগরি মুছে ফেলা', 'settings.updated': 'সেটিংস হালনাগাদ',
  'settings.theme_changed': 'থিম পরিবর্তন', 'coupon.created': 'কুপন তৈরি', 'coupon.updated': 'কুপন হালনাগাদ', 'coupon.enabled': 'কুপন চালু', 'coupon.disabled': 'কুপন বন্ধ',
  'inventory.adjusted': 'স্টক সমন্বয়', 'customer.active': 'গ্রাহক সক্রিয়', 'customer.suspended': 'গ্রাহক স্থগিত', 'review.shown': 'রিভিউ দেখানো হয়েছে', 'review.hidden': 'রিভিউ লুকানো হয়েছে',
  'staff.roles_set': 'স্টাফের রোল নির্ধারণ', 'staff.removed': 'স্টাফ সরানো', 'report.orders_exported': 'অর্ডার রিপোর্ট এক্সপোর্ট',
  user: 'ব্যবহারকারী', store: 'স্টোর', category: 'ক্যাটাগরি', product: 'পণ্য', coupon: 'কুপন', review: 'রিভিউ', report: 'রিপোর্ট',

  // --- Common server messages shown in banners
  'Authentication required': 'লগইন প্রয়োজন', 'Invalid or expired token': 'টোকেন সঠিক নয় বা মেয়াদ শেষ', 'Administrator access required': 'অ্যাডমিন অ্যাক্সেস প্রয়োজন',
  'Super administrator access required': 'সুপার অ্যাডমিন অ্যাক্সেস প্রয়োজন', 'Email or password is incorrect': 'ইমেইল বা পাসওয়ার্ড ভুল', 'Product not found': 'পণ্য পাওয়া যায়নি',
  'Order not found': 'অর্ডার পাওয়া যায়নি', 'Invalid order status': 'অর্ডারের অবস্থা সঠিক নয়', 'Invalid product data': 'পণ্যের তথ্য সঠিক নয়', 'Product slug or SKU already exists': 'পণ্যের স্লাগ বা এসকেইউ আগে থেকেই আছে',
  'Coupon code already exists': 'কুপন কোড আগে থেকেই আছে', 'Coupon not found': 'কুপন পাওয়া যায়নি', 'Customer not found': 'গ্রাহক পাওয়া যায়নি', 'Too many attempts. Please try again in a few minutes.': 'অনেকবার চেষ্টা করা হয়েছে। কয়েক মিনিট পরে আবার চেষ্টা করুন।',
  'Set ADMIN_THEME_PASSWORD in server/.env before changing themes': 'থিম বদলানোর আগে server/.env-এ ADMIN_THEME_PASSWORD সেট করুন', 'Separate theme admin password is incorrect': 'থিমের আলাদা অ্যাডমিন পাসওয়ার্ড ভুল',
  'Internal server error': 'সার্ভারে সমস্যা হয়েছে', 'Failed to fetch': 'সার্ভারের সাথে যোগাযোগ করা যায়নি',
};

// Dynamic sentences: [pattern, replacement]. $1.. are captured groups (also translated if they are dictionary words).
export const BN_RULES = [
  [/^Show all (\d+) updates$/, 'সব $1টি আপডেট দেখান'],
  [/^Adjust stock · (.+)$/, 'স্টক সমন্বয় · $1'],
  [/^\(max (.+)\)$/, '(সর্বোচ্চ $1)'],
  [/^(.+%) \(max (.+)\)$/, '$1 (সর্বোচ্চ $2)'],
  [/^(\w+) #(\d+|—)$/, '$1 #$2'],
  [/^Order (SV\w+)$/, 'অর্ডার $1'],
  [/^Missing permission: (.+)$/, 'অনুমতি নেই: $1'],
  [/^Cannot move order from (\w+) to (\w+)$/, 'অর্ডার $1 থেকে $2-এ নেওয়া যাবে না'],
  [/^Request failed \((\d+)\)$/, 'অনুরোধ ব্যর্থ হয়েছে ($1)'],
  [/^Download failed \((\d+)\)$/, 'ডাউনলোড ব্যর্থ হয়েছে ($1)'],
  [/^Courier booked\. Consignment: (.+)$/, 'কুরিয়ার বুক হয়েছে। কনসাইনমেন্ট: $1'],
  [/^Courier status refreshed: (.+)$/, 'কুরিয়ারের অবস্থা হালনাগাদ হয়েছে: $1'],
  [/^Stock updated\. New quantity: (\d+)$/, 'স্টক হালনাগাদ হয়েছে। নতুন পরিমাণ: $1'],
  [/^Stock cannot go below zero \(current: (\d+)\)$/, 'স্টক শূন্যের নিচে যেতে পারবে না (বর্তমান: $1)'],
  [/^Remove admin access for (.+)\?$/, '$1-এর অ্যাডমিন অ্যাক্সেস সরাবেন?'],
  [/^(\d+) left$/, '$1টি বাকি'],
  [/^(\d+) orders?$/, '$1টি অর্ডার'],
  [/^Order status changed from (\w+) to (\w+)$/, 'অর্ডারের অবস্থা $1 থেকে $2-এ বদলানো হয়েছে'],
  [/^Steadfast status: (.+)$/, 'স্টেডফাস্টের অবস্থা: $1'],
  [/^Steadfast parcel booked\. Consignment: (.+)$/, 'স্টেডফাস্টে পার্সেল বুক হয়েছে। কনসাইনমেন্ট: $1'],
  [/^SSLCOMMERZ payment verified$/, 'SSLCOMMERZ পেমেন্ট যাচাই হয়েছে'],
  [/^Customer cancelled (.+)$/, 'গ্রাহক $1 বাতিল করেছেন'],
  [/^Admin cancelled order$/, 'অ্যাডমিন অর্ডার বাতিল করেছেন'],
  [/^in_transit$/, 'পথে আছে'], [/^picked_up$/, 'সংগ্রহ করা হয়েছে'],
];
