USE sagor_ventures_shop;

-- Settings are stored in the existing store_settings key/value table.
INSERT INTO store_settings(setting_key, setting_value)
VALUES ('store_profile', JSON_OBJECT(
  'store_name', 'Sagor Ventures',
  'support_email', '',
  'support_phone', '',
  'address', '',
  'currency', 'BDT',
  'delivery_fee', 0,
  'free_delivery_threshold', 3000,
  'maintenance_mode', false
))
ON DUPLICATE KEY UPDATE setting_key = VALUES(setting_key);
