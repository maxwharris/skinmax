-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  steam_id VARCHAR(255) UNIQUE NOT NULL,
  username VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add balance column if it doesn't exist
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='balance') THEN
        ALTER TABLE users ADD COLUMN balance INTEGER DEFAULT 10000;
    END IF;
END $$;

-- Add Steam profile columns if they don't exist
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='avatar') THEN
        ALTER TABLE users ADD COLUMN avatar VARCHAR(500);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='avatarmedium') THEN
        ALTER TABLE users ADD COLUMN avatarmedium VARCHAR(500);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='avatarfull') THEN
        ALTER TABLE users ADD COLUMN avatarfull VARCHAR(500);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='profileurl') THEN
        ALTER TABLE users ADD COLUMN profileurl VARCHAR(500);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='realname') THEN
        ALTER TABLE users ADD COLUMN realname VARCHAR(255);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='country') THEN
        ALTER TABLE users ADD COLUMN country VARCHAR(10);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='personastate') THEN
        ALTER TABLE users ADD COLUMN personastate INTEGER;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='communityvisibilitystate') THEN
        ALTER TABLE users ADD COLUMN communityvisibilitystate INTEGER;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='profilestate') THEN
        ALTER TABLE users ADD COLUMN profilestate INTEGER;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='lastlogoff') THEN
        ALTER TABLE users ADD COLUMN lastlogoff BIGINT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='steam_profile_raw') THEN
        ALTER TABLE users ADD COLUMN steam_profile_raw JSONB;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='last_steam_update') THEN
        ALTER TABLE users ADD COLUMN last_steam_update TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='steam_trade_url') THEN
        ALTER TABLE users ADD COLUMN steam_trade_url VARCHAR(500);
    END IF;
END $$;

-- Create inventory table
CREATE TABLE IF NOT EXISTS inventory (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  skin_name VARCHAR(255) NOT NULL,
  skin_type VARCHAR(255) NOT NULL,
  rarity VARCHAR(255) NOT NULL,
  price INTEGER NOT NULL,
  image_url VARCHAR(500),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create store_inventory table
CREATE TABLE IF NOT EXISTS store_inventory (
  id SERIAL PRIMARY KEY,
  skin_name VARCHAR(255) NOT NULL,
  skin_type VARCHAR(255) NOT NULL,
  rarity VARCHAR(255) NOT NULL,
  price INTEGER NOT NULL,
  quantity INTEGER DEFAULT 1,
  image_url VARCHAR(500),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create trades table
CREATE TABLE IF NOT EXISTS trades (
  id SERIAL PRIMARY KEY,
  from_user_id INTEGER NOT NULL,
  to_user_id INTEGER NOT NULL,
  skin_id INTEGER NOT NULL,
  trade_type VARCHAR(255) NOT NULL, -- 'store' or 'user'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (from_user_id) REFERENCES users(id),
  FOREIGN KEY (to_user_id) REFERENCES users(id),
  FOREIGN KEY (skin_id) REFERENCES inventory(id)
);

-- Create trade_listings table for the new trading system
CREATE TABLE IF NOT EXISTS trade_listings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  title VARCHAR(255),
  description TEXT,
  status VARCHAR(20) DEFAULT 'active', -- active, completed, cancelled, expired
  total_have_value DECIMAL(10,2) DEFAULT 0,
  total_want_value DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL '30 days'),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create trade_have_items table (items the user is offering)
CREATE TABLE IF NOT EXISTS trade_have_items (
  id SERIAL PRIMARY KEY,
  trade_id INTEGER NOT NULL,
  asset_id VARCHAR(50) NOT NULL, -- Steam asset ID
  item_name VARCHAR(255) NOT NULL,
  price DECIMAL(10,2) DEFAULT 0,
  image_url VARCHAR(500),
  rarity VARCHAR(100),
  wear_condition VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (trade_id) REFERENCES trade_listings(id) ON DELETE CASCADE
);

-- Create trade_want_items table (items the user wants)
CREATE TABLE IF NOT EXISTS trade_want_items (
  id SERIAL PRIMARY KEY,
  trade_id INTEGER NOT NULL,
  item_name VARCHAR(255) NOT NULL,
  price DECIMAL(10,2) DEFAULT 0,
  search_id VARCHAR(100), -- For tracking search-based items
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (trade_id) REFERENCES trade_listings(id) ON DELETE CASCADE
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_trade_listings_user_id ON trade_listings(user_id);
CREATE INDEX IF NOT EXISTS idx_trade_listings_status ON trade_listings(status);
CREATE INDEX IF NOT EXISTS idx_trade_listings_created_at ON trade_listings(created_at);
CREATE INDEX IF NOT EXISTS idx_trade_have_items_trade_id ON trade_have_items(trade_id);
CREATE INDEX IF NOT EXISTS idx_trade_have_items_item_name ON trade_have_items(item_name);
CREATE INDEX IF NOT EXISTS idx_trade_want_items_trade_id ON trade_want_items(trade_id);
CREATE INDEX IF NOT EXISTS idx_trade_want_items_item_name ON trade_want_items(item_name);

-- Create comments table for profiles and trade listings
CREATE TABLE IF NOT EXISTS comments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('profile', 'listing')),
  target_id VARCHAR(50) NOT NULL, -- Can be user steam_id for profiles or listing id
  content TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_deleted BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_comments_target ON comments(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_comments_user_id ON comments(user_id);
CREATE INDEX IF NOT EXISTS idx_comments_created_at ON comments(created_at);

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Drop trigger if it exists and recreate it
DROP TRIGGER IF EXISTS update_trade_listings_updated_at ON trade_listings;
CREATE TRIGGER update_trade_listings_updated_at 
    BEFORE UPDATE ON trade_listings 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add trigger for comments table
DROP TRIGGER IF EXISTS update_comments_updated_at ON comments;
CREATE TRIGGER update_comments_updated_at 
    BEFORE UPDATE ON comments 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
