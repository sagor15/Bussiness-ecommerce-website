USE sagor_ventures_shop;

-- Extend existing shipment records for courier references.
ALTER TABLE shipments ADD COLUMN consignment_id VARCHAR(120) NULL;
ALTER TABLE shipments ADD COLUMN tracking_url VARCHAR(500) NULL;

-- Auditable customer/admin order timeline.
CREATE TABLE IF NOT EXISTS order_tracking_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(60) NOT NULL,
  note VARCHAR(500) NULL,
  source VARCHAR(40) NOT NULL DEFAULT 'system',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tracking_events_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX idx_tracking_events_order_created (order_id, created_at)
) ENGINE=InnoDB;

-- Add initial timeline entries for existing orders only once.
INSERT INTO order_tracking_events(order_id,status,note,source)
SELECT o.id,o.order_status,'Order record imported into tracking timeline','migration'
FROM orders o
WHERE NOT EXISTS (SELECT 1 FROM order_tracking_events e WHERE e.order_id=o.id);
