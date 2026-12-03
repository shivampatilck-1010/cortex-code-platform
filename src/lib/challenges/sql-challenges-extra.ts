import type { Challenge } from './challenges-data';

export const SQL_CHALLENGES_EXTRA: Challenge[] = [
  // =========================================================================
  // Group A: Filtering, Sorting & Pattern Matching (11: 6 Easy, 4 Medium, 1 Hard)
  // =========================================================================
  {
    id: 'sql-low-stock-warehouses',
    title: 'Low-Stock Warehouse Items',
    slug: 'sql-low-stock-warehouses',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'SQL Basics & Filtering',
    tags: ['SQL Basics', 'Filtering', 'Sorting'],
    companyTags: ['DataGrid', 'CloudCore'],
    description:
      'Given the `warehouse_inventory` table below, write a SQL query to find all active (`discontinued = 0`) items whose `stock_qty` is strictly less than `reorder_level`. Return `sku`, `item_name`, `stock_qty`, and `reorder_level`, ordered by `stock_qty` ascending, then `sku` ascending.',
    constraints: [
      'Return columns in exact order: sku, item_name, stock_qty, reorder_level.',
      'Include only rows where discontinued = 0 AND stock_qty < reorder_level.',
      'Order by stock_qty ASC, sku ASC.',
    ],
    examples: [
      {
        input: 'warehouse_inventory(sku, item_name, stock_qty, reorder_level, discontinued)',
        output: 'SKU-204 | Thermal Label Roll | 8 | 25\nSKU-101 | Barcode Scanner | 12 | 20\nSKU-309 | Packing Tape | 18 | 30',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS warehouse_inventory;
CREATE TABLE warehouse_inventory (
  sku TEXT PRIMARY KEY,
  item_name TEXT NOT NULL,
  stock_qty INTEGER NOT NULL,
  reorder_level INTEGER NOT NULL,
  discontinued INTEGER NOT NULL
);

INSERT INTO warehouse_inventory (sku, item_name, stock_qty, reorder_level, discontinued) VALUES
  ('SKU-101', 'Barcode Scanner', 12, 20, 0),
  ('SKU-204', 'Thermal Label Roll', 8, 25, 0),
  ('SKU-309', 'Packing Tape', 18, 30, 0),
  ('SKU-412', 'Pallet Wrap', 45, 30, 0),
  ('SKU-518', 'Legacy Cable', 4, 15, 1);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: sku, item_name, stock_qty, reorder_level for active low-stock items ordered by stock_qty ASC, sku ASC

`,
    },
    testCases: [
      {
        id: 'tc-sql-low-stock-warehouses-1',
        name: 'Active Low-Stock Items',
        stdin: '',
        expectedStdout: 'SKU-204|Thermal Label Roll|8|25\nSKU-101|Barcode Scanner|12|20\nSKU-309|Packing Tape|18|30',
        isHidden: false,
      },
    ],
    hints: ['Filter with `WHERE discontinued = 0 AND stock_qty < reorder_level` and apply `ORDER BY stock_qty ASC, sku ASC`.'],
    acceptanceRate: '82.4%',
  },
  {
    id: 'sql-vip-customer-emails',
    title: 'Corporate Domain VIP Customers',
    slug: 'sql-vip-customer-emails',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Pattern Matching & Filtering',
    tags: ['Filtering', 'Pattern Matching', 'Sorting'],
    companyTags: ['ApexSystems', 'NexaTech'],
    description:
      'From the `crm_accounts` table, retrieve `account_name`, `email`, and `annual_spend` for all `Enterprise` tier accounts whose `email` ends with `.io`. Order the results by `annual_spend` descending, then `account_name` ascending.',
    constraints: [
      'Return columns: account_name, email, annual_spend.',
      'Filter tier = \'Enterprise\' and email ending with \'.io\'.',
      'Order by annual_spend DESC, account_name ASC.',
    ],
    examples: [
      {
        input: 'crm_accounts(id, account_name, email, tier, annual_spend)',
        output: 'Vanguard Ops | ops@vanguard.io | 96000\nHelios Cloud | billing@helios.io | 72000',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS crm_accounts;
CREATE TABLE crm_accounts (
  id INTEGER PRIMARY KEY,
  account_name TEXT NOT NULL,
  email TEXT NOT NULL,
  tier TEXT NOT NULL,
  annual_spend INTEGER NOT NULL
);

INSERT INTO crm_accounts (id, account_name, email, tier, annual_spend) VALUES
  (1, 'Helios Cloud', 'billing@helios.io', 'Enterprise', 72000),
  (2, 'Northstar Retail', 'team@northstar.com', 'Enterprise', 85000),
  (3, 'Vanguard Ops', 'ops@vanguard.io', 'Enterprise', 96000),
  (4, 'Indie Metrics', 'hello@indie.io', 'Starter', 12000),
  (5, 'Delta Freight', 'it@deltafreight.org', 'Enterprise', 64000);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: account_name, email, annual_spend for Enterprise .io accounts

`,
    },
    testCases: [
      {
        id: 'tc-sql-vip-customer-emails-1',
        name: 'Enterprise .io Accounts',
        stdin: '',
        expectedStdout: 'Vanguard Ops|ops@vanguard.io|96000\nHelios Cloud|billing@helios.io|72000',
        isHidden: false,
      },
    ],
    hints: ['Use `LIKE \'%.io\'` in combination with `tier = \'Enterprise\'`.'],
    acceptanceRate: '84.1%',
  },
  {
    id: 'sql-overdue-library-loans',
    title: 'Unreturned Overdue Book Loans',
    slug: 'sql-overdue-library-loans',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'SQL Basics & Filtering',
    tags: ['Filtering', 'NULL Handling', 'Sorting'],
    companyTags: ['ByteWorks', 'DataGrid'],
    description:
      'In the `book_checkouts` table, a `NULL` `returned_date` indicates the book is still checked out. Write a SQL query returning `loan_id`, `member_name`, `book_title`, and `due_date` for unreturned books with `due_date < \'2025-03-01\'`, ordered by `due_date` ascending, then `loan_id` ascending.',
    constraints: [
      'Return columns: loan_id, member_name, book_title, due_date.',
      'Check returned_date IS NULL and due_date < \'2025-03-01\'.',
      'Order by due_date ASC, loan_id ASC.',
    ],
    examples: [
      {
        input: 'book_checkouts(loan_id, member_name, book_title, due_date, returned_date)',
        output: '102 | Maya Lin | Designing Data Systems | 2025-02-10\n105 | Sam Rivera | Compilers Guide | 2025-02-22',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS book_checkouts;
CREATE TABLE book_checkouts (
  loan_id INTEGER PRIMARY KEY,
  member_name TEXT NOT NULL,
  book_title TEXT NOT NULL,
  due_date TEXT NOT NULL,
  returned_date TEXT
);

INSERT INTO book_checkouts (loan_id, member_name, book_title, due_date, returned_date) VALUES
  (101, 'Liam OConnor', 'Clean Architecture', '2025-02-05', '2025-02-04'),
  (102, 'Maya Lin', 'Designing Data Systems', '2025-02-10', NULL),
  (103, 'Noah Kim', 'Database Internals', '2025-03-05', NULL),
  (104, 'Chloe Park', 'Operating Systems', '2025-02-18', '2025-02-20'),
  (105, 'Sam Rivera', 'Compilers Guide', '2025-02-22', NULL);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: loan_id, member_name, book_title, due_date for overdue unreturned loans

`,
    },
    testCases: [
      {
        id: 'tc-sql-overdue-library-loans-1',
        name: 'Unreturned Overdue Loans',
        stdin: '',
        expectedStdout: '102|Maya Lin|Designing Data Systems|2025-02-10\n105|Sam Rivera|Compilers Guide|2025-02-22',
        isHidden: false,
      },
    ],
    hints: ['In SQL, always test missing values with `IS NULL` rather than `= NULL`.'],
    acceptanceRate: '80.5%',
  },
  {
    id: 'sql-top-rated-podcasts',
    title: 'Top Rated Tech Podcasts',
    slug: 'sql-top-rated-podcasts',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Sorting & Pagination',
    tags: ['Filtering', 'Sorting', 'Limit'],
    companyTags: ['NexaTech', 'CloudCore'],
    description:
      'Query the `podcast_episodes` table to return the top 3 `Technology` episodes whose `duration_min` is between 25 and 60 minutes (inclusive). Return `episode_id`, `title`, `rating`, and `plays`, ordered by `rating` descending, `plays` descending, and `episode_id` ascending.',
    constraints: [
      'Return columns: episode_id, title, rating, plays.',
      'Limit output to 3 rows.',
      'Order by rating DESC, plays DESC, episode_id ASC.',
    ],
    examples: [
      {
        input: 'podcast_episodes(episode_id, title, category, duration_min, rating, plays)',
        output: '4 | Zero Trust Mesh | 4.9 | 14200\n1 | Edge Compute Deep Dive | 4.9 | 11500\n5 | Query Planner Secrets | 4.7 | 9800',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS podcast_episodes;
CREATE TABLE podcast_episodes (
  episode_id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  rating REAL NOT NULL,
  plays INTEGER NOT NULL
);

INSERT INTO podcast_episodes (episode_id, title, category, duration_min, rating, plays) VALUES
  (1, 'Edge Compute Deep Dive', 'Technology', 42, 4.9, 11500),
  (2, 'Macro Markets Weekly', 'Finance', 38, 4.9, 21000),
  (3, 'Microservice Pitfalls', 'Technology', 18, 4.8, 16000),
  (4, 'Zero Trust Mesh', 'Technology', 55, 4.9, 14200),
  (5, 'Query Planner Secrets', 'Technology', 35, 4.7, 9800),
  (6, 'AI Compiler Design', 'Technology', 60, 4.6, 8700);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return top 3 matching Technology episodes ordered by rating DESC, plays DESC, episode_id ASC

`,
    },
    testCases: [
      {
        id: 'tc-sql-top-rated-podcasts-1',
        name: 'Top 3 Tech Episodes',
        stdin: '',
        expectedStdout: '4|Zero Trust Mesh|4.9|14200\n1|Edge Compute Deep Dive|4.9|11500\n5|Query Planner Secrets|4.7|9800',
        isHidden: false,
      },
    ],
    hints: ['Combine `BETWEEN 25 AND 60` with `ORDER BY rating DESC, plays DESC, episode_id ASC LIMIT 3`.'],
    acceptanceRate: '79.2%',
  },
  {
    id: 'sql-unique-shipping-cities',
    title: 'Distinct Priority Shipping Cities',
    slug: 'sql-unique-shipping-cities',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'SQL Basics & Filtering',
    tags: ['Distinct', 'Filtering', 'Sorting'],
    companyTags: ['ApexSystems', 'DataGrid'],
    description:
      'From the `parcel_shipments` table, list each unique `(city, state_code)` destination that has at least one priority shipment (`priority_flag = 1`) weighing at most `10.0` kg. Order results by `state_code` ascending, then `city` ascending.',
    constraints: [
      'Return distinct pairs: city, state_code.',
      'Filter priority_flag = 1 AND weight_kg <= 10.0.',
      'Order by state_code ASC, city ASC.',
    ],
    examples: [
      {
        input: 'parcel_shipments(shipment_id, city, state_code, priority_flag, weight_kg)',
        output: 'Austin | TX\nDallas | TX\nSeattle | WA',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS parcel_shipments;
CREATE TABLE parcel_shipments (
  shipment_id INTEGER PRIMARY KEY,
  city TEXT NOT NULL,
  state_code TEXT NOT NULL,
  priority_flag INTEGER NOT NULL,
  weight_kg REAL NOT NULL
);

INSERT INTO parcel_shipments (shipment_id, city, state_code, priority_flag, weight_kg) VALUES
  (1, 'Seattle', 'WA', 1, 4.5),
  (2, 'Seattle', 'WA', 1, 7.2),
  (3, 'Austin', 'TX', 1, 9.8),
  (4, 'Houston', 'TX', 1, 14.0),
  (5, 'Portland', 'OR', 0, 3.1),
  (6, 'Dallas', 'TX', 1, 10.0);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return distinct city, state_code for lightweight priority shipments ordered by state_code ASC, city ASC

`,
    },
    testCases: [
      {
        id: 'tc-sql-unique-shipping-cities-1',
        name: 'Distinct Priority Cities',
        stdin: '',
        expectedStdout: 'Austin|TX\nDallas|TX\nSeattle|WA',
        isHidden: false,
      },
    ],
    hints: ['Use `SELECT DISTINCT city, state_code` with `WHERE priority_flag = 1 AND weight_kg <= 10.0`.'],
    acceptanceRate: '83.0%',
  },
  {
    id: 'sql-flight-route-codes',
    title: 'Domestic Nonstop Flight Routes',
    slug: 'sql-flight-route-codes',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Pattern Matching & Filtering',
    tags: ['Pattern Matching', 'Filtering', 'Sorting'],
    companyTags: ['CloudCore', 'ByteWorks'],
    description:
      'Given `flight_schedules`, find all nonstop (`stops = 0`) flights that are not `' + 'Cancelled' + '` and whose `flight_code` starts with `CX-` followed by exactly 3 characters (e.g., `CX-410`). Return `flight_code`, `origin`, `destination`, and `departure_hour`, ordered by `departure_hour` ascending, then `flight_code` ascending.',
    constraints: [
      'Return columns: flight_code, origin, destination, departure_hour.',
      'Match flight_code with exactly 3 characters after CX- using LIKE.',
      'Order by departure_hour ASC, flight_code ASC.',
    ],
    examples: [
      {
        input: 'flight_schedules(flight_code, origin, destination, stops, status, departure_hour)',
        output: 'CX-104 | SFO | DEN | 7\nCX-218 | ORD | BOS | 11',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS flight_schedules;
CREATE TABLE flight_schedules (
  flight_code TEXT PRIMARY KEY,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  stops INTEGER NOT NULL,
  status TEXT NOT NULL,
  departure_hour INTEGER NOT NULL
);

INSERT INTO flight_schedules (flight_code, origin, destination, stops, status, departure_hour) VALUES
  ('CX-104', 'SFO', 'DEN', 0, 'On Time', 7),
  ('CX-218', 'ORD', 'BOS', 0, 'Delayed', 11),
  ('CX-99', 'LAX', 'SEA', 0, 'On Time', 9),
  ('CX-305', 'JFK', 'MIA', 1, 'On Time', 8),
  ('CX-412', 'ATL', 'DFW', 0, 'Cancelled', 10),
  ('DX-110', 'SFO', 'LAX', 0, 'On Time', 6);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: flight_code, origin, destination, departure_hour

`,
    },
    testCases: [
      {
        id: 'tc-sql-flight-route-codes-1',
        name: 'Nonstop CX-___ Flights',
        stdin: '',
        expectedStdout: 'CX-104|SFO|DEN|7\nCX-218|ORD|BOS|11',
        isHidden: false,
      },
    ],
    hints: ['In SQL `LIKE`, the underscore `_` wildcard matches exactly one character: `flight_code LIKE \'CX-___\'`.'],
    acceptanceRate: '77.6%',
  },
  {
    id: 'sql-bug-triage-priority',
    title: 'Critical Production Bug Triage',
    slug: 'sql-bug-triage-priority',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Filtering & Conditional Sorting',
    tags: ['Filtering', 'Sorting', 'CASE Expressions'],
    companyTags: ['QuantLabs', 'CloudCore'],
    description:
      'From `issue_tracker`, select unresolved bugs (`status` is `' + 'Open' + '` or `' + 'In Progress' + '`) that are either `P0` severity, or `P1` severity affecting at least `500` users. Return `ticket_id`, `severity`, `affected_users`, and `title`, sorted with `P0` bugs first, then by `affected_users` descending, then `ticket_id` ascending.',
    constraints: [
      'Return columns: ticket_id, severity, affected_users, title.',
      'Filter status IN (\'Open\', \'In Progress\') and (severity = \'P0\' OR (severity = \'P1\' AND affected_users >= 500)).',
      'Order by P0 before P1, then affected_users DESC, then ticket_id ASC.',
    ],
    examples: [
      {
        input: 'issue_tracker(ticket_id, title, severity, status, affected_users)',
        output: '502 | P0 | 120 | Auth Token Panic\n504 | P1 | 950 | Export Timeout\n501 | P1 | 500 | Cache Stale Read',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS issue_tracker;
CREATE TABLE issue_tracker (
  ticket_id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  severity TEXT NOT NULL,
  status TEXT NOT NULL,
  affected_users INTEGER NOT NULL
);

INSERT INTO issue_tracker (ticket_id, title, severity, status, affected_users) VALUES
  (501, 'Cache Stale Read', 'P1', 'Open', 500),
  (502, 'Auth Token Panic', 'P0', 'In Progress', 120),
  (503, 'Billing Webhook Drop', 'P0', 'Resolved', 300),
  (504, 'Export Timeout', 'P1', 'Open', 950),
  (505, 'Tooltip Misaligned', 'P2', 'Open', 1200),
  (506, 'Minor CSV Quirk', 'P1', 'Open', 240);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: ticket_id, severity, affected_users, title

`,
    },
    testCases: [
      {
        id: 'tc-sql-bug-triage-priority-1',
        name: 'Triage Priority Ordering',
        stdin: '',
        expectedStdout: '502|P0|120|Auth Token Panic\n504|P1|950|Export Timeout\n501|P1|500|Cache Stale Read',
        isHidden: false,
      },
    ],
    hints: ['Parenthesize the `OR` condition carefully and use `CASE severity WHEN \'P0\' THEN 1 ELSE 2 END` in `ORDER BY`.'],
    acceptanceRate: '69.4%',
  },
  {
    id: 'sql-promo-code-validation',
    title: 'Active Seasonal Promo Codes',
    slug: 'sql-promo-code-validation',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Pattern Matching & Filtering',
    tags: ['Pattern Matching', 'Filtering', 'Sorting'],
    companyTags: ['FinScale', 'ByteWorks'],
    description:
      'Query `discount_vouchers` to find all usable promo codes starting with `SAVE` that have `uses_remaining > 0`, `min_order <= 100`, and `expires_on >= \'2025-06-01\'`. Return `code`, `discount_pct`, and `expires_on`, ordered by `discount_pct` descending, then `code` ascending.',
    constraints: [
      'Return columns: code, discount_pct, expires_on.',
      'Code must start with SAVE.',
      'Order by discount_pct DESC, code ASC.',
    ],
    examples: [
      {
        input: 'discount_vouchers(code, discount_pct, min_order, uses_remaining, expires_on)',
        output: 'SAVE25 | 25 | 2025-07-01\nSAVE15 | 15 | 2025-06-15',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS discount_vouchers;
CREATE TABLE discount_vouchers (
  code TEXT PRIMARY KEY,
  discount_pct INTEGER NOT NULL,
  min_order INTEGER NOT NULL,
  uses_remaining INTEGER NOT NULL,
  expires_on TEXT NOT NULL
);

INSERT INTO discount_vouchers (code, discount_pct, min_order, uses_remaining, expires_on) VALUES
  ('SAVE25', 25, 80, 12, '2025-07-01'),
  ('SAVE15', 15, 50, 40, '2025-06-15'),
  ('SAVE30', 30, 150, 5, '2025-08-01'),
  ('SAVE10', 10, 20, 0, '2025-09-01'),
  ('SPRING20', 20, 60, 10, '2025-07-15'),
  ('SAVE20', 20, 40, 8, '2025-05-20');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: code, discount_pct, expires_on

`,
    },
    testCases: [
      {
        id: 'tc-sql-promo-code-validation-1',
        name: 'Valid SAVE Promo Codes',
        stdin: '',
        expectedStdout: 'SAVE25|25|2025-07-01\nSAVE15|15|2025-06-15',
        isHidden: false,
      },
    ],
    hints: ['Check all four predicates with `AND`: prefix `LIKE \'SAVE%\'`, `uses_remaining > 0`, `min_order <= 100`, and `expires_on >= \'2025-06-01\'`.'],
    acceptanceRate: '71.8%',
  },
  {
    id: 'sql-sensor-anomaly-window',
    title: 'Out-of-Range IoT Sensor Readings',
    slug: 'sql-sensor-anomaly-window',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Filtering & NULL Handling',
    tags: ['Filtering', 'NULL Handling', 'Sorting'],
    companyTags: ['CloudCore', 'ApexSystems'],
    description:
      'From `iot_telemetry`, flag anomalous readings from `ACTIVE` sensors where `temp_c < -10.0`, `temp_c > 45.0`, or `humidity_pct IS NULL`. Return `sensor_id`, `recorded_at`, `temp_c`, and `humidity_pct`, ordered by `recorded_at` descending, then `sensor_id` ascending.',
    constraints: [
      'Return columns: sensor_id, recorded_at, temp_c, humidity_pct.',
      'Only include rows where device_status = \'ACTIVE\'.',
      'Order by recorded_at DESC, sensor_id ASC.',
    ],
    examples: [
      {
        input: 'iot_telemetry(sensor_id, device_status, recorded_at, temp_c, humidity_pct)',
        output: 'S-12 | 2025-04-02T11:00 | 48.2 | 31\nS-07 | 2025-04-02T10:30 | 22.4 | \nS-03 | 2025-04-02T09:00 | -12.5 | 55',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS iot_telemetry;
CREATE TABLE iot_telemetry (
  sensor_id TEXT NOT NULL,
  device_status TEXT NOT NULL,
  recorded_at TEXT NOT NULL,
  temp_c REAL NOT NULL,
  humidity_pct INTEGER,
  PRIMARY KEY (sensor_id, recorded_at)
);

INSERT INTO iot_telemetry (sensor_id, device_status, recorded_at, temp_c, humidity_pct) VALUES
  ('S-03', 'ACTIVE', '2025-04-02T09:00', -12.5, 55),
  ('S-05', 'ACTIVE', '2025-04-02T10:00', 21.0, 48),
  ('S-07', 'ACTIVE', '2025-04-02T10:30', 22.4, NULL),
  ('S-09', 'MAINTENANCE', '2025-04-02T10:45', 52.0, 20),
  ('S-12', 'ACTIVE', '2025-04-02T11:00', 48.2, 31);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: sensor_id, recorded_at, temp_c, humidity_pct

`,
    },
    testCases: [
      {
        id: 'tc-sql-sensor-anomaly-window-1',
        name: 'Active Sensor Anomalies',
        stdin: '',
        expectedStdout: 'S-12|2025-04-02T11:00|48.2|31\nS-07|2025-04-02T10:30|22.4|\nS-03|2025-04-02T09:00|-12.5|55',
        isHidden: false,
      },
    ],
    hints: ['Group the anomaly conditions in parentheses: `device_status = \'ACTIVE\' AND (temp_c < -10.0 OR temp_c > 45.0 OR humidity_pct IS NULL)`.'],
    acceptanceRate: '67.3%',
  },
  {
    id: 'sql-catalog-keyword-search',
    title: 'Multi-Keyword Product Catalog Search',
    slug: 'sql-catalog-keyword-search',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Pattern Matching & Filtering',
    tags: ['Pattern Matching', 'String Functions', 'Filtering'],
    companyTags: ['DataGrid', 'ByteWorks'],
    description:
      'Search `retail_products` for items whose `product_name` contains `' + 'pro' + '` (case-insensitive), whose `description` does NOT contain `' + 'refurbished' + '` (case-insensitive), and whose `price` is between `100` and `800` inclusive. Return `product_id`, `product_name`, and `price`, ordered by `price` ascending, then `product_id` ascending.',
    constraints: [
      'Return columns: product_id, product_name, price.',
      'Perform case-insensitive matching using LOWER(...).',
      'Order by price ASC, product_id ASC.',
    ],
    examples: [
      {
        input: 'retail_products(product_id, product_name, description, price)',
        output: '12 | StudioMic Pro | 179\n10 | UltraDisplay Pro | 499',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS retail_products;
CREATE TABLE retail_products (
  product_id INTEGER PRIMARY KEY,
  product_name TEXT NOT NULL,
  description TEXT NOT NULL,
  price INTEGER NOT NULL
);

INSERT INTO retail_products (product_id, product_name, description, price) VALUES
  (10, 'UltraDisplay Pro', '27-inch IPS monitor', 499),
  (11, 'Laptop Pro 16', 'Factory Refurbished workstation', 750),
  (12, 'StudioMic Pro', 'Cardioid USB condenser', 179),
  (13, 'Pro Mouse Mini', 'Wireless travel mouse', 65),
  (14, 'Workstation Pro Max', 'Dual CPU tower', 1299);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: product_id, product_name, price

`,
    },
    testCases: [
      {
        id: 'tc-sql-catalog-keyword-search-1',
        name: 'Case-Insensitive Catalog Search',
        stdin: '',
        expectedStdout: '12|StudioMic Pro|179\n10|UltraDisplay Pro|499',
        isHidden: false,
      },
    ],
    hints: ['Use `LOWER(product_name) LIKE \'%pro%\'` and `LOWER(description) NOT LIKE \'%refurbished%\'`.'],
    acceptanceRate: '66.1%',
  },
  {
    id: 'sql-audit-log-exclusions',
    title: 'Suspicious External Admin Audit Events',
    slug: 'sql-audit-log-exclusions',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'Pattern Matching & Filtering',
    tags: ['Pattern Matching', 'Filtering', 'Security Audit'],
    companyTags: ['QuantLabs', 'CloudCore', 'FinScale'],
    description:
      'Investigate `security_audit_logs` to surface sensitive actions (`ROLE_GRANT`, `KEY_EXPORT`, or `POLICY_EDIT`) performed by actors whose `actor_email` does NOT end with `@internal.corp` AND originating from external IP addresses (not starting with `10.` or `192.168.`). Return `log_id`, `actor_email`, `action`, `ip_address`, and `event_ts`, ordered by `event_ts` descending, then `log_id` ascending.',
    constraints: [
      'Return columns: log_id, actor_email, action, ip_address, event_ts.',
      'Exclude @internal.corp emails and 10.* or 192.168.* IPs.',
      'Order by event_ts DESC, log_id ASC.',
    ],
    examples: [
      {
        input: 'security_audit_logs(log_id, actor_email, action, ip_address, event_ts)',
        output: '904 | contractor@vendor.net | KEY_EXPORT | 203.0.113.44 | 2025-04-01 18:15:00\n901 | partner@ext.io | ROLE_GRANT | 198.51.100.9 | 2025-04-01 14:05:00',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS security_audit_logs;
CREATE TABLE security_audit_logs (
  log_id INTEGER PRIMARY KEY,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  event_ts TEXT NOT NULL
);

INSERT INTO security_audit_logs (log_id, actor_email, action, ip_address, event_ts) VALUES
  (901, 'partner@ext.io', 'ROLE_GRANT', '198.51.100.9', '2025-04-01 14:05:00'),
  (902, 'admin@internal.corp', 'KEY_EXPORT', '203.0.113.10', '2025-04-01 15:20:00'),
  (903, 'contractor@vendor.net', 'POLICY_EDIT', '10.24.1.8', '2025-04-01 16:00:00'),
  (904, 'contractor@vendor.net', 'KEY_EXPORT', '203.0.113.44', '2025-04-01 18:15:00'),
  (905, 'partner@ext.io', 'LOGIN_OK', '203.0.113.77', '2025-04-01 18:30:00'),
  (906, 'guest@agency.co', 'ROLE_GRANT', '192.168.1.50', '2025-04-01 19:00:00');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: log_id, actor_email, action, ip_address, event_ts

`,
    },
    testCases: [
      {
        id: 'tc-sql-audit-log-exclusions-1',
        name: 'External Privileged Audit Events',
        stdin: '',
        expectedStdout: '904|contractor@vendor.net|KEY_EXPORT|203.0.113.44|2025-04-01 18:15:00\n901|partner@ext.io|ROLE_GRANT|198.51.100.9|2025-04-01 14:05:00',
        isHidden: false,
      },
    ],
    hints: ['Filter `action IN (...)`, `LOWER(actor_email) NOT LIKE \'%@internal.corp\'`, and exclude both private IP prefixes with `NOT LIKE`.'],
    acceptanceRate: '53.6%',
  },

  // =========================================================================
  // Group B: Multi-table JOINs, LEFT JOIN, Self-Joins (12: 4 Easy, 5 Medium, 3 Hard)
  // =========================================================================
  {
    id: 'sql-order-customer-summary',
    title: 'Shipped Orders With Customer Names',
    slug: 'sql-order-customer-summary',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Relational Joins',
    tags: ['Joins', 'Filtering', 'Sorting'],
    companyTags: ['ApexSystems', 'DataGrid'],
    description:
      'Join `shop_orders` with `shop_customers` on `customer_id = shop_customers.id` to return `order_id`, `customer_name`, and `order_total` for all orders with `status = \'Shipped\'`. Order by `order_total` descending, then `order_id` ascending.',
    constraints: [
      'Return columns: order_id, customer_name, order_total.',
      'Include only orders with status = \'Shipped\'.',
      'Order by order_total DESC, order_id ASC.',
    ],
    examples: [
      {
        input: 'shop_customers + shop_orders',
        output: '1003 | Clara Chen | 420\n1001 | David Park | 250',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS shop_orders;
DROP TABLE IF EXISTS shop_customers;

CREATE TABLE shop_customers (
  id INTEGER PRIMARY KEY,
  customer_name TEXT NOT NULL
);

CREATE TABLE shop_orders (
  order_id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  order_total INTEGER NOT NULL,
  status TEXT NOT NULL
);

INSERT INTO shop_customers (id, customer_name) VALUES
  (1, 'David Park'),
  (2, 'Clara Chen'),
  (3, 'Eva Diaz');

INSERT INTO shop_orders (order_id, customer_id, order_total, status) VALUES
  (1001, 1, 250, 'Shipped'),
  (1002, 3, 600, 'Pending'),
  (1003, 2, 420, 'Shipped'),
  (1004, 1, 180, 'Cancelled');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: order_id, customer_name, order_total

`,
    },
    testCases: [
      {
        id: 'tc-sql-order-customer-summary-1',
        name: 'Shipped Orders Join',
        stdin: '',
        expectedStdout: '1003|Clara Chen|420\n1001|David Park|250',
        isHidden: false,
      },
    ],
    hints: ['Use `INNER JOIN shop_customers c ON o.customer_id = c.id` and filter `WHERE o.status = \'Shipped\'`.'],
    acceptanceRate: '81.0%',
  },
  {
    id: 'sql-products-without-orders',
    title: 'Unsold Catalog Products',
    slug: 'sql-products-without-orders',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Relational Joins',
    tags: ['Left Join', 'NULL Handling', 'Filtering'],
    companyTags: ['ByteWorks', 'FinScale'],
    description:
      'Using a `LEFT JOIN` between `catalog_items` and `order_line_items`, identify all catalog products that have never appeared in any order line item. Return `sku`, `item_name`, and `unit_price`, ordered by `unit_price` descending, then `sku` ascending.',
    constraints: [
      'Return columns: sku, item_name, unit_price.',
      'Order by unit_price DESC, sku ASC.',
    ],
    examples: [
      {
        input: 'catalog_items + order_line_items',
        output: 'IT-03 | Ergonomic Desk | 540\nIT-02 | Dock Station | 190',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS order_line_items;
DROP TABLE IF EXISTS catalog_items;

CREATE TABLE catalog_items (
  sku TEXT PRIMARY KEY,
  item_name TEXT NOT NULL,
  unit_price INTEGER NOT NULL
);

CREATE TABLE order_line_items (
  line_id INTEGER PRIMARY KEY,
  sku TEXT NOT NULL,
  qty INTEGER NOT NULL
);

INSERT INTO catalog_items (sku, item_name, unit_price) VALUES
  ('IT-01', 'Mechanical Keyboard', 140),
  ('IT-02', 'Dock Station', 190),
  ('IT-03', 'Ergonomic Desk', 540),
  ('IT-04', 'Webcam HD', 85);

INSERT INTO order_line_items (line_id, sku, qty) VALUES
  (1, 'IT-01', 2),
  (2, 'IT-04', 1),
  (3, 'IT-01', 1);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: sku, item_name, unit_price for unsold products

`,
    },
    testCases: [
      {
        id: 'tc-sql-products-without-orders-1',
        name: 'Unsold Catalog Items',
        stdin: '',
        expectedStdout: 'IT-03|Ergonomic Desk|540\nIT-02|Dock Station|190',
        isHidden: false,
      },
    ],
    hints: ['`LEFT JOIN order_line_items oli ON ci.sku = oli.sku` and keep rows where `oli.line_id IS NULL`.'],
    acceptanceRate: '76.8%',
  },
  {
    id: 'sql-author-published-books',
    title: 'Authors & Published Book Titles',
    slug: 'sql-author-published-books',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Relational Joins',
    tags: ['Joins', 'Filtering', 'Sorting'],
    companyTags: ['NexaTech', 'DataGrid'],
    description:
      'Join `book_authors` and `published_books` to list `author_name`, `book_title`, and `pub_year` for all books published in or after `2020`. Order by `pub_year` descending, then `book_title` ascending.',
    constraints: [
      'Return columns: author_name, book_title, pub_year.',
      'Include only books with pub_year >= 2020.',
      'Order by pub_year DESC, book_title ASC.',
    ],
    examples: [
      {
        input: 'book_authors + published_books',
        output: 'Kenji Sato | Distributed Locks | 2024\nMira Nair | Streaming Engines | 2022',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS published_books;
DROP TABLE IF EXISTS book_authors;

CREATE TABLE book_authors (
  id INTEGER PRIMARY KEY,
  author_name TEXT NOT NULL
);

CREATE TABLE published_books (
  id INTEGER PRIMARY KEY,
  author_id INTEGER NOT NULL,
  book_title TEXT NOT NULL,
  pub_year INTEGER NOT NULL
);

INSERT INTO book_authors (id, author_name) VALUES
  (1, 'Mira Nair'),
  (2, 'Kenji Sato');

INSERT INTO published_books (id, author_id, book_title, pub_year) VALUES
  (10, 1, 'Legacy SQL Patterns', 2017),
  (11, 1, 'Streaming Engines', 2022),
  (12, 2, 'Distributed Locks', 2024);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: author_name, book_title, pub_year

`,
    },
    testCases: [
      {
        id: 'tc-sql-author-published-books-1',
        name: 'Recent Published Books',
        stdin: '',
        expectedStdout: 'Kenji Sato|Distributed Locks|2024\nMira Nair|Streaming Engines|2022',
        isHidden: false,
      },
    ],
    hints: ['Join `published_books b` with `book_authors a ON b.author_id = a.id` and filter `b.pub_year >= 2020`.'],
    acceptanceRate: '83.5%',
  },
  {
    id: 'sql-clinic-appointment-lookup',
    title: 'Confirmed Clinic Appointments',
    slug: 'sql-clinic-appointment-lookup',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Relational Joins',
    tags: ['Joins', 'Multi-Table Join', 'Sorting'],
    companyTags: ['ApexSystems', 'CloudCore'],
    description:
      'Join `clinic_appointments`, `clinic_patients`, and `clinic_doctors` to display all `' + 'Confirmed' + '` appointments. Return `appt_id`, `patient_name`, `doctor_name`, and `specialty`, ordered by `appt_id` ascending.',
    constraints: [
      'Return columns: appt_id, patient_name, doctor_name, specialty.',
      'Filter appt_status = \'Confirmed\'.',
      'Order by appt_id ASC.',
    ],
    examples: [
      {
        input: 'clinic_patients + clinic_doctors + clinic_appointments',
        output: '201 | Nora Reed | Dr. Patel | Cardiology\n203 | Owen Cho | Dr. Gomez | Neurology',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS clinic_appointments;
DROP TABLE IF EXISTS clinic_doctors;
DROP TABLE IF EXISTS clinic_patients;

CREATE TABLE clinic_patients (
  id INTEGER PRIMARY KEY,
  patient_name TEXT NOT NULL
);

CREATE TABLE clinic_doctors (
  id INTEGER PRIMARY KEY,
  doctor_name TEXT NOT NULL,
  specialty TEXT NOT NULL
);

CREATE TABLE clinic_appointments (
  appt_id INTEGER PRIMARY KEY,
  patient_id INTEGER NOT NULL,
  doctor_id INTEGER NOT NULL,
  appt_status TEXT NOT NULL
);

INSERT INTO clinic_patients (id, patient_name) VALUES
  (1, 'Nora Reed'),
  (2, 'Owen Cho'),
  (3, 'Zoe Kim');

INSERT INTO clinic_doctors (id, doctor_name, specialty) VALUES
  (10, 'Dr. Patel', 'Cardiology'),
  (11, 'Dr. Gomez', 'Neurology');

INSERT INTO clinic_appointments (appt_id, patient_id, doctor_id, appt_status) VALUES
  (201, 1, 10, 'Confirmed'),
  (202, 3, 10, 'Cancelled'),
  (203, 2, 11, 'Confirmed');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: appt_id, patient_name, doctor_name, specialty

`,
    },
    testCases: [
      {
        id: 'tc-sql-clinic-appointment-lookup-1',
        name: 'Confirmed Appointments 3-Way Join',
        stdin: '',
        expectedStdout: '201|Nora Reed|Dr. Patel|Cardiology\n203|Owen Cho|Dr. Gomez|Neurology',
        isHidden: false,
      },
    ],
    hints: ['Chain two `INNER JOIN` clauses from `clinic_appointments` to `clinic_patients` and `clinic_doctors`.'],
    acceptanceRate: '78.9%',
  },
  {
    id: 'sql-employee-manager-names',
    title: 'Employee & Direct Manager Directory',
    slug: 'sql-employee-manager-names',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Self-Joins & Left Joins',
    tags: ['Self-Join', 'Left Join', 'COALESCE'],
    companyTags: ['CloudCore', 'FinScale'],
    description:
      'Using a self-join on `staff_roster`, list every employee along with their direct manager\'s name. If an employee has no manager (`manager_id IS NULL`), display `Executive` as `manager_name`. Return `employee_name`, `role_title`, and `manager_name`, ordered by `employee_name` ascending.',
    constraints: [
      'Return columns: employee_name, role_title, manager_name.',
      'Replace NULL manager names with \'Executive\'.',
      'Order by employee_name ASC.',
    ],
    examples: [
      {
        input: 'staff_roster(id, employee_name, role_title, manager_id)',
        output: 'Aiden | Engineer | Priya\nElena | VP Engineering | Executive\nPriya | Tech Lead | Elena\nSofia | SRE | Priya',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS staff_roster;
CREATE TABLE staff_roster (
  id INTEGER PRIMARY KEY,
  employee_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  manager_id INTEGER
);

INSERT INTO staff_roster (id, employee_name, role_title, manager_id) VALUES
  (1, 'Elena', 'VP Engineering', NULL),
  (2, 'Priya', 'Tech Lead', 1),
  (3, 'Aiden', 'Engineer', 2),
  (4, 'Sofia', 'SRE', 2);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: employee_name, role_title, manager_name ordered by employee_name ASC

`,
    },
    testCases: [
      {
        id: 'tc-sql-employee-manager-names-1',
        name: 'Self-Join Manager Directory',
        stdin: '',
        expectedStdout: 'Aiden|Engineer|Priya\nElena|VP Engineering|Executive\nPriya|Tech Lead|Elena\nSofia|SRE|Priya',
        isHidden: false,
      },
    ],
    hints: ['`LEFT JOIN staff_roster m ON e.manager_id = m.id` and select `COALESCE(m.employee_name, \'Executive\') AS manager_name`.'],
    acceptanceRate: '68.2%',
  },
  {
    id: 'sql-unassigned-support-tickets',
    title: 'Agents With Zero Open Tickets',
    slug: 'sql-unassigned-support-tickets',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Self-Joins & Left Joins',
    tags: ['Left Join', 'NULL Handling', 'Filtering'],
    companyTags: ['ApexSystems', 'NexaTech'],
    description:
      'Find all agents in `support_agents` who currently have zero `' + 'Open' + '` tickets in `support_tickets` (agents with only `' + 'Closed' + '` tickets should still be included). Return `agent_name` and `region`, ordered by `agent_name` ascending.',
    constraints: [
      'Return columns: agent_name, region.',
      'Agents with only Closed tickets must appear in the result.',
      'Order by agent_name ASC.',
    ],
    examples: [
      {
        input: 'support_agents + support_tickets',
        output: 'Hannah | EMEA\nTariq | APAC',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS support_tickets;
DROP TABLE IF EXISTS support_agents;

CREATE TABLE support_agents (
  id INTEGER PRIMARY KEY,
  agent_name TEXT NOT NULL,
  region TEXT NOT NULL
);

CREATE TABLE support_tickets (
  ticket_id INTEGER PRIMARY KEY,
  agent_id INTEGER NOT NULL,
  status TEXT NOT NULL
);

INSERT INTO support_agents (id, agent_name, region) VALUES
  (1, 'Lucas', 'AMER'),
  (2, 'Hannah', 'EMEA'),
  (3, 'Tariq', 'APAC');

INSERT INTO support_tickets (ticket_id, agent_id, status) VALUES
  (101, 1, 'Open'),
  (102, 2, 'Closed'),
  (103, 1, 'Closed');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: agent_name, region for agents with zero Open tickets

`,
    },
    testCases: [
      {
        id: 'tc-sql-unassigned-support-tickets-1',
        name: 'Agents Without Open Tickets',
        stdin: '',
        expectedStdout: 'Hannah|EMEA\nTariq|APAC',
        isHidden: false,
      },
    ],
    hints: ['Put `AND t.status = \'Open\'` inside the `LEFT JOIN ... ON` clause, then filter `WHERE t.ticket_id IS NULL`.'],
    acceptanceRate: '61.5%',
  },
  {
    id: 'sql-price-tier-upgrade-pairs',
    title: 'Same-Suite Upgrade Plan Pairs',
    slug: 'sql-price-tier-upgrade-pairs',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Self-Joins & Left Joins',
    tags: ['Self-Join', 'Joins', 'Sorting'],
    companyTags: ['FinScale', 'ByteWorks'],
    description:
      'Using a self-join on `saas_plans`, find all valid upgrade pairs `(base_plan, upgrade_plan, price_diff)` within the same `suite_name` where `upgrade.monthly_price > base.monthly_price`. Compute `price_diff` as `upgrade.monthly_price - base.monthly_price`, and order by `suite_name` ascending, `base_price` ascending, then `upgrade_price` ascending.',
    constraints: [
      'Return columns: base_plan, upgrade_plan, price_diff.',
      'Order by suite_name ASC, base.monthly_price ASC, upgrade.monthly_price ASC.',
    ],
    examples: [
      {
        input: 'saas_plans(plan_id, plan_name, suite_name, monthly_price)',
        output: 'Analytics Basic | Analytics Pro | 30\nCore Starter | Core Growth | 20\nCore Starter | Core Scale | 60\nCore Growth | Core Scale | 40',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS saas_plans;
CREATE TABLE saas_plans (
  plan_id INTEGER PRIMARY KEY,
  plan_name TEXT NOT NULL,
  suite_name TEXT NOT NULL,
  monthly_price INTEGER NOT NULL
);

INSERT INTO saas_plans (plan_id, plan_name, suite_name, monthly_price) VALUES
  (1, 'Core Starter', 'Core', 20),
  (2, 'Core Growth', 'Core', 40),
  (3, 'Core Scale', 'Core', 80),
  (4, 'Analytics Basic', 'Analytics', 30),
  (5, 'Analytics Pro', 'Analytics', 60);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: base_plan, upgrade_plan, price_diff

`,
    },
    testCases: [
      {
        id: 'tc-sql-price-tier-upgrade-pairs-1',
        name: 'Same-Suite Upgrade Pairs',
        stdin: '',
        expectedStdout: 'Analytics Basic|Analytics Pro|30\nCore Starter|Core Growth|20\nCore Starter|Core Scale|60\nCore Growth|Core Scale|40',
        isHidden: false,
      },
    ],
    hints: ['Join `saas_plans b` with `saas_plans u ON b.suite_name = u.suite_name AND u.monthly_price > b.monthly_price`.'],
    acceptanceRate: '64.7%',
  },
  {
    id: 'sql-invoice-payment-reconciliation',
    title: 'Partially Paid & Unpaid Invoices',
    slug: 'sql-invoice-payment-reconciliation',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Joins & Aggregation',
    tags: ['Left Join', 'Aggregation', 'Having'],
    companyTags: ['FinScale', 'QuantLabs'],
    description:
      'Reconcile `client_invoices` against `invoice_payments` using a `LEFT JOIN`. Return `invoice_no`, `billed_amount`, `total_paid`, and `balance_due` for every invoice where `balance_due > 0`. Order by `balance_due` descending, then `invoice_no` ascending.',
    constraints: [
      'Return columns: invoice_no, billed_amount, total_paid, balance_due.',
      'Invoices with zero payments must show total_paid = 0.',
      'Order by balance_due DESC, invoice_no ASC.',
    ],
    examples: [
      {
        input: 'client_invoices + invoice_payments',
        output: 'INV-102 | 1200 | 0 | 1200\nINV-101 | 1000 | 650 | 350',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS invoice_payments;
DROP TABLE IF EXISTS client_invoices;

CREATE TABLE client_invoices (
  invoice_no TEXT PRIMARY KEY,
  billed_amount INTEGER NOT NULL
);

CREATE TABLE invoice_payments (
  payment_id INTEGER PRIMARY KEY,
  invoice_no TEXT NOT NULL,
  paid_amount INTEGER NOT NULL
);

INSERT INTO client_invoices (invoice_no, billed_amount) VALUES
  ('INV-101', 1000),
  ('INV-102', 1200),
  ('INV-103', 800);

INSERT INTO invoice_payments (payment_id, invoice_no, paid_amount) VALUES
  (1, 'INV-101', 400),
  (2, 'INV-101', 250),
  (3, 'INV-103', 800);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: invoice_no, billed_amount, total_paid, balance_due

`,
    },
    testCases: [
      {
        id: 'tc-sql-invoice-payment-reconciliation-1',
        name: 'Outstanding Invoice Balances',
        stdin: '',
        expectedStdout: 'INV-102|1200|0|1200\nINV-101|1000|650|350',
        isHidden: false,
      },
    ],
    hints: ['Use `COALESCE(SUM(p.paid_amount), 0)` and filter grouped balances in `HAVING`.'],
    acceptanceRate: '63.0%',
  },
  {
    id: 'sql-warehouse-route-hops',
    title: 'Two-Hop Freight Transfer Routes',
    slug: 'sql-warehouse-route-hops',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Self-Joins & Left Joins',
    tags: ['Self-Join', 'Joins', 'Sorting'],
    companyTags: ['DataGrid', 'CloudCore'],
    description:
      'Given direct shipping legs in `freight_legs`, find all two-hop transfer routes `start_hub -> via_hub -> end_hub` where the first leg ends at `via_hub`, the second leg starts at `via_hub`, and `start_hub != end_hub`. Return `start_hub`, `via_hub`, `end_hub`, and `total_cost`, ordered by `total_cost` ascending, `start_hub` ascending, `via_hub` ascending, `end_hub` ascending.',
    constraints: [
      'Return columns: start_hub, via_hub, end_hub, total_cost.',
      'Exclude round trips back to the starting hub (start_hub != end_hub).',
      'Order by total_cost ASC, start_hub ASC, via_hub ASC, end_hub ASC.',
    ],
    examples: [
      {
        input: 'freight_legs(leg_id, origin_hub, dest_hub, cost)',
        output: 'NYC | CHI | DEN | 310\nCHI | DEN | LAX | 390',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS freight_legs;
CREATE TABLE freight_legs (
  leg_id INTEGER PRIMARY KEY,
  origin_hub TEXT NOT NULL,
  dest_hub TEXT NOT NULL,
  cost INTEGER NOT NULL
);

INSERT INTO freight_legs (leg_id, origin_hub, dest_hub, cost) VALUES
  (1, 'NYC', 'CHI', 140),
  (2, 'CHI', 'DEN', 170),
  (3, 'DEN', 'LAX', 220),
  (4, 'CHI', 'NYC', 150);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: start_hub, via_hub, end_hub, total_cost

`,
    },
    testCases: [
      {
        id: 'tc-sql-warehouse-route-hops-1',
        name: 'Two-Hop Freight Transfers',
        stdin: '',
        expectedStdout: 'NYC|CHI|DEN|310\nCHI|DEN|LAX|390',
        isHidden: false,
      },
    ],
    hints: ['Self-join `freight_legs a` with `freight_legs b ON a.dest_hub = b.origin_hub AND a.origin_hub <> b.dest_hub`.'],
    acceptanceRate: '65.2%',
  },
  {
    id: 'sql-mentor-mentee-cross-dept',
    title: 'Cross-Department Mentor Pairings',
    slug: 'sql-mentor-mentee-cross-dept',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'Multi-Table Joins',
    tags: ['Joins', 'Self-Join', 'Filtering'],
    companyTags: ['ApexSystems', 'NexaTech', 'CloudCore'],
    description:
      'Using `mentorship_pairs`, `mentorship_members`, and `org_units`, find all active mentorship pairs where the mentee and mentor belong to DIFFERENT `org_units`. Return `mentee_name`, `mentee_dept`, `mentor_name`, and `mentor_dept`, ordered by `mentee_name` ascending, then `mentor_name` ascending.',
    constraints: [
      'Return columns: mentee_name, mentee_dept, mentor_name, mentor_dept.',
      'All 4 output column names must be distinct.',
      'Order by mentee_name ASC, mentor_name ASC.',
    ],
    examples: [
      {
        input: 'org_units + mentorship_members + mentorship_pairs',
        output: 'Kira | Data | Devon | Platform\nLiam | Security | Tara | Data',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS mentorship_pairs;
DROP TABLE IF EXISTS mentorship_members;
DROP TABLE IF EXISTS org_units;

CREATE TABLE org_units (
  unit_id INTEGER PRIMARY KEY,
  unit_name TEXT NOT NULL
);

CREATE TABLE mentorship_members (
  member_id INTEGER PRIMARY KEY,
  member_name TEXT NOT NULL,
  unit_id INTEGER NOT NULL
);

CREATE TABLE mentorship_pairs (
  pair_id INTEGER PRIMARY KEY,
  mentee_id INTEGER NOT NULL,
  mentor_id INTEGER NOT NULL
);

INSERT INTO org_units (unit_id, unit_name) VALUES
  (1, 'Platform'),
  (2, 'Data'),
  (3, 'Security');

INSERT INTO mentorship_members (member_id, member_name, unit_id) VALUES
  (10, 'Devon', 1),
  (11, 'Kira', 2),
  (12, 'Tara', 2),
  (13, 'Liam', 3);

INSERT INTO mentorship_pairs (pair_id, mentee_id, mentor_id) VALUES
  (1, 11, 10),
  (2, 11, 12),
  (3, 13, 12);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: mentee_name, mentee_dept, mentor_name, mentor_dept

`,
    },
    testCases: [
      {
        id: 'tc-sql-mentor-mentee-cross-dept-1',
        name: 'Cross-Department Mentorships',
        stdin: '',
        expectedStdout: 'Kira|Data|Devon|Platform\nLiam|Security|Tara|Data',
        isHidden: false,
      },
    ],
    hints: ['Alias `mentorship_members` twice (`ee` and `mr`) and `org_units` twice (`eu` and `ru`), then filter `ee.unit_id <> mr.unit_id`.'],
    acceptanceRate: '51.4%',
  },
  {
    id: 'sql-subscription-addon-missing',
    title: 'Enterprise Tenants Missing Security Add-On',
    slug: 'sql-subscription-addon-missing',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'Multi-Table Joins',
    tags: ['Left Join', 'Joins', 'Filtering'],
    companyTags: ['CloudCore', 'FinScale', 'QuantLabs'],
    description:
      'Find all `Enterprise` tenants in `cloud_tenants` that have NOT enabled the `' + 'ZeroTrust' + '` add-on from `addon_catalog` (linked via `tenant_addons`). Return `tenant_name` and `region`, ordered by `tenant_name` ascending.',
    constraints: [
      'Return columns: tenant_name, region.',
      'Include only plan_tier = \'Enterprise\' tenants missing ZeroTrust.',
      'Order by tenant_name ASC.',
    ],
    examples: [
      {
        input: 'cloud_tenants + addon_catalog + tenant_addons',
        output: 'Acme Corp | us-east\nVertex AI | eu-west',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS tenant_addons;
DROP TABLE IF EXISTS addon_catalog;
DROP TABLE IF EXISTS cloud_tenants;

CREATE TABLE cloud_tenants (
  tenant_id INTEGER PRIMARY KEY,
  tenant_name TEXT NOT NULL,
  plan_tier TEXT NOT NULL,
  region TEXT NOT NULL
);

CREATE TABLE addon_catalog (
  addon_id INTEGER PRIMARY KEY,
  addon_code TEXT NOT NULL
);

CREATE TABLE tenant_addons (
  tenant_id INTEGER NOT NULL,
  addon_id INTEGER NOT NULL,
  PRIMARY KEY (tenant_id, addon_id)
);

INSERT INTO cloud_tenants (tenant_id, tenant_name, plan_tier, region) VALUES
  (1, 'Acme Corp', 'Enterprise', 'us-east'),
  (2, 'Beacon Labs', 'Enterprise', 'us-west'),
  (3, 'Vertex AI', 'Enterprise', 'eu-west'),
  (4, 'Solo Dev', 'Starter', 'us-east');

INSERT INTO addon_catalog (addon_id, addon_code) VALUES
  (10, 'ZeroTrust'),
  (11, 'AuditTrail');

INSERT INTO tenant_addons (tenant_id, addon_id) VALUES
  (1, 11),
  (2, 10),
  (2, 11);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: tenant_name, region for Enterprise tenants missing ZeroTrust

`,
    },
    testCases: [
      {
        id: 'tc-sql-subscription-addon-missing-1',
        name: 'Tenants Missing ZeroTrust Add-On',
        stdin: '',
        expectedStdout: 'Acme Corp|us-east\nVertex AI|eu-west',
        isHidden: false,
      },
    ],
    hints: ['Join `tenant_addons` to `addon_catalog` filtered to `ZeroTrust` inside a subquery or CTE, then `LEFT JOIN` from `cloud_tenants`.'],
    acceptanceRate: '48.9%',
  },
  {
    id: 'sql-overlapping-room-bookings',
    title: 'Conflicting Conference Room Bookings',
    slug: 'sql-overlapping-room-bookings',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'Self-Joins & Left Joins',
    tags: ['Self-Join', 'Intervals', 'Filtering'],
    companyTags: ['ByteWorks', 'ApexSystems'],
    description:
      'In `room_reservations`, bookings have integer minute intervals `[start_min, end_min)`. Two bookings in the same `room_code` overlap if `a.start_min < b.end_min AND b.start_min < a.end_min` (back-to-back boundaries like `60` and `60` do NOT conflict). Return each conflicting pair once (`first_booking_id < second_booking_id`) as `room_code`, `first_booking_id`, and `second_booking_id`, ordered by `room_code` ascending, `first_booking_id` ascending, `second_booking_id` ascending.',
    constraints: [
      'Return columns: room_code, first_booking_id, second_booking_id.',
      'Back-to-back bookings sharing only an endpoint do not overlap.',
      'Order by room_code ASC, first_booking_id ASC, second_booking_id ASC.',
    ],
    examples: [
      {
        input: 'room_reservations(booking_id, room_code, start_min, end_min)',
        output: 'A-101 | 1 | 2\nB-202 | 4 | 5',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS room_reservations;
CREATE TABLE room_reservations (
  booking_id INTEGER PRIMARY KEY,
  room_code TEXT NOT NULL,
  start_min INTEGER NOT NULL,
  end_min INTEGER NOT NULL
);

INSERT INTO room_reservations (booking_id, room_code, start_min, end_min) VALUES
  (1, 'A-101', 540, 600),
  (2, 'A-101', 585, 630),
  (3, 'A-101', 630, 690),
  (4, 'B-202', 600, 660),
  (5, 'B-202', 615, 645);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: room_code, first_booking_id, second_booking_id

`,
    },
    testCases: [
      {
        id: 'tc-sql-overlapping-room-bookings-1',
        name: 'Overlapping Booking Pairs',
        stdin: '',
        expectedStdout: 'A-101|1|2\nB-202|4|5',
        isHidden: false,
      },
    ],
    hints: ['Self-join on `a.room_code = b.room_code AND a.booking_id < b.booking_id AND a.start_min < b.end_min AND b.start_min < a.end_min`.'],
    acceptanceRate: '47.2%',
  },

  // =========================================================================
  // Group C: GROUP BY, HAVING, Aggregate Functions (12: 4 Easy, 5 Medium, 3 Hard)
  // =========================================================================
  {
    id: 'sql-category-avg-price',
    title: 'Average Product Price By Category',
    slug: 'sql-category-avg-price',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Aggregation & Grouping',
    tags: ['Group By', 'Aggregation', 'Sorting'],
    companyTags: ['DataGrid', 'FinScale'],
    description:
      'From `store_skus`, compute the number of products (`sku_count`) and average price rounded to 2 decimal places (`avg_price`) for each `category`. Order by `avg_price` descending, then `category` ascending.',
    constraints: [
      'Return columns: category, sku_count, avg_price.',
      'Use ROUND(AVG(price), 2) for avg_price.',
      'Order by avg_price DESC, category ASC.',
    ],
    examples: [
      {
        input: 'store_skus(sku, category, price)',
        output: 'Monitors | 2 | 425\nAudio | 2 | 135\nCables | 2 | 18.5',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS store_skus;
CREATE TABLE store_skus (
  sku TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  price REAL NOT NULL
);

INSERT INTO store_skus (sku, category, price) VALUES
  ('M1', 'Monitors', 350),
  ('M2', 'Monitors', 500),
  ('A1', 'Audio', 120),
  ('A2', 'Audio', 150),
  ('C1', 'Cables', 15),
  ('C2', 'Cables', 22);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: category, sku_count, avg_price

`,
    },
    testCases: [
      {
        id: 'tc-sql-category-avg-price-1',
        name: 'Category SKU Count & Avg Price',
        stdin: '',
        expectedStdout: 'Monitors|2|425\nAudio|2|135\nCables|2|18.5',
        isHidden: false,
      },
    ],
    hints: ['Group by `category` and compute `COUNT(*)` and `ROUND(AVG(price), 2)`.'],
    acceptanceRate: '81.6%',
  },
  {
    id: 'sql-daily-step-totals',
    title: 'User Weekly Step Totals & Peaks',
    slug: 'sql-daily-step-totals',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Aggregation & Grouping',
    tags: ['Group By', 'Aggregation', 'Sorting'],
    companyTags: ['ByteWorks', 'NexaTech'],
    description:
      'Summarize `fitness_logs` per `user_handle` by computing `total_steps` (`SUM(steps)`) and `best_day` (`MAX(steps)`). Order results by `total_steps` descending, then `user_handle` ascending.',
    constraints: [
      'Return columns: user_handle, total_steps, best_day.',
      'Order by total_steps DESC, user_handle ASC.',
    ],
    examples: [
      {
        input: 'fitness_logs(log_id, user_handle, log_date, steps)',
        output: 'aria | 24500 | 11000\nmilo | 18000 | 9500',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS fitness_logs;
CREATE TABLE fitness_logs (
  log_id INTEGER PRIMARY KEY,
  user_handle TEXT NOT NULL,
  log_date TEXT NOT NULL,
  steps INTEGER NOT NULL
);

INSERT INTO fitness_logs (log_id, user_handle, log_date, steps) VALUES
  (1, 'aria', '2025-03-01', 7500),
  (2, 'aria', '2025-03-02', 11000),
  (3, 'aria', '2025-03-03', 6000),
  (4, 'milo', '2025-03-01', 8500),
  (5, 'milo', '2025-03-02', 9500);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: user_handle, total_steps, best_day

`,
    },
    testCases: [
      {
        id: 'tc-sql-daily-step-totals-1',
        name: 'User Step Aggregates',
        stdin: '',
        expectedStdout: 'aria|24500|11000\nmilo|18000|9500',
        isHidden: false,
      },
    ],
    hints: ['Use `SUM(steps) AS total_steps` and `MAX(steps) AS best_day` with `GROUP BY user_handle`.'],
    acceptanceRate: '84.8%',
  },
  {
    id: 'sql-region-order-metrics',
    title: 'Regional Completed Order Metrics',
    slug: 'sql-region-order-metrics',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Aggregation & Grouping',
    tags: ['Group By', 'Aggregation', 'Filtering'],
    companyTags: ['ApexSystems', 'DataGrid'],
    description:
      'From `fulfillment_orders`, include only `Delivered` orders and return per-`region` statistics: `region`, `order_count`, `min_order`, and `max_order`. Sort by `region` ascending.',
    constraints: [
      'Return columns: region, order_count, min_order, max_order.',
      'Filter status = \'Delivered\' before grouping.',
      'Order by region ASC.',
    ],
    examples: [
      {
        input: 'fulfillment_orders(order_id, region, status, amount)',
        output: 'East | 2 | 45 | 120\nWest | 2 | 80 | 210',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS fulfillment_orders;
CREATE TABLE fulfillment_orders (
  order_id INTEGER PRIMARY KEY,
  region TEXT NOT NULL,
  status TEXT NOT NULL,
  amount INTEGER NOT NULL
);

INSERT INTO fulfillment_orders (order_id, region, status, amount) VALUES
  (1, 'East', 'Delivered', 45),
  (2, 'East', 'Delivered', 120),
  (3, 'East', 'Returned', 300),
  (4, 'West', 'Delivered', 80),
  (5, 'West', 'Delivered', 210);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: region, order_count, min_order, max_order

`,
    },
    testCases: [
      {
        id: 'tc-sql-region-order-metrics-1',
        name: 'Delivered Regional Metrics',
        stdin: '',
        expectedStdout: 'East|2|45|120\nWest|2|80|210',
        isHidden: false,
      },
    ],
    hints: ['Apply `WHERE status = \'Delivered\'` before `GROUP BY region`.'],
    acceptanceRate: '80.1%',
  },
  {
    id: 'sql-high-volume-merchants',
    title: 'High-Volume Payment Merchants',
    slug: 'sql-high-volume-merchants',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Aggregation & Grouping',
    tags: ['Group By', 'Having', 'Aggregation'],
    companyTags: ['FinScale', 'QuantLabs'],
    description:
      'Analyze `card_transactions` to find merchants with at least `3` transactions AND a combined volume (`SUM(amount_cents)`) of at least `50000`. Return `merchant_id`, `tx_count`, and `total_cents`, ordered by `total_cents` descending, then `merchant_id` ascending.',
    constraints: [
      'Return columns: merchant_id, tx_count, total_cents.',
      'Use HAVING COUNT(*) >= 3 AND SUM(amount_cents) >= 50000.',
      'Order by total_cents DESC, merchant_id ASC.',
    ],
    examples: [
      {
        input: 'card_transactions(tx_id, merchant_id, amount_cents)',
        output: 'M-200 | 3 | 65000\nM-100 | 4 | 52000',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS card_transactions;
CREATE TABLE card_transactions (
  tx_id INTEGER PRIMARY KEY,
  merchant_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL
);

INSERT INTO card_transactions (tx_id, merchant_id, amount_cents) VALUES
  (1, 'M-100', 12000),
  (2, 'M-100', 15000),
  (3, 'M-100', 10000),
  (4, 'M-100', 15000),
  (5, 'M-200', 20000),
  (6, 'M-200', 25000),
  (7, 'M-200', 20000),
  (8, 'M-300', 30000),
  (9, 'M-300', 35000);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: merchant_id, tx_count, total_cents

`,
    },
    testCases: [
      {
        id: 'tc-sql-high-volume-merchants-1',
        name: 'High-Volume Merchants Having Filter',
        stdin: '',
        expectedStdout: 'M-200|3|65000\nM-100|4|52000',
        isHidden: false,
      },
    ],
    hints: ['Group by `merchant_id` and filter aggregate thresholds in `HAVING`.'],
    acceptanceRate: '75.4%',
  },
  {
    id: 'sql-repeat-card-holders',
    title: 'Multi-City Card Usage Detection',
    slug: 'sql-repeat-card-holders',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Aggregation & Having',
    tags: ['Group By', 'Having', 'Distinct'],
    companyTags: ['FinScale', 'QuantLabs'],
    description:
      'Query `pos_swipes` to identify cards (`card_last4`) used in at least `2` distinct cities. Return `card_last4`, `city_count` (`COUNT(DISTINCT city)`), and `swipe_count` (`COUNT(*)`), ordered by `city_count` descending, `swipe_count` descending, then `card_last4` ascending.',
    constraints: [
      'Return columns: card_last4, city_count, swipe_count.',
      'Order by city_count DESC, swipe_count DESC, card_last4 ASC.',
    ],
    examples: [
      {
        input: 'pos_swipes(swipe_id, card_last4, city)',
        output: '4419 | 3 | 3\n8821 | 2 | 3',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS pos_swipes;
CREATE TABLE pos_swipes (
  swipe_id INTEGER PRIMARY KEY,
  card_last4 TEXT NOT NULL,
  city TEXT NOT NULL
);

INSERT INTO pos_swipes (swipe_id, card_last4, city) VALUES
  (1, '8821', 'Boston'),
  (2, '8821', 'Boston'),
  (3, '8821', 'Newark'),
  (4, '4419', 'Chicago'),
  (5, '4419', 'Detroit'),
  (6, '4419', 'Madison'),
  (7, '1092', 'Austin'),
  (8, '1092', 'Austin');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: card_last4, city_count, swipe_count

`,
    },
    testCases: [
      {
        id: 'tc-sql-repeat-card-holders-1',
        name: 'Multi-City Card Swipes',
        stdin: '',
        expectedStdout: '4419|3|3\n8821|2|3',
        isHidden: false,
      },
    ],
    hints: ['Use `HAVING COUNT(DISTINCT city) >= 2` to exclude cards swiped multiple times in a single city.'],
    acceptanceRate: '68.9%',
  },
  {
    id: 'sql-genre-rating-threshold',
    title: 'Acclaimed Film Genres With Minimum Releases',
    slug: 'sql-genre-rating-threshold',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Aggregation & Having',
    tags: ['Group By', 'Having', 'Aggregation'],
    companyTags: ['NexaTech', 'ByteWorks'],
    description:
      'From `cinema_releases`, find genres with at least `2` films and an average `critic_score >= 8.0`. Return `genre`, `film_count`, and `avg_score` rounded to 2 decimal places, ordered by `avg_score` descending, then `genre` ascending.',
    constraints: [
      'Return columns: genre, film_count, avg_score.',
      'Order by avg_score DESC, genre ASC.',
    ],
    examples: [
      {
        input: 'cinema_releases(film_id, title, genre, critic_score)',
        output: 'Documentary | 2 | 8.6\nSci-Fi | 3 | 8.2',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS cinema_releases;
CREATE TABLE cinema_releases (
  film_id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  genre TEXT NOT NULL,
  critic_score REAL NOT NULL
);

INSERT INTO cinema_releases (film_id, title, genre, critic_score) VALUES
  (1, 'Orbital Horizon', 'Sci-Fi', 8.4),
  (2, 'Signal Lost', 'Sci-Fi', 8.0),
  (3, 'Deep Orbit', 'Sci-Fi', 8.2),
  (4, 'Silent Glacier', 'Documentary', 8.8),
  (5, 'Paper Trail', 'Documentary', 8.4),
  (6, 'Solo Peak', 'Drama', 9.1),
  (7, 'City Echo', 'Comedy', 7.4),
  (8, 'Late Train', 'Comedy', 7.6);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: genre, film_count, avg_score

`,
    },
    testCases: [
      {
        id: 'tc-sql-genre-rating-threshold-1',
        name: 'Acclaimed Genres',
        stdin: '',
        expectedStdout: 'Documentary|2|8.6\nSci-Fi|3|8.2',
        isHidden: false,
      },
    ],
    hints: ['Filter grouped results with `HAVING COUNT(*) >= 2 AND AVG(critic_score) >= 8.0`.'],
    acceptanceRate: '67.5%',
  },
  {
    id: 'sql-supplier-defect-rate',
    title: 'Supplier Shipment Defect Rate',
    slug: 'sql-supplier-defect-rate',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Joins & Conditional Aggregation',
    tags: ['Joins', 'Group By', 'CASE Expressions'],
    companyTags: ['ApexSystems', 'DataGrid'],
    description:
      'Join `part_suppliers` and `qc_inspections` (`passed` is `1` for pass, `0` for defect). For suppliers with at least `3` inspections, calculate `defect_pct` as `ROUND(100.0 * defects / total_inspections, 1)`. Return `supplier_name`, `total_inspections`, and `defect_pct`, ordered by `defect_pct` descending, then `supplier_name` ascending.',
    constraints: [
      'Return columns: supplier_name, total_inspections, defect_pct.',
      'Only include suppliers with >= 3 inspections.',
      'Order by defect_pct DESC, supplier_name ASC.',
    ],
    examples: [
      {
        input: 'part_suppliers + qc_inspections',
        output: 'Kestrel Metal | 4 | 50\nApex Alloy | 3 | 33.3',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS qc_inspections;
DROP TABLE IF EXISTS part_suppliers;

CREATE TABLE part_suppliers (
  supplier_id INTEGER PRIMARY KEY,
  supplier_name TEXT NOT NULL
);

CREATE TABLE qc_inspections (
  inspection_id INTEGER PRIMARY KEY,
  supplier_id INTEGER NOT NULL,
  passed INTEGER NOT NULL
);

INSERT INTO part_suppliers (supplier_id, supplier_name) VALUES
  (1, 'Apex Alloy'),
  (2, 'Kestrel Metal'),
  (3, 'Vega Fasteners');

INSERT INTO qc_inspections (inspection_id, supplier_id, passed) VALUES
  (1, 1, 1),
  (2, 1, 0),
  (3, 1, 1),
  (4, 2, 0),
  (5, 2, 1),
  (6, 2, 0),
  (7, 2, 1),
  (8, 3, 0),
  (9, 3, 1);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: supplier_name, total_inspections, defect_pct

`,
    },
    testCases: [
      {
        id: 'tc-sql-supplier-defect-rate-1',
        name: 'Supplier Defect Rates',
        stdin: '',
        expectedStdout: 'Kestrel Metal|4|50\nApex Alloy|3|33.3',
        isHidden: false,
      },
    ],
    hints: ['Count defects using `SUM(CASE WHEN q.passed = 0 THEN 1 ELSE 0 END)` and multiply by `100.0` before dividing by `COUNT(*)`.'],
    acceptanceRate: '59.8%',
  },
  {
    id: 'sql-active-user-month-retention',
    title: 'Users Active In Both Q1 Months',
    slug: 'sql-active-user-month-retention',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Aggregation & Having',
    tags: ['Group By', 'Having', 'Filtering'],
    companyTags: ['CloudCore', 'NexaTech'],
    description:
      'From `app_sessions`, find all `username`s that logged at least one session in BOTH `' + '2025-01' + '` AND `' + '2025-02' + '` (`session_month`). Return `username` and `total_sessions` (total sessions across `' + '2025-01' + '` and `' + '2025-02' + '`), ordered by `total_sessions` descending, then `username` ascending.',
    constraints: [
      'Return columns: username, total_sessions.',
      'Only count sessions in 2025-01 and 2025-02.',
      'Order by total_sessions DESC, username ASC.',
    ],
    examples: [
      {
        input: 'app_sessions(session_id, username, session_month)',
        output: 'elena | 3\nmarcus | 2',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS app_sessions;
CREATE TABLE app_sessions (
  session_id INTEGER PRIMARY KEY,
  username TEXT NOT NULL,
  session_month TEXT NOT NULL
);

INSERT INTO app_sessions (session_id, username, session_month) VALUES
  (1, 'elena', '2025-01'),
  (2, 'elena', '2025-01'),
  (3, 'elena', '2025-02'),
  (4, 'marcus', '2025-01'),
  (5, 'marcus', '2025-02'),
  (6, 'priya', '2025-01'),
  (7, 'priya', '2025-01'),
  (8, 'marcus', '2025-03');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: username, total_sessions

`,
    },
    testCases: [
      {
        id: 'tc-sql-active-user-month-retention-1',
        name: 'Two-Month Retained Users',
        stdin: '',
        expectedStdout: 'elena|3\nmarcus|2',
        isHidden: false,
      },
    ],
    hints: ['Filter `WHERE session_month IN (\'2025-01\', \'2025-02\')`, group by `username`, and assert `HAVING COUNT(DISTINCT session_month) = 2`.'],
    acceptanceRate: '63.4%',
  },
  {
    id: 'sql-department-budget-utilization',
    title: 'Over-Budget Project Departments',
    slug: 'sql-department-budget-utilization',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Joins & Having',
    tags: ['Joins', 'Group By', 'Having'],
    companyTags: ['FinScale', 'ApexSystems'],
    description:
      'Join `cost_centers` with `expense_claims` to sum only `' + 'Approved' + '` claims per cost center. Return `center_name`, `annual_budget`, and `approved_spend` for cost centers where `approved_spend > annual_budget`, ordered by `(approved_spend - annual_budget)` descending, then `center_name` ascending.',
    constraints: [
      'Return columns: center_name, annual_budget, approved_spend.',
      'Only Approved claims count toward approved_spend.',
      'Order by (approved_spend - annual_budget) DESC, center_name ASC.',
    ],
    examples: [
      {
        input: 'cost_centers + expense_claims',
        output: 'Infra | 50000 | 64000\nResearch | 40000 | 45000',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS expense_claims;
DROP TABLE IF EXISTS cost_centers;

CREATE TABLE cost_centers (
  center_id INTEGER PRIMARY KEY,
  center_name TEXT NOT NULL,
  annual_budget INTEGER NOT NULL
);

CREATE TABLE expense_claims (
  claim_id INTEGER PRIMARY KEY,
  center_id INTEGER NOT NULL,
  claim_amount INTEGER NOT NULL,
  status TEXT NOT NULL
);

INSERT INTO cost_centers (center_id, center_name, annual_budget) VALUES
  (1, 'Infra', 50000),
  (2, 'Research', 40000),
  (3, 'Design', 30000);

INSERT INTO expense_claims (claim_id, center_id, claim_amount, status) VALUES
  (101, 1, 35000, 'Approved'),
  (102, 1, 29000, 'Approved'),
  (103, 2, 45000, 'Approved'),
  (104, 3, 25000, 'Approved'),
  (105, 3, 18000, 'Rejected');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: center_name, annual_budget, approved_spend

`,
    },
    testCases: [
      {
        id: 'tc-sql-department-budget-utilization-1',
        name: 'Over-Budget Cost Centers',
        stdin: '',
        expectedStdout: 'Infra|50000|64000\nResearch|40000|45000',
        isHidden: false,
      },
    ],
    hints: ['Filter `WHERE e.status = \'Approved\'`, group by `c.center_id, c.center_name, c.annual_budget`, and use `HAVING SUM(e.claim_amount) > c.annual_budget`.'],
    acceptanceRate: '62.1%',
  },
  {
    id: 'sql-customer-basket-diversity',
    title: 'High-Spend Diverse Category Shoppers',
    slug: 'sql-customer-basket-diversity',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'Joins & Having',
    tags: ['Joins', 'Group By', 'Having', 'Distinct'],
    companyTags: ['DataGrid', 'FinScale', 'ByteWorks'],
    description:
      'Join `basket_buyers`, `basket_orders`, and `basket_items` to find buyers who purchased across at least `3` distinct `item_category` values and accumulated `total_spend >= 300` (`SUM(qty * unit_price)`). Return `buyer_name`, `distinct_categories`, and `total_spend`, ordered by `total_spend` descending, then `buyer_name` ascending.',
    constraints: [
      'Return columns: buyer_name, distinct_categories, total_spend.',
      'Order by total_spend DESC, buyer_name ASC.',
    ],
    examples: [
      {
        input: 'basket_buyers + basket_orders + basket_items',
        output: 'Nadia | 3 | 460\nVictor | 3 | 340',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS basket_items;
DROP TABLE IF EXISTS basket_orders;
DROP TABLE IF EXISTS basket_buyers;

CREATE TABLE basket_buyers (
  buyer_id INTEGER PRIMARY KEY,
  buyer_name TEXT NOT NULL
);

CREATE TABLE basket_orders (
  order_id INTEGER PRIMARY KEY,
  buyer_id INTEGER NOT NULL
);

CREATE TABLE basket_items (
  line_id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL,
  item_category TEXT NOT NULL,
  qty INTEGER NOT NULL,
  unit_price INTEGER NOT NULL
);

INSERT INTO basket_buyers (buyer_id, buyer_name) VALUES
  (1, 'Nadia'),
  (2, 'Victor'),
  (3, 'Owen');

INSERT INTO basket_orders (order_id, buyer_id) VALUES
  (10, 1),
  (11, 1),
  (12, 2),
  (13, 3);

INSERT INTO basket_items (line_id, order_id, item_category, qty, unit_price) VALUES
  (1, 10, 'Electronics', 1, 200),
  (2, 10, 'Books', 2, 30),
  (3, 11, 'Home', 2, 100),
  (4, 12, 'Books', 2, 50),
  (5, 12, 'Home', 1, 120),
  (6, 12, 'Fitness', 1, 120),
  (7, 13, 'Electronics', 1, 500),
  (8, 13, 'Books', 1, 40);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: buyer_name, distinct_categories, total_spend

`,
    },
    testCases: [
      {
        id: 'tc-sql-customer-basket-diversity-1',
        name: 'Diverse High-Spend Buyers',
        stdin: '',
        expectedStdout: 'Nadia|3|460\nVictor|3|340',
        isHidden: false,
      },
    ],
    hints: ['Group by `b.buyer_id, b.buyer_name` and check `HAVING COUNT(DISTINCT bi.item_category) >= 3 AND SUM(bi.qty * bi.unit_price) >= 300`.'],
    acceptanceRate: '50.7%',
  },
  {
    id: 'sql-server-uptime-sla-breach',
    title: 'Cluster Nodes Breaching Uptime SLA',
    slug: 'sql-server-uptime-sla-breach',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'Joins & Conditional Aggregation',
    tags: ['Joins', 'Group By', 'Having', 'Aggregation'],
    companyTags: ['CloudCore', 'QuantLabs'],
    description:
      'Join `cluster_nodes` and `health_pings` (`is_up` is `1` when healthy, `0` when down). Identify nodes with at least `4` recorded pings whose uptime percentage (`ROUND(100.0 * SUM(is_up) / COUNT(*), 2)`) is strictly below `90.0`. Return `node_name`, `uptime_pct`, and `ping_count`, ordered by `uptime_pct` ascending, then `node_name` ascending.',
    constraints: [
      'Return columns: node_name, uptime_pct, ping_count.',
      'Only include nodes with COUNT(*) >= 4 and uptime percentage < 90.0.',
      'Order by uptime_pct ASC, node_name ASC.',
    ],
    examples: [
      {
        input: 'cluster_nodes + health_pings',
        output: 'node-b | 60 | 5\nnode-a | 75 | 4',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS health_pings;
DROP TABLE IF EXISTS cluster_nodes;

CREATE TABLE cluster_nodes (
  node_id INTEGER PRIMARY KEY,
  node_name TEXT NOT NULL
);

CREATE TABLE health_pings (
  ping_id INTEGER PRIMARY KEY,
  node_id INTEGER NOT NULL,
  is_up INTEGER NOT NULL
);

INSERT INTO cluster_nodes (node_id, node_name) VALUES
  (1, 'node-a'),
  (2, 'node-b'),
  (3, 'node-c'),
  (4, 'node-d');

INSERT INTO health_pings (ping_id, node_id, is_up) VALUES
  (1, 1, 1), (2, 1, 1), (3, 1, 0), (4, 1, 1),
  (5, 2, 1), (6, 2, 0), (7, 2, 1), (8, 2, 0), (9, 2, 1),
  (10, 3, 1), (11, 3, 1), (12, 3, 1), (13, 3, 1),
  (14, 4, 0), (15, 4, 1);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: node_name, uptime_pct, ping_count

`,
    },
    testCases: [
      {
        id: 'tc-sql-server-uptime-sla-breach-1',
        name: 'SLA Breaching Cluster Nodes',
        stdin: '',
        expectedStdout: 'node-b|60|5\nnode-a|75|4',
        isHidden: false,
      },
    ],
    hints: ['Compute `100.0 * SUM(p.is_up) / COUNT(*)` in `HAVING` and `ROUND(..., 2)` in `SELECT`.'],
    acceptanceRate: '49.5%',
  },
  {
    id: 'sql-cohort-second-purchase-rate',
    title: 'Repeat Buyer Ratio Per Acquisition Channel',
    slug: 'sql-cohort-second-purchase-rate',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'CTE & Aggregation',
    tags: ['CTE', 'Left Join', 'Aggregation'],
    companyTags: ['FinScale', 'DataGrid', 'QuantLabs'],
    description:
      'Using `acq_signups` and `acq_purchases`, compute for each acquisition `channel`: `total_users` (signed-up users), `repeat_buyers` (users with `>= 2` purchases), and `repeat_pct` (`ROUND(100.0 * repeat_buyers / total_users, 1)`). Order by `repeat_pct` descending, then `channel` ascending.',
    constraints: [
      'Return columns: channel, total_users, repeat_buyers, repeat_pct.',
      'Include users with zero purchases in total_users.',
      'Order by repeat_pct DESC, channel ASC.',
    ],
    examples: [
      {
        input: 'acq_signups + acq_purchases',
        output: 'Referral | 2 | 2 | 100\nOrganic | 3 | 1 | 33.3',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS acq_purchases;
DROP TABLE IF EXISTS acq_signups;

CREATE TABLE acq_signups (
  user_id INTEGER PRIMARY KEY,
  channel TEXT NOT NULL
);

CREATE TABLE acq_purchases (
  purchase_id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL
);

INSERT INTO acq_signups (user_id, channel) VALUES
  (1, 'Organic'),
  (2, 'Organic'),
  (3, 'Organic'),
  (4, 'Referral'),
  (5, 'Referral');

INSERT INTO acq_purchases (purchase_id, user_id) VALUES
  (10, 1), (11, 1),
  (12, 2),
  (13, 4), (14, 4),
  (15, 5), (16, 5), (17, 5);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: channel, total_users, repeat_buyers, repeat_pct

`,
    },
    testCases: [
      {
        id: 'tc-sql-cohort-second-purchase-rate-1',
        name: 'Channel Repeat Buyer Ratio',
        stdin: '',
        expectedStdout: 'Referral|2|2|100\nOrganic|3|1|33.3',
        isHidden: false,
      },
    ],
    hints: ['First compute per-user purchase counts in a CTE using `LEFT JOIN`, then aggregate by `channel`.'],
    acceptanceRate: '44.8%',
  },

  // =========================================================================
  // Group D: Subqueries, CTEs (WITH), Window Functions, CASE Expressions (12: 2 Easy, 6 Medium, 4 Hard)
  // =========================================================================
  {
    id: 'sql-order-size-classification',
    title: 'Order Size Tier Classification',
    slug: 'sql-order-size-classification',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'CASE Expressions',
    tags: ['CASE Expressions', 'Sorting'],
    companyTags: ['ByteWorks', 'FinScale'],
    description:
      'Classify each order in `billing_orders` into a `size_tier`: `' + 'Large' + '` if `amount >= 500`, `' + 'Medium' + '` if `amount >= 150` and `< 500`, otherwise `' + 'Small' + '`. Return `order_code`, `amount`, and `size_tier`, ordered by `amount` descending, then `order_code` ascending.',
    constraints: [
      'Return columns: order_code, amount, size_tier.',
      'Order by amount DESC, order_code ASC.',
    ],
    examples: [
      {
        input: 'billing_orders(order_code, amount)',
        output: 'ORD-04 | 620 | Large\nORD-02 | 240 | Medium\nORD-03 | 150 | Medium\nORD-01 | 95 | Small',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS billing_orders;
CREATE TABLE billing_orders (
  order_code TEXT PRIMARY KEY,
  amount INTEGER NOT NULL
);

INSERT INTO billing_orders (order_code, amount) VALUES
  ('ORD-01', 95),
  ('ORD-02', 240),
  ('ORD-03', 150),
  ('ORD-04', 620);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: order_code, amount, size_tier

`,
    },
    testCases: [
      {
        id: 'tc-sql-order-size-classification-1',
        name: 'Order Size Tier CASE',
        stdin: '',
        expectedStdout: 'ORD-04|620|Large\nORD-02|240|Medium\nORD-03|150|Medium\nORD-01|95|Small',
        isHidden: false,
      },
    ],
    hints: ['Use `CASE WHEN amount >= 500 THEN \'Large\' WHEN amount >= 150 THEN \'Medium\' ELSE \'Small\' END AS size_tier`.'],
    acceptanceRate: '83.2%',
  },
  {
    id: 'sql-never-cancelled-customers',
    title: 'Customers With Zero Cancellations',
    slug: 'sql-never-cancelled-customers',
    difficulty: 'Easy',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Beginner',
    category: 'Subqueries',
    tags: ['Subqueries', 'Filtering', 'Sorting'],
    companyTags: ['ApexSystems', 'NexaTech'],
    description:
      'From `travel_users` and `trip_bookings`, find all users who have placed at least one booking and have NEVER had a booking with `status = \'Cancelled\'`. Return `user_id` and `full_name`, ordered by `user_id` ascending.',
    constraints: [
      'Return columns: user_id, full_name.',
      'Must have >= 1 booking and 0 Cancelled bookings.',
      'Order by user_id ASC.',
    ],
    examples: [
      {
        input: 'travel_users + trip_bookings',
        output: '1 | Alicia Gomez\n3 | Mateo Silva',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS trip_bookings;
DROP TABLE IF EXISTS travel_users;

CREATE TABLE travel_users (
  user_id INTEGER PRIMARY KEY,
  full_name TEXT NOT NULL
);

CREATE TABLE trip_bookings (
  booking_id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  status TEXT NOT NULL
);

INSERT INTO travel_users (user_id, full_name) VALUES
  (1, 'Alicia Gomez'),
  (2, 'Ben Carter'),
  (3, 'Mateo Silva'),
  (4, 'Rina Patel');

INSERT INTO trip_bookings (booking_id, user_id, status) VALUES
  (10, 1, 'Confirmed'),
  (11, 2, 'Confirmed'),
  (12, 2, 'Cancelled'),
  (13, 3, 'Completed');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: user_id, full_name

`,
    },
    testCases: [
      {
        id: 'tc-sql-never-cancelled-customers-1',
        name: 'Zero Cancellation Customers',
        stdin: '',
        expectedStdout: '1|Alicia Gomez\n3|Mateo Silva',
        isHidden: false,
      },
    ],
    hints: ['Check `EXISTS (SELECT 1 FROM trip_bookings b WHERE b.user_id = u.user_id)` and `NOT EXISTS (... AND b.status = \'Cancelled\')`.'],
    acceptanceRate: '74.1%',
  },
  {
    id: 'sql-department-pivot-summary',
    title: 'Ticket Priority Breakdown Per Queue',
    slug: 'sql-department-pivot-summary',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'CASE Expressions',
    tags: ['CASE Expressions', 'Group By', 'Aggregation'],
    companyTags: ['CloudCore', 'DataGrid'],
    description:
      'Pivot `helpdesk_tickets` by `queue_name` to count tickets in each priority tier: `high_cnt` (`priority = \'High\'`), `med_cnt` (`priority = \'Medium\'`), and `low_cnt` (`priority = \'Low\'`). Return `queue_name`, `high_cnt`, `med_cnt`, and `low_cnt`, ordered by `queue_name` ascending.',
    constraints: [
      'Return columns: queue_name, high_cnt, med_cnt, low_cnt.',
      'Missing priorities in a queue must report 0.',
      'Order by queue_name ASC.',
    ],
    examples: [
      {
        input: 'helpdesk_tickets(ticket_id, queue_name, priority)',
        output: 'Billing | 1 | 2 | 0\nPlatform | 2 | 0 | 1',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS helpdesk_tickets;
CREATE TABLE helpdesk_tickets (
  ticket_id INTEGER PRIMARY KEY,
  queue_name TEXT NOT NULL,
  priority TEXT NOT NULL
);

INSERT INTO helpdesk_tickets (ticket_id, queue_name, priority) VALUES
  (1, 'Platform', 'High'),
  (2, 'Platform', 'High'),
  (3, 'Platform', 'Low'),
  (4, 'Billing', 'Medium'),
  (5, 'Billing', 'Medium'),
  (6, 'Billing', 'High');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: queue_name, high_cnt, med_cnt, low_cnt

`,
    },
    testCases: [
      {
        id: 'tc-sql-department-pivot-summary-1',
        name: 'Queue Priority Pivot',
        stdin: '',
        expectedStdout: 'Billing|1|2|0\nPlatform|2|0|1',
        isHidden: false,
      },
    ],
    hints: ['Use `SUM(CASE WHEN priority = \'High\' THEN 1 ELSE 0 END)` for each priority column.'],
    acceptanceRate: '68.7%',
  },
  {
    id: 'sql-salary-rank-ties',
    title: 'Company Compensation Dense Rank',
    slug: 'sql-salary-rank-ties',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Window Functions',
    tags: ['Window Functions', 'Sorting'],
    companyTags: ['FinScale', 'QuantLabs'],
    description:
      'Using `DENSE_RANK()` on `comp_bands`, assign a company-wide `salary_rank` ordered by `base_salary` descending (ties share the same rank without gaps). Return `emp_name`, `division`, `base_salary`, and `salary_rank`, ordered by `salary_rank` ascending, then `emp_name` ascending.',
    constraints: [
      'Return columns: emp_name, division, base_salary, salary_rank.',
      'Use DENSE_RANK() OVER (ORDER BY base_salary DESC).',
      'Order by salary_rank ASC, emp_name ASC.',
    ],
    examples: [
      {
        input: 'comp_bands(id, emp_name, division, base_salary)',
        output: 'Claire | Core | 160000 | 1\nEvan | Core | 145000 | 2\nNora | Cloud | 145000 | 2\nLeo | Data | 120000 | 3',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS comp_bands;
CREATE TABLE comp_bands (
  id INTEGER PRIMARY KEY,
  emp_name TEXT NOT NULL,
  division TEXT NOT NULL,
  base_salary INTEGER NOT NULL
);

INSERT INTO comp_bands (id, emp_name, division, base_salary) VALUES
  (1, 'Evan', 'Core', 145000),
  (2, 'Claire', 'Core', 160000),
  (3, 'Nora', 'Cloud', 145000),
  (4, 'Leo', 'Data', 120000);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: emp_name, division, base_salary, salary_rank

`,
    },
    testCases: [
      {
        id: 'tc-sql-salary-rank-ties-1',
        name: 'Company Dense Salary Rank',
        stdin: '',
        expectedStdout: 'Claire|Core|160000|1\nEvan|Core|145000|2\nNora|Cloud|145000|2\nLeo|Data|120000|3',
        isHidden: false,
      },
    ],
    hints: ['`DENSE_RANK() OVER (ORDER BY base_salary DESC) AS salary_rank` produces consecutive integers even when ties occur.'],
    acceptanceRate: '67.0%',
  },
  {
    id: 'sql-daily-revenue-delta',
    title: 'Day-Over-Day Revenue Change',
    slug: 'sql-daily-revenue-delta',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Window Functions',
    tags: ['Window Functions', 'CTE'],
    companyTags: ['FinScale', 'DataGrid'],
    description:
      'Using `LAG()` on `daily_ledger`, compute the day-over-day revenue change `rev_delta` (`gross_rev - previous_day_rev`) for every date after the first recorded day. Exclude the first day (where no prior day exists). Return `biz_date`, `gross_rev`, and `rev_delta`, ordered by `biz_date` ascending.',
    constraints: [
      'Return columns: biz_date, gross_rev, rev_delta.',
      'Exclude the earliest date where previous revenue is NULL.',
      'Order by biz_date ASC.',
    ],
    examples: [
      {
        input: 'daily_ledger(biz_date, gross_rev)',
        output: '2025-05-02 | 1450 | 250\n2025-05-03 | 1300 | -150\n2025-05-04 | 1800 | 500',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS daily_ledger;
CREATE TABLE daily_ledger (
  biz_date TEXT PRIMARY KEY,
  gross_rev INTEGER NOT NULL
);

INSERT INTO daily_ledger (biz_date, gross_rev) VALUES
  ('2025-05-01', 1200),
  ('2025-05-02', 1450),
  ('2025-05-03', 1300),
  ('2025-05-04', 1800);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: biz_date, gross_rev, rev_delta

`,
    },
    testCases: [
      {
        id: 'tc-sql-daily-revenue-delta-1',
        name: 'Daily Revenue Delta via LAG',
        stdin: '',
        expectedStdout: '2025-05-02|1450|250\n2025-05-03|1300|-150\n2025-05-04|1800|500',
        isHidden: false,
      },
    ],
    hints: ['Compute `LAG(gross_rev) OVER (ORDER BY biz_date ASC) AS prev_rev` inside a CTE, then filter `WHERE prev_rev IS NOT NULL`.'],
    acceptanceRate: '61.9%',
  },
  {
    id: 'sql-above-category-avg-items',
    title: 'Items Priced Above Category Average',
    slug: 'sql-above-category-avg-items',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Subqueries & Window Functions',
    tags: ['Subqueries', 'Window Functions', 'Filtering'],
    companyTags: ['ByteWorks', 'ApexSystems'],
    description:
      'From `menu_items`, find all items whose `price` is strictly greater than the average `price` of their own `category`. Return `item_name`, `category`, and `price`, ordered by `category` ascending, `price` descending, then `item_name` ascending.',
    constraints: [
      'Return columns: item_name, category, price.',
      'Compare each item against its own category average.',
      'Order by category ASC, price DESC, item_name ASC.',
    ],
    examples: [
      {
        input: 'menu_items(item_id, item_name, category, price)',
        output: 'Cold Brew Reserve | Beverage | 7\nTruffle Pasta | Entree | 28',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS menu_items;
CREATE TABLE menu_items (
  item_id INTEGER PRIMARY KEY,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL
);

INSERT INTO menu_items (item_id, item_name, category, price) VALUES
  (1, 'Espresso', 'Beverage', 4),
  (2, 'Matcha Latte', 'Beverage', 5),
  (3, 'Cold Brew Reserve', 'Beverage', 7),
  (4, 'Margherita Pizza', 'Entree', 18),
  (5, 'Herb Risotto', 'Entree', 20),
  (6, 'Truffle Pasta', 'Entree', 28);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: item_name, category, price

`,
    },
    testCases: [
      {
        id: 'tc-sql-above-category-avg-items-1',
        name: 'Above Category Average Price',
        stdin: '',
        expectedStdout: 'Cold Brew Reserve|Beverage|7\nTruffle Pasta|Entree|28',
        isHidden: false,
      },
    ],
    hints: ['Use a correlated subquery `WHERE m.price > (SELECT AVG(m2.price) FROM menu_items m2 WHERE m2.category = m.category)` or `AVG(price) OVER (PARTITION BY category)`.'],
    acceptanceRate: '64.3%',
  },
  {
    id: 'sql-next-flight-connection',
    title: 'Next Scheduled Departure Per Origin',
    slug: 'sql-next-flight-connection',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Window Functions',
    tags: ['Window Functions', 'CTE'],
    companyTags: ['CloudCore', 'NexaTech'],
    description:
      'Using `LEAD()` partitioned by `origin_code` and ordered by `dep_minute` ascending on `gate_departures`, pair each flight with the next scheduled `flight_no` from the same `origin_code`. Exclude the last flight of each origin where no next flight exists. Return `origin_code`, `flight_no`, `dep_minute`, and `next_flight_no`, ordered by `origin_code` ascending, `dep_minute` ascending.',
    constraints: [
      'Return columns: origin_code, flight_no, dep_minute, next_flight_no.',
      'Exclude rows where next_flight_no IS NULL.',
      'Order by origin_code ASC, dep_minute ASC.',
    ],
    examples: [
      {
        input: 'gate_departures(flight_no, origin_code, dep_minute)',
        output: 'DEN | F101 | 480 | F104\nSFO | F202 | 510 | F205\nSFO | F205 | 600 | F209',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS gate_departures;
CREATE TABLE gate_departures (
  flight_no TEXT PRIMARY KEY,
  origin_code TEXT NOT NULL,
  dep_minute INTEGER NOT NULL
);

INSERT INTO gate_departures (flight_no, origin_code, dep_minute) VALUES
  ('F101', 'DEN', 480),
  ('F104', 'DEN', 540),
  ('F202', 'SFO', 510),
  ('F205', 'SFO', 600),
  ('F209', 'SFO', 720);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: origin_code, flight_no, dep_minute, next_flight_no

`,
    },
    testCases: [
      {
        id: 'tc-sql-next-flight-connection-1',
        name: 'Next Departure Per Origin via LEAD',
        stdin: '',
        expectedStdout: 'DEN|F101|480|F104\nSFO|F202|510|F205\nSFO|F205|600|F209',
        isHidden: false,
      },
    ],
    hints: ['Compute `LEAD(flight_no) OVER (PARTITION BY origin_code ORDER BY dep_minute ASC)` in a CTE, then filter `WHERE next_flight_no IS NOT NULL`.'],
    acceptanceRate: '58.6%',
  },
  {
    id: 'sql-moving-3day-spend',
    title: '3-Day Moving Total Ad Spend',
    slug: 'sql-moving-3day-spend',
    difficulty: 'Medium',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Intermediate',
    category: 'Window Functions',
    tags: ['Window Functions', 'Aggregation'],
    companyTags: ['DataGrid', 'QuantLabs'],
    description:
      'From `ad_campaign_daily`, compute the 3-day rolling sum (`rolling_3d_spend`) including the current day and up to 2 preceding rows ordered by `spend_date` ascending. Return `spend_date`, `spend`, and `rolling_3d_spend`, ordered by `spend_date` ascending.',
    constraints: [
      'Return columns: spend_date, spend, rolling_3d_spend.',
      'Use window frame ROWS BETWEEN 2 PRECEDING AND CURRENT ROW.',
      'Order by spend_date ASC.',
    ],
    examples: [
      {
        input: 'ad_campaign_daily(spend_date, spend)',
        output: '2025-05-01 | 100 | 100\n2025-05-02 | 200 | 300\n2025-05-03 | 150 | 450\n2025-05-04 | 300 | 650',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS ad_campaign_daily;
CREATE TABLE ad_campaign_daily (
  spend_date TEXT PRIMARY KEY,
  spend INTEGER NOT NULL
);

INSERT INTO ad_campaign_daily (spend_date, spend) VALUES
  ('2025-05-01', 100),
  ('2025-05-02', 200),
  ('2025-05-03', 150),
  ('2025-05-04', 300);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: spend_date, spend, rolling_3d_spend

`,
    },
    testCases: [
      {
        id: 'tc-sql-moving-3day-spend-1',
        name: '3-Day Rolling Spend Window',
        stdin: '',
        expectedStdout: '2025-05-01|100|100\n2025-05-02|200|300\n2025-05-03|150|450\n2025-05-04|300|650',
        isHidden: false,
      },
    ],
    hints: ['Use `SUM(spend) OVER (ORDER BY spend_date ASC ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`.'],
    acceptanceRate: '57.4%',
  },
  {
    id: 'sql-second-highest-per-region',
    title: 'Second Highest Revenue Rep Per Region',
    slug: 'sql-second-highest-per-region',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'Window Functions & CTE',
    tags: ['Window Functions', 'CTE', 'Sorting'],
    companyTags: ['QuantLabs', 'FinScale', 'CloudCore'],
    description:
      'Using a CTE with `DENSE_RANK()` partitioned by `region` and ordered by `ytd_sales` descending on `sales_reps`, find the sales representative(s) with the second-highest `ytd_sales` in each `region` (including ties at rank 2). Return `region`, `rep_name`, and `ytd_sales`, ordered by `region` ascending, then `rep_name` ascending.',
    constraints: [
      'Return columns: region, rep_name, ytd_sales.',
      'Include all ties with DENSE_RANK = 2.',
      'Order by region ASC, rep_name ASC.',
    ],
    examples: [
      {
        input: 'sales_reps(rep_id, rep_name, region, ytd_sales)',
        output: 'East | Dana | 420000\nWest | Kai | 390000\nWest | Priya | 390000',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS sales_reps;
CREATE TABLE sales_reps (
  rep_id INTEGER PRIMARY KEY,
  rep_name TEXT NOT NULL,
  region TEXT NOT NULL,
  ytd_sales INTEGER NOT NULL
);

INSERT INTO sales_reps (rep_id, rep_name, region, ytd_sales) VALUES
  (1, 'Marco', 'East', 500000),
  (2, 'Dana', 'East', 420000),
  (3, 'Liam', 'East', 310000),
  (4, 'Sora', 'West', 460000),
  (5, 'Kai', 'West', 390000),
  (6, 'Priya', 'West', 390000);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: region, rep_name, ytd_sales

`,
    },
    testCases: [
      {
        id: 'tc-sql-second-highest-per-region-1',
        name: 'Rank 2 Reps With Ties',
        stdin: '',
        expectedStdout: 'East|Dana|420000\nWest|Kai|390000\nWest|Priya|390000',
        isHidden: false,
      },
    ],
    hints: ['Compute `DENSE_RANK() OVER (PARTITION BY region ORDER BY ytd_sales DESC) AS rnk` in a CTE and filter `WHERE rnk = 2`.'],
    acceptanceRate: '46.8%',
  },
  {
    id: 'sql-cumulative-spend-pareto',
    title: 'Top Customers Reaching 80% Revenue',
    slug: 'sql-cumulative-spend-pareto',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'Window Functions & CTE',
    tags: ['Window Functions', 'CTE', 'Aggregation'],
    companyTags: ['FinScale', 'QuantLabs', 'DataGrid'],
    description:
      'From `vip_orders`, aggregate `total_spend` (`SUM(amount)`) per `customer_name`, order customers by `total_spend` descending (tie-break `customer_name` ascending), and compute `running_spend` as the cumulative sum of `total_spend`. Return the minimal prefix of top customers needed to reach or exceed `80%` of total revenue (`running_spend - total_spend < 0.8 * grand_total`). Return `customer_name`, `total_spend`, and `running_spend`, ordered by `total_spend` descending, `customer_name` ascending.',
    constraints: [
      'Return columns: customer_name, total_spend, running_spend.',
      'Include the customer whose spend crosses the 80% threshold.',
      'Order by total_spend DESC, customer_name ASC.',
    ],
    examples: [
      {
        input: 'vip_orders(order_id, customer_name, amount)',
        output: 'Alpha Corp | 500 | 500\nBeta LLC | 350 | 850',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS vip_orders;
CREATE TABLE vip_orders (
  order_id INTEGER PRIMARY KEY,
  customer_name TEXT NOT NULL,
  amount INTEGER NOT NULL
);

INSERT INTO vip_orders (order_id, customer_name, amount) VALUES
  (1, 'Alpha Corp', 300),
  (2, 'Alpha Corp', 200),
  (3, 'Beta LLC', 350),
  (4, 'Gamma Inc', 100),
  (5, 'Delta Co', 50);

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: customer_name, total_spend, running_spend

`,
    },
    testCases: [
      {
        id: 'tc-sql-cumulative-spend-pareto-1',
        name: 'Pareto 80% Revenue Prefix',
        stdin: '',
        expectedStdout: 'Alpha Corp|500|500\nBeta LLC|350|850',
        isHidden: false,
      },
    ],
    hints: ['In a second CTE, compute `SUM(total_spend) OVER (ORDER BY total_spend DESC, customer_name ASC) AS running_spend` and `SUM(total_spend) OVER () AS grand_total`.'],
    acceptanceRate: '41.2%',
  },
  {
    id: 'sql-consecutive-login-streaks',
    title: 'Users With 3-Day Consecutive Login Streaks',
    slug: 'sql-consecutive-login-streaks',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'Window Functions & CTE',
    tags: ['Window Functions', 'CTE', 'Distinct'],
    companyTags: ['NexaTech', 'CloudCore', 'QuantLabs'],
    description:
      'From `login_activity`, find all `user_id`s who logged in on at least `3` consecutive calendar days (multiple logins on the same date count as one day). Return distinct `user_id`s ordered by `user_id` ascending.',
    constraints: [
      'Return single column: user_id.',
      'Deduplicate multiple logins on the same user_id and login_date first.',
      'Order by user_id ASC.',
    ],
    examples: [
      {
        input: 'login_activity(event_id, user_id, login_date)',
        output: '101\n103',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS login_activity;
CREATE TABLE login_activity (
  event_id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  login_date TEXT NOT NULL
);

INSERT INTO login_activity (event_id, user_id, login_date) VALUES
  (1, 101, '2025-03-01'),
  (2, 101, '2025-03-01'),
  (3, 101, '2025-03-02'),
  (4, 101, '2025-03-03'),
  (5, 102, '2025-03-01'),
  (6, 102, '2025-03-02'),
  (7, 102, '2025-03-04'),
  (8, 103, '2025-03-10'),
  (9, 103, '2025-03-11'),
  (10, 103, '2025-03-12'),
  (11, 103, '2025-03-13');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return distinct user_id ordered by user_id ASC

`,
    },
    testCases: [
      {
        id: 'tc-sql-consecutive-login-streaks-1',
        name: '3-Day Consecutive Login Users',
        stdin: '',
        expectedStdout: '101\n103',
        isHidden: false,
      },
    ],
    hints: ['Deduplicate `(user_id, login_date)` in a CTE, then check `julianday(login_date) - julianday(LAG(login_date, 2) OVER (PARTITION BY user_id ORDER BY login_date)) = 2`.'],
    acceptanceRate: '39.6%',
  },
  {
    id: 'sql-session-funnel-conversion',
    title: 'Multi-Stage Checkout Funnel Conversion',
    slug: 'sql-session-funnel-conversion',
    difficulty: 'Hard',
    track: 'SQL',
    topicCategory: 'Database',
    level: 'Advanced',
    category: 'CTE & Conditional Aggregation',
    tags: ['CTE', 'CASE Expressions', 'Aggregation'],
    companyTags: ['DataGrid', 'FinScale', 'ApexSystems'],
    description:
      'From `funnel_events`, count distinct `session_id`s per `device_type` that reached the `' + 'cart' + '` stage (`cart_sessions`) and distinct sessions that reached `' + 'purchase' + '` (`purchase_sessions`), along with `conversion_pct` (`ROUND(100.0 * purchase_sessions / cart_sessions, 1)`). Only include device types with `cart_sessions > 0`. Return `device_type`, `cart_sessions`, `purchase_sessions`, and `conversion_pct`, ordered by `conversion_pct` descending, then `device_type` ascending.',
    constraints: [
      'Return columns: device_type, cart_sessions, purchase_sessions, conversion_pct.',
      'Count distinct session_id per stage.',
      'Order by conversion_pct DESC, device_type ASC.',
    ],
    examples: [
      {
        input: 'funnel_events(event_id, session_id, device_type, stage)',
        output: 'Desktop | 3 | 2 | 66.7\nMobile | 4 | 1 | 25',
      },
    ],
    starterTemplates: {
      sql: `DROP TABLE IF EXISTS funnel_events;
CREATE TABLE funnel_events (
  event_id INTEGER PRIMARY KEY,
  session_id TEXT NOT NULL,
  device_type TEXT NOT NULL,
  stage TEXT NOT NULL
);

INSERT INTO funnel_events (event_id, session_id, device_type, stage) VALUES
  (1, 's1', 'Desktop', 'view'),
  (2, 's1', 'Desktop', 'cart'),
  (3, 's1', 'Desktop', 'purchase'),
  (4, 's2', 'Desktop', 'cart'),
  (5, 's3', 'Desktop', 'cart'),
  (6, 's3', 'Desktop', 'purchase'),
  (7, 's4', 'Mobile', 'cart'),
  (8, 's5', 'Mobile', 'cart'),
  (9, 's6', 'Mobile', 'cart'),
  (10, 's7', 'Mobile', 'cart'),
  (11, 's7', 'Mobile', 'purchase'),
  (12, 's8', 'Tablet', 'view');

-- TODO: Write your SQL query below (keep table setup above intact)
-- Return columns: device_type, cart_sessions, purchase_sessions, conversion_pct

`,
    },
    testCases: [
      {
        id: 'tc-sql-session-funnel-conversion-1',
        name: 'Device Checkout Conversion Funnel',
        stdin: '',
        expectedStdout: 'Desktop|3|2|66.7\nMobile|4|1|25',
        isHidden: false,
      },
    ],
    hints: ['Compute `COUNT(DISTINCT CASE WHEN stage = \'cart\' THEN session_id END)` and `COUNT(DISTINCT CASE WHEN stage = \'purchase\' THEN session_id END)` in a CTE, then derive `conversion_pct`.'],
    acceptanceRate: '43.5%',
  },
];
