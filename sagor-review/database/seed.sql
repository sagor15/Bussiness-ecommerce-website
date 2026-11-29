USE sagor_ventures_shop;

INSERT INTO categories (name, slug, description, sort_order)
VALUES
 ('Food & Grocery', 'food-grocery', 'Food products and everyday essentials', 1),
 ('Traditional Crafts', 'traditional-crafts', 'Handmade and heritage-inspired crafts', 2),
 ('Home & Living', 'home-living', 'Useful products for the home', 3),
 ('Fashion & Accessories', 'fashion-accessories', 'Clothing and accessories', 4)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO store_settings (setting_key, setting_value)
VALUES
 ('store_profile', JSON_OBJECT('name','Sagor Ventures','currency','BDT','country','Bangladesh')),
 ('store_mode', JSON_OBJECT('single_vendor_enabled', true, 'marketplace_enabled', true))
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
