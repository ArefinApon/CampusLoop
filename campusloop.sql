-- =====================================================================
-- CampusLoop database  (CSE311L)   MySQL / MariaDB (XAMPP)
-- Import in phpMyAdmin: Import tab -> choose this file -> Go.
-- Safe to re-import: it drops and rebuilds everything.
-- Tables follow the ERD: CATEGORY, USER, LISTING, CONVERSATION, MESSAGE
-- All demo accounts use the password: demo123
-- =====================================================================

DROP DATABASE IF EXISTS campusloop;
CREATE DATABASE campusloop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE campusloop;

-- ---------- TABLES ----------

CREATE TABLE category (
  category_id   INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE `user` (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  student_id    VARCHAR(20)  NOT NULL UNIQUE,
  full_name     VARCHAR(100) NOT NULL,
  phone         VARCHAR(20)  NOT NULL,
  password_hash VARCHAR(255) NOT NULL
);

CREATE TABLE listing (
  listing_id          INT AUTO_INCREMENT PRIMARY KEY,
  owner_id            INT NOT NULL,                    -- FK: who posted it (posts)
  category_id         INT NOT NULL,                    -- FK: classified under
  title               VARCHAR(150) NOT NULL,
  description         TEXT,
  photo_url           MEDIUMTEXT,                      -- image link or uploaded photo data
  post_type           ENUM('Sell','Lend','Borrow Request') NOT NULL,
  item_condition      ENUM('Like New','Good','Fair') NULL,
  asked_price         DECIMAL(10,2) NOT NULL DEFAULT 0,
  market_price        DECIMAL(10,2) NULL,
  borrow_period_days  INT NULL,
  availability_status ENUM('Available','Reserved','Unavailable') NOT NULL DEFAULT 'Available',
  return_date         DATE NULL,
  posted_date         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_listing_owner    FOREIGN KEY (owner_id)    REFERENCES `user`(user_id)      ON DELETE CASCADE,
  CONSTRAINT fk_listing_category FOREIGN KEY (category_id) REFERENCES category(category_id) ON DELETE RESTRICT,
  CONSTRAINT chk_asked_price  CHECK (asked_price >= 0),
  CONSTRAINT chk_market_price CHECK (market_price IS NULL OR market_price >= 0),
  CONSTRAINT chk_period       CHECK (borrow_period_days IS NULL OR borrow_period_days > 0)
);

CREATE TABLE conversation (
  conversation_id INT AUTO_INCREMENT PRIMARY KEY,
  listing_id      INT NOT NULL,                        -- FK: about
  user_id         INT NOT NULL,                        -- FK: the user who starts the chat
  started_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_conv_listing FOREIGN KEY (listing_id) REFERENCES listing(listing_id) ON DELETE CASCADE,
  CONSTRAINT fk_conv_user    FOREIGN KEY (user_id)    REFERENCES `user`(user_id)     ON DELETE CASCADE,
  CONSTRAINT uq_conv UNIQUE (listing_id, user_id)      -- one chat per person per listing
);

CREATE TABLE message (
  message_id      INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,                        -- FK: contains
  sender_id       INT NOT NULL,                        -- FK: sends
  message_text    TEXT NOT NULL,
  sent_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_msg_conv   FOREIGN KEY (conversation_id) REFERENCES conversation(conversation_id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_sender FOREIGN KEY (sender_id)       REFERENCES `user`(user_id)                ON DELETE CASCADE
);

-- ---------- SAMPLE DATA ----------

INSERT INTO category (category_id, category_name) VALUES
  (1, 'Textbooks'),
  (2, 'Lab coats & gear'),
  (3, 'Stationery'),
  (4, 'Calculators'),
  (5, 'Electronics & kits'),
  (6, 'Other');

INSERT INTO `user` (user_id, student_id, full_name, phone, password_hash) VALUES
  (1, '2411000101', 'Nusrat Jahan', '01711000101', '$2y$10$iJgsFLFkB//gxwpYboMa2.YZs9AiSTVIQV2teMCB4r6hts5ddECP6'),
  (2, '2411000202', 'Rafi Ahmed', '01811000202', '$2y$10$iJgsFLFkB//gxwpYboMa2.YZs9AiSTVIQV2teMCB4r6hts5ddECP6'),
  (3, '2421000303', 'Tasnim Akter', '01911000303', '$2y$10$iJgsFLFkB//gxwpYboMa2.YZs9AiSTVIQV2teMCB4r6hts5ddECP6'),
  (4, '2421000404', 'Imran Hossain', '01611000404', '$2y$10$iJgsFLFkB//gxwpYboMa2.YZs9AiSTVIQV2teMCB4r6hts5ddECP6'),
  (5, '2431000505', 'Maliha Rahman', '01511000505', '$2y$10$iJgsFLFkB//gxwpYboMa2.YZs9AiSTVIQV2teMCB4r6hts5ddECP6');

INSERT INTO listing (listing_id, owner_id, category_id, title, description, photo_url, post_type, item_condition, asked_price, market_price, borrow_period_days, availability_status, return_date, posted_date) VALUES
  (1, 1, 1, 'Thomas'' Calculus, 14th edition', 'Clean copy with light pencil notes in chapters 1 to 4. Used for MAT120 and MAT121. Hard cover, no torn pages.', NULL, 'Sell', 'Good', 2200, 4800, NULL, 'Available', NULL, NOW() - INTERVAL 24 HOUR),
  (2, 3, 2, 'White lab coat, size M', 'Worn for two semesters and washed. No stains. Chest 38 in, runs slightly long.', NULL, 'Sell', 'Like New', 450, 950, NULL, 'Available', NULL, NOW() - INTERVAL 48 HOUR),
  (3, 4, 4, 'Casio fx-991EX ClassWiz', 'Works perfectly, new battery. Cover included. Allowed in all CSE and EEE exams.', NULL, 'Sell', 'Good', 1800, 2900, NULL, 'Available', NULL, NOW() - INTERVAL 72 HOUR),
  (4, 2, 5, 'Digital multimeter (UNI-T)', 'Good for EEE and CSE labs. Probes included. Please return it the same way you got it.', NULL, 'Lend', 'Good', 0, 1500, 3, 'Available', NULL, NOW() - INTERVAL 24 HOUR),
  (5, 5, 5, 'Arduino Uno starter kit', 'Board, breadboard, LEDs, resistors and jumper wires. 100 BDT fee goes toward replacing lost parts.', NULL, 'Lend', 'Like New', 100, 3200, 7, 'Available', NULL, NOW() - INTERVAL 96 HOUR),
  (6, 3, 3, 'Engineering drawing set', 'Compass, dividers, set squares and a scale ruler in a hard case.', NULL, 'Lend', 'Good', 0, 850, 5, 'Reserved', CURDATE() + INTERVAL 3 DAY, NOW() - INTERVAL 120 HOUR),
  (7, 2, 1, 'Need Database System Concepts for 5 days', 'Preparing for the CSE311 midterm. I can pick it up from the library block and return it on time.', NULL, 'Borrow Request', NULL, 0, NULL, 5, 'Available', CURDATE() + INTERVAL 6 DAY, NOW() - INTERVAL 0 HOUR),
  (8, 4, 2, 'Looking to borrow a lab coat (L) for one week', 'Mine got stained in the chemistry lab. Happy to pay 50 BDT for the week.', NULL, 'Borrow Request', NULL, 50, NULL, 7, 'Available', NULL, NOW() - INTERVAL 24 HOUR),
  (9, 5, 1, 'Digital Logic Design, Mano (5th ed.)', 'Cover is worn but every page is intact. Some highlighted lines.', NULL, 'Sell', 'Fair', 600, 1400, NULL, 'Available', NULL, NOW() - INTERVAL 144 HOUR),
  (10, 2, 3, 'A3 drawing board with T-square', 'Used for one semester of Engineering Drawing. Comes with 4 clips.', NULL, 'Sell', 'Good', 700, 1500, NULL, 'Available', NULL, NOW() - INTERVAL 168 HOUR),
  (11, 1, 4, 'Casio fx-82MS, giving it away', 'Still works, a few scratches on the screen. Free to whoever needs it.', NULL, 'Sell', 'Fair', 0, 900, NULL, 'Available', NULL, NOW() - INTERVAL 72 HOUR),
  (12, 3, 5, 'Breadboard and jumper wire set', 'Sold to a friend. Leaving the post up for reference.', NULL, 'Sell', 'Like New', 250, 550, NULL, 'Unavailable', NULL, NOW() - INTERVAL 216 HOUR),
  (13, 1, 1, 'Operating System Concepts (Silberschatz)', 'Ninth edition. You can keep it for four days, longer if nobody else is waiting.', NULL, 'Lend', 'Good', 0, 3800, 4, 'Available', NULL, NOW() - INTERVAL 96 HOUR);

INSERT INTO conversation (conversation_id, listing_id, user_id, started_at) VALUES
  (1, 1, 2, NOW() - INTERVAL 22 HOUR),
  (2, 2, 1, NOW() - INTERVAL 12 HOUR),
  (3, 4, 5, NOW() - INTERVAL 10 HOUR);

INSERT INTO message (message_id, conversation_id, sender_id, message_text, sent_at) VALUES
  (1, 1, 2, 'Hi! Is the calculus book still available?', NOW() - INTERVAL 21 HOUR),
  (2, 1, 1, 'Yes, it is. I''m free after 2 pm near the CSE building.', NOW() - INTERVAL 20 HOUR),
  (3, 1, 2, 'Great. Can you do 2,000?', NOW() - INTERVAL 19 HOUR),
  (4, 1, 1, 'I can do 2,100 since the notes are already in it.', NOW() - INTERVAL 18 HOUR),
  (5, 1, 2, 'Deal. See you at 2:15 tomorrow!', NOW() - INTERVAL 3 HOUR),
  (6, 2, 1, 'Hi, will the size M fit someone around 5''4"?', NOW() - INTERVAL 11 HOUR),
  (7, 2, 3, 'Yes, it runs a little long. Chest is 38 in.', NOW() - INTERVAL 2 HOUR),
  (8, 3, 5, 'Could I borrow the multimeter on Thursday?', NOW() - INTERVAL 9 HOUR),
  (9, 3, 2, 'Sure. Please return it by Saturday.', NOW() - INTERVAL 8 HOUR);
