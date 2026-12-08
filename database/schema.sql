-- BaiParts database schema (MySQL 8 / MariaDB, 3NF, 12 tables)

CREATE DATABASE IF NOT EXISTS baiparts
CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE baiparts;

-- 1. branches
CREATE TABLE branches (
  branch_id   INT AUTO_INCREMENT PRIMARY KEY,
  branch_name VARCHAR(100) NOT NULL,
  address     VARCHAR(255)
);

-- 2. users (branch_id is NULL for the Administrator, who sees both branches)
CREATE TABLE users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  branch_id     INT NULL,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name     VARCHAR(150) NOT NULL,
  role          ENUM('Administrator', 'Sales Staff', 'Mechanic') NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (branch_id) REFERENCES branches(branch_id)
);

-- 3. categories
CREATE TABLE categories (
  category_id   INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(100) NOT NULL UNIQUE
);

-- 4. suppliers
CREATE TABLE suppliers (
  supplier_id    INT AUTO_INCREMENT PRIMARY KEY,
  supplier_name  VARCHAR(150) NOT NULL,
  contact_person VARCHAR(100),
  contact_no     VARCHAR(30)
);

-- 5. parts
CREATE TABLE parts (
  part_id       INT AUTO_INCREMENT PRIMARY KEY,
  category_id   INT NOT NULL,
  supplier_id   INT NOT NULL,
  part_code     VARCHAR(50)  NOT NULL UNIQUE,
  part_name     VARCHAR(150) NOT NULL,
  brand         VARCHAR(100),
  unit_cost     DECIMAL(10,2) NOT NULL,
  selling_price DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(category_id),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id)
);

-- 6. branch_stock (separate quantity and reorder level per part per branch)
CREATE TABLE branch_stock (
  branch_id        INT NOT NULL,
  part_id          INT NOT NULL,
  quantity_on_hand INT NOT NULL DEFAULT 0,
  reorder_level    INT NOT NULL DEFAULT 0,
  PRIMARY KEY (branch_id, part_id),
  FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
  FOREIGN KEY (part_id)   REFERENCES parts(part_id)
);

-- 7. purchase_orders
CREATE TABLE purchase_orders (
  po_id       INT AUTO_INCREMENT PRIMARY KEY,
  supplier_id INT NOT NULL,
  branch_id   INT NOT NULL,
  created_by  INT NOT NULL,
  order_date  DATE NOT NULL,
  status      ENUM('Pending', 'Approved', 'Ordered', 'Received', 'Cancelled')
              NOT NULL DEFAULT 'Pending',
  FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
  FOREIGN KEY (branch_id)   REFERENCES branches(branch_id),
  FOREIGN KEY (created_by)  REFERENCES users(user_id)
);

-- 8. purchase_items
CREATE TABLE purchase_items (
  po_item_id INT AUTO_INCREMENT PRIMARY KEY,
  po_id      INT NOT NULL,
  part_id    INT NOT NULL,
  quantity   INT NOT NULL,
  unit_cost  DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (po_id)   REFERENCES purchase_orders(po_id) ON DELETE CASCADE,
  FOREIGN KEY (part_id) REFERENCES parts(part_id)
);

-- 9. sales
CREATE TABLE sales (
  sale_id      INT AUTO_INCREMENT PRIMARY KEY,
  cashier_id   INT NOT NULL,
  branch_id    INT NOT NULL,
  receipt_no   VARCHAR(30) NOT NULL UNIQUE,
  sale_date    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total_amount DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (cashier_id) REFERENCES users(user_id),
  FOREIGN KEY (branch_id)  REFERENCES branches(branch_id)
);

-- 10. sale_items
CREATE TABLE sale_items (
  sale_item_id INT AUTO_INCREMENT PRIMARY KEY,
  sale_id      INT NOT NULL,
  part_id      INT NOT NULL,
  quantity     INT NOT NULL,
  unit_price   DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (sale_id) REFERENCES sales(sale_id) ON DELETE CASCADE,
  FOREIGN KEY (part_id) REFERENCES parts(part_id)
);

-- 11. stock_movements (basis of F3 and F4; sale_id / po_id trace the source)
CREATE TABLE stock_movements (
  movement_id   INT AUTO_INCREMENT PRIMARY KEY,
  part_id       INT NOT NULL,
  branch_id     INT NOT NULL,
  moved_by      INT NOT NULL,
  movement_type ENUM('IN', 'OUT', 'ADJUST') NOT NULL,
  quantity      INT NOT NULL,
  sale_id       INT NULL,
  po_id         INT NULL,
  moved_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (part_id)   REFERENCES parts(part_id),
  FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
  FOREIGN KEY (moved_by)  REFERENCES users(user_id),
  FOREIGN KEY (sale_id)   REFERENCES sales(sale_id),
  FOREIGN KEY (po_id)     REFERENCES purchase_orders(po_id),
  INDEX idx_movements_part_branch (part_id, branch_id),
  INDEX idx_movements_date (moved_at)
);

-- 12. activity_logs (basis of F10; written by the system, never deleted)
CREATE TABLE activity_logs (
  log_id     INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  action     VARCHAR(100) NOT NULL,
  table_name VARCHAR(100) NOT NULL,
  record_id  INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id),
  INDEX idx_logs_date (created_at)
);

INSERT INTO categories (category_name) VALUES
('Engine Parts'),
('Brake System'),
('Tires and Wheels'),
('Electrical Parts'),
('Body Parts'),
('Transmission and Drive'),
('Oils and Lubricants'),
('Filters and Maintenance'),
('Motorcycle Accessories'),
('Suspension and Steering');