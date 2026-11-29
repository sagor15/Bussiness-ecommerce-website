USE sagor_ventures_shop;

-- Run once. Back up first. Existing data is not modified except for adding new nullable columns.

-- 1) Coupons applied to orders ------------------------------------------------
ALTER TABLE orders ADD COLUMN coupon_code VARCHAR(50) NULL AFTER discount_amount;
ALTER TABLE coupons ADD COLUMN description VARCHAR(255) NULL;
ALTER TABLE coupons ADD COLUMN max_discount DECIMAL(12,2) NULL;
ALTER TABLE coupons ADD COLUMN per_user_limit INT UNSIGNED NOT NULL DEFAULT 1;
ALTER TABLE coupons ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  coupon_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  order_id BIGINT UNSIGNED NOT NULL,
  discount_amount DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (coupon_id) REFERENCES coupons(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX idx_redemptions_coupon_user (coupon_id, user_id)
) ENGINE=InnoDB;

-- 2) Wishlist (server-side, per customer) --------------------------------------
CREATE TABLE IF NOT EXISTS wishlist_items (
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3) Product reviews (verified purchase only, admin can hide) ------------------
CREATE TABLE IF NOT EXISTS product_reviews (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  title VARCHAR(120) NULL,
  body VARCHAR(2000) NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_user_product (user_id, product_id),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_reviews_product_visible (product_id, is_visible)
) ENGINE=InnoDB;

-- 4) Permissions for the new admin modules --------------------------------------
-- NOTE: products.manage and settings.manage close an authorization gap: before
-- this migration any admin account could edit products and store settings.
INSERT IGNORE INTO permissions(permission_key,description) VALUES
 ('products.manage','Create, edit and archive products'),
 ('settings.manage','Change store settings'),
 ('coupons.view','View coupons'),('coupons.manage','Create and edit coupons'),
 ('inventory.view','View stock and movements'),('inventory.manage','Adjust stock'),
 ('reports.view','View and export sales reports'),
 ('customers.manage','Suspend or reactivate customers'),
 ('reviews.manage','Hide or show product reviews');

INSERT IGNORE INTO role_permissions(role_id,permission_id)
 SELECT r.id,p.id FROM admin_roles r JOIN permissions p ON
 (r.role_key='catalog_manager' AND p.permission_key IN ('products.manage','inventory.view','inventory.manage','coupons.view','coupons.manage','reviews.manage')) OR
 (r.role_key='order_manager'   AND p.permission_key IN ('reports.view','inventory.view','coupons.view')) OR
 (r.role_key='support_agent'   AND p.permission_key IN ('customers.manage','reviews.manage'));
