const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { Pool } = require('pg');
const session = require('express-session');
const passport = require('passport');
const SteamStrategy = require('passport-steam').Strategy;
const fs = require('fs').promises;
const path = require('path');

// Load environment variables
dotenv.config();

const app = express();

// CORS configuration for frontend communication
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3002'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Set-Cookie']
}));

app.use(express.json());

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'your secret key',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        httpOnly: false,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        sameSite: 'lax'
    }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Database connection with fallback to in-memory storage
let pool = null;
let dbConnected = false;

// In-memory storage for users only (when database is unavailable)
const users = new Map();

// File-based persistence for listings
const LISTINGS_FILE_PATH = path.join(__dirname, 'cache', 'listings_cache.json');

// Direct file operations for listings
async function readListingsFromFile() {
  try {
    await ensureCacheDirectory();
    const listingsData = await fs.readFile(LISTINGS_FILE_PATH, 'utf-8');
    const parsed = JSON.parse(listingsData);
    
    if (parsed.version && parsed.listings) {
      return parsed;
    }
  } catch (error) {
    console.log('⚠️ Could not read listings from file:', error.message);
  }
  
  // Return empty structure if file doesn't exist or is invalid
  return {
    version: "1.0",
    timestamp: Date.now(),
    nextId: 1,
    listings: []
  };
}

// Write listings directly to file
async function writeListingsToFile(listingsData) {
  try {
    await ensureCacheDirectory();
    
    // Update timestamp
    listingsData.timestamp = Date.now();
    
    // Write to temporary file first, then rename (atomic operation)
    const tempPath = LISTINGS_FILE_PATH + '.tmp';
    await fs.writeFile(tempPath, JSON.stringify(listingsData, null, 2));
    await fs.rename(tempPath, LISTINGS_FILE_PATH);
    
    console.log('💾 Saved listings to file:', {
      listings_count: listingsData.listings.length,
      timestamp: new Date(listingsData.timestamp).toISOString()
    });
  } catch (error) {
    console.error('❌ Failed to save listings:', error);
    throw error;
  }
}

// Add new listing to file
async function addListingToFile(newListing) {
  const listingsData = await readListingsFromFile();
  
  // Assign new ID
  newListing.id = listingsData.nextId;
  listingsData.nextId++;
  
  // Add to listings array
  listingsData.listings.push(newListing);
  
  // Save back to file
  await writeListingsToFile(listingsData);
  
  return newListing;
}

// Update existing listing in file
async function updateListingInFile(listingId, updates) {
  const listingsData = await readListingsFromFile();
  
  const listingIndex = listingsData.listings.findIndex(l => l.id === listingId);
  if (listingIndex === -1) {
    throw new Error('Listing not found');
  }
  
  // Apply updates
  listingsData.listings[listingIndex] = {
    ...listingsData.listings[listingIndex],
    ...updates,
    updated_at: new Date().toISOString()
  };
  
  // Save back to file
  await writeListingsToFile(listingsData);
  
  return listingsData.listings[listingIndex];
}

// Try to initialize database connection
async function initializeDatabase() {
  try {
    pool = new Pool({
      user: process.env.DB_USER,
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      password: process.env.DB_PASSWORD,
      port: process.env.DB_PORT,
    });

    // Test the connection
    await pool.query('SELECT NOW()');
    
    // Run setup SQL
    const setupSQL = await fs.readFile(path.join(__dirname, 'db-setup-simple.sql'), 'utf-8');
    await pool.query(setupSQL);
    
    dbConnected = true;
    console.log('✅ Database connected successfully');
  } catch (err) {
    console.warn('⚠️ Database connection failed, using in-memory storage:', err.message);
    dbConnected = false;
    pool = null;
  }
}

passport.serializeUser((user, done) => {
    done(null, user);
});

passport.deserializeUser((obj, done) => {
    done(null, obj);
});

passport.use(new SteamStrategy({
    returnURL: `http://localhost:${process.env.PORT}/auth/steam/return`,
    realm: `http://localhost:${process.env.PORT}/`,
    apiKey: process.env.STEAM_API_KEY
  },
  async (identifier, profile, done) => {
    try {
        const steamId = profile.id;
        const username = profile.displayName;
        
        // Extract all available Steam profile data
        const steamData = {
            steam_id: steamId,
            username: username,
            avatar: profile.photos?.[0]?.value || null,
            avatarmedium: profile.photos?.[1]?.value || null,
            avatarfull: profile.photos?.[2]?.value || null,
            profileurl: profile._json?.profileurl || null,
            realname: profile._json?.realname || null,
            country: profile._json?.loccountrycode || null,
            personastate: profile._json?.personastate || null,
            communityvisibilitystate: profile._json?.communityvisibilitystate || null,
            profilestate: profile._json?.profilestate || null,
            lastlogoff: profile._json?.lastlogoff || null,
            steam_profile_raw: profile._json || {},
            last_steam_update: new Date(),
            created_at: new Date()
        };
        
        if (dbConnected && pool) {
            // Use database storage
            let userResult = await pool.query('SELECT * FROM users WHERE steam_id = $1', [steamId]);
            
            if (userResult.rows.length === 0) {
                console.log('👤 User not found, creating new user with complete Steam profile...');
                userResult = await pool.query(`
                    INSERT INTO users (
                        steam_id, username, avatar, avatarmedium, avatarfull, 
                        profileurl, realname, country, personastate, 
                        communityvisibilitystate, profilestate, lastlogoff, 
                        steam_profile_raw, last_steam_update
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) 
                    RETURNING *`,
                    [
                        steamData.steam_id, steamData.username, steamData.avatar,
                        steamData.avatarmedium, steamData.avatarfull, steamData.profileurl,
                        steamData.realname, steamData.country, steamData.personastate,
                        steamData.communityvisibilitystate, steamData.profilestate,
                        steamData.lastlogoff, JSON.stringify(steamData.steam_profile_raw),
                        steamData.last_steam_update
                    ]
                );
            } else {
                userResult = await pool.query(`
                    UPDATE users SET 
                        username = $2, avatar = $3, avatarmedium = $4, avatarfull = $5,
                        profileurl = $6, realname = $7, country = $8, personastate = $9,
                        communityvisibilitystate = $10, profilestate = $11, lastlogoff = $12,
                        steam_profile_raw = $13, last_steam_update = $14
                    WHERE steam_id = $1 
                    RETURNING *`,
                    [
                        steamData.steam_id, steamData.username, steamData.avatar,
                        steamData.avatarmedium, steamData.avatarfull, steamData.profileurl,
                        steamData.realname, steamData.country, steamData.personastate,
                        steamData.communityvisibilitystate, steamData.profilestate,
                        steamData.lastlogoff, JSON.stringify(steamData.steam_profile_raw),
                        steamData.last_steam_update
                    ]
                );
            }
            
            return done(null, userResult.rows[0]);
        } else {
            // Use in-memory storage
            console.log('👤 Using in-memory storage for Steam login...');
            
            // Add ID for compatibility
            steamData.id = steamData.steam_id;
            
            // Store user in memory
            users.set(steamId, steamData);
            
            console.log('✅ Steam login successful (in-memory):', {
                steam_id: steamId,
                username: username,
                avatar: steamData.avatar
            });
            
            return done(null, steamData);
        }
    } catch (err) {
        console.error('❌ Steam authentication error:', err);
        return done(err);
    }
  }
));

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'Backend server is running' });
});

// Test endpoint to debug routing issues
app.get('/api/test-settings', (req, res) => {
  res.status(200).json({ 
    message: 'Test settings endpoint works',
    authenticated: req.isAuthenticated ? req.isAuthenticated() : false
  });
});

// Debug endpoints
app.get('/api/session-debug', (req, res) => {
  res.json({
    sessionID: req.sessionID,
    session: req.session,
    isAuthenticated: req.isAuthenticated ? req.isAuthenticated() : false,
    user: req.user,
    cookies: req.headers.cookie
  });
});

app.get('/api/auth-status', (req, res) => {
  res.json({
    isAuthenticated: req.isAuthenticated ? req.isAuthenticated() : false,
    user: req.user,
    sessionID: req.sessionID
  });
});

// Steam profile debug endpoint
app.get('/api/steam-profile-debug', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  try {
    const user = req.user;
    const userResult = await pool.query(
      `SELECT steam_id, username, avatar, avatarmedium, avatarfull, profileurl, 
       realname, country, personastate, communityvisibilitystate, profilestate, 
       lastlogoff, steam_profile_raw, last_steam_update, created_at FROM users WHERE id = $1`,
      [user.id]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const userData = userResult.rows[0];
    res.json({
      message: 'Complete Steam profile data',
      user_id: user.id,
      steam_data: {
        steam_id: userData.steam_id,
        username: userData.username,
        avatar: userData.avatar,
        avatarmedium: userData.avatarmedium,
        avatarfull: userData.avatarfull,
        profileurl: userData.profileurl,
        realname: userData.realname,
        country: userData.country,
        personastate: userData.personastate,
        communityvisibilitystate: userData.communityvisibilitystate,
        profilestate: userData.profilestate,
        lastlogoff: userData.lastlogoff,
        last_steam_update: userData.last_steam_update,
        created_at: userData.created_at
      },
      raw_steam_response: userData.steam_profile_raw
    });
  } catch (error) {
    console.error('Error fetching Steam profile debug data:', error);
    res.status(500).json({ message: 'Failed to fetch Steam profile data' });
  }
});

app.get('/api/test-login', async (req, res) => {
  try {
    let userResult = await pool.query('SELECT * FROM users WHERE steam_id = $1', ['test_user_123']);
    if (userResult.rows.length === 0) {
      userResult = await pool.query(
        'INSERT INTO users (steam_id, username) VALUES ($1, $2) RETURNING *',
        ['test_user_123', 'TestUser']
      );
    }
    req.login(userResult.rows[0], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Login failed' });
      }
      res.json({ message: 'Test login successful', user: userResult.rows[0] });
    });
  } catch (error) {
    console.error('Test login error:', error);
    res.status(500).json({ error: 'Test login failed' });
  }
});

app.get('/auth/steam', (req, res, next) => {
  passport.authenticate('steam', { failureRedirect: '/' })(req, res, next);
});

app.get('/auth/steam/return',
  (req, res, next) => {
    next();
  },
  passport.authenticate('steam', { 
    failureRedirect: '/',
    failureMessage: true
  }),
  (req, res) => {

    // Add a small delay to ensure session is saved
    req.session.save((err) => {
      if (err) {
        console.error('❌ Session save error:', err);
      } else {
        console.log('💾 Session saved successfully');
      }
      res.redirect('http://localhost:3000/profile');
    });
  });

app.get('/api/user', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  
  try {
    const user = req.user;
    
    if (dbConnected && pool) {
      // Use database storage
      const invResult = await pool.query(
        `SELECT skin_name, skin_type, rarity, price FROM inventory WHERE user_id = $1`,
        [user.id]
      );
      const userResult = await pool.query(
        `SELECT * FROM users WHERE id = $1`,
        [user.id]
      );
      
      const userData = userResult.rows[0];
      res.json({
        id: userData.id,
        steam_id: userData.steam_id,
        username: userData.username,
        avatar: userData.avatar,
        avatarmedium: userData.avatarmedium,
        avatarfull: userData.avatarfull,
        profileurl: userData.profileurl,
        realname: userData.realname,
        country: userData.country,
        personastate: userData.personastate,
        communityvisibilitystate: userData.communityvisibilitystate,
        profilestate: userData.profilestate,
        lastlogoff: userData.lastlogoff,
        steam_trade_url: userData.steam_trade_url,
        last_steam_update: userData.last_steam_update,
        created_at: userData.created_at,
        inventory: invResult.rows,
        steam_profile_raw: userData.steam_profile_raw
      });
    } else {
      // Use in-memory storage
      res.json({
        id: user.steam_id, // Using steam_id as ID
        steam_id: user.steam_id,
        username: user.username,
        avatar: user.avatar,
        avatarmedium: user.avatarmedium,
        avatarfull: user.avatarfull,
        profileurl: user.profileurl,
        realname: user.realname,
        country: user.country,
        personastate: user.personastate,
        communityvisibilitystate: user.communityvisibilitystate,
        profilestate: user.profilestate,
        lastlogoff: user.lastlogoff,
        steam_trade_url: user.steam_trade_url,
        last_steam_update: user.last_steam_update,
        created_at: user.created_at,
        inventory: [], // Empty inventory - would need database for real data
        steam_profile_raw: user.steam_profile_raw,
        storage_note: 'User data stored in memory - will be lost on server restart'
      });
    }
  } catch (error) {
    console.error('❌ Error fetching user data:', error);
    res.status(500).json({ message: 'Failed to fetch user data' });
  }
});

// User settings endpoints
app.get('/api/user/settings', async (req, res) => {
  console.log('🔍 Settings endpoint hit - Auth status:', req.isAuthenticated());
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated', error: 'AUTHENTICATION_REQUIRED' });
  }

  try {
    const user = req.user;

    if (dbConnected && pool) {
      const userResult = await pool.query(
        `SELECT steam_trade_url, username, avatar, steam_id FROM users WHERE id = $1`,
        [user.id]
      );

      if (userResult.rows.length === 0) {
        return res.status(404).json({ message: 'User not found' });
      }

      const userData = userResult.rows[0];
      res.json({
        success: true,
        settings: {
          steam_trade_url: userData.steam_trade_url,
          username: userData.username,
          avatar: userData.avatar,
          steam_id: userData.steam_id
        }
      });
    } else {
      // Use in-memory storage
      res.json({
        success: true,
        settings: {
          steam_trade_url: user.steam_trade_url || null,
          username: user.username,
          avatar: user.avatar,
          steam_id: user.steam_id
        },
        storage: 'memory'
      });
    }
  } catch (error) {
    console.error('❌ Error fetching user settings:', error);
    res.status(500).json({ message: 'Failed to fetch user settings' });
  }
});

app.put('/api/user/settings', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  try {
    const { steam_trade_url } = req.body;
    const user = req.user;

    // Validate Steam trade URL format if provided
    if (steam_trade_url && steam_trade_url.trim()) {
      const tradeUrlPattern = /^https:\/\/steamcommunity\.com\/tradeoffer\/new\/\?partner=\d+&token=[a-zA-Z0-9_-]+$/;
      if (!tradeUrlPattern.test(steam_trade_url.trim())) {
        return res.status(400).json({ 
          message: 'Invalid Steam trade URL format. Please use the format: https://steamcommunity.com/tradeoffer/new/?partner=XXXXXXXXX&token=XXXXXXXX'
        });
      }
    }

    const cleanTradeUrl = steam_trade_url && steam_trade_url.trim() ? steam_trade_url.trim() : null;

    if (dbConnected && pool) {
      // Update in database
      await pool.query(
        `UPDATE users SET steam_trade_url = $1 WHERE id = $2`,
        [cleanTradeUrl, user.id]
      );

      console.log('✅ User settings updated (database):', {
        user_id: user.id,
        username: user.username,
        steam_trade_url: cleanTradeUrl ? 'SET' : 'REMOVED'
      });

      res.json({
        success: true,
        message: 'Settings updated successfully',
        settings: {
          steam_trade_url: cleanTradeUrl
        },
        storage: 'database'
      });
    } else {
      // Update in memory
      user.steam_trade_url = cleanTradeUrl;
      users.set(user.steam_id, user);

      console.log('✅ User settings updated (memory):', {
        steam_id: user.steam_id,
        username: user.username,
        steam_trade_url: cleanTradeUrl ? 'SET' : 'REMOVED'
      });

      res.json({
        success: true,
        message: 'Settings updated successfully (memory storage)',
        settings: {
          steam_trade_url: cleanTradeUrl
        },
        storage: 'memory'
      });
    }
  } catch (error) {
    console.error('❌ Error updating user settings:', error);
    res.status(500).json({ message: 'Failed to update user settings' });
  }
});

app.get('/api/store', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, skin_name, skin_type, rarity, price, quantity, image_url FROM store_inventory WHERE quantity > 0 ORDER BY price DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching store inventory:', error);
    res.status(500).json({ message: 'Failed to fetch store inventory' });
  }
});

// CSGO Items catalog endpoint for trading system
app.get('/api/items', async (req, res) => {
  try {
    await refreshPrices();
    
    if (!priceCache) {
      return res.status(503).json({ 
        message: 'Price data not available',
        error: 'PRICE_CACHE_UNAVAILABLE'
      });
    }

    const { limit = 1000, offset = 0, search, min_price, max_price, sort = 'price_desc' } = req.query;
    
    // Convert price cache to items array
    let items = Object.entries(priceCache).map(([itemName, priceData]) => {
      // Extract basic price (prefer Steam 24h, fallback to general price)
      const price = priceData.steam?.last_24h || priceData.price || 0;
      
      // Generate a unique item_id based on the item name
      const item_id = Buffer.from(itemName).toString('base64').replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
      
      // Try to determine item type and rarity from name patterns
      let skin_type = 'Weapon Skin';
      let rarity = 'Consumer Grade';
      
      // Determine item type
      if (itemName.includes('Case')) {
        skin_type = 'Container';
      } else if (itemName.includes('Key')) {
        skin_type = 'Key';
      } else if (itemName.includes('Sticker')) {
        skin_type = 'Sticker';
      } else if (itemName.includes('Music Kit')) {
        skin_type = 'Music Kit';
      } else if (itemName.includes('Graffiti')) {
        skin_type = 'Graffiti';
      }
      
      // Determine rarity based on price ranges (rough estimation)
      if (price > 1000) {
        rarity = 'Covert';
      } else if (price > 100) {
        rarity = 'Classified';
      } else if (price > 20) {
        rarity = 'Restricted';
      } else if (price > 5) {
        rarity = 'Mil-Spec Grade';
      } else if (price > 1) {
        rarity = 'Industrial Grade';
      }
      
      // Generate icon URL (Steam community format)
      const iconUrl = `https://steamcommunity-a.akamaihd.net/economy/image/class/730/${item_id}/`;
      
      return {
        item_id: item_id,
        market_hash_name: itemName,
        skin_name: itemName,
        skin_type: skin_type,
        rarity: rarity,
        price: Math.round(price * 100), // Convert to cents
        icon_url: iconUrl,
        steam_price: priceData.steam?.last_24h || null,
        buff_price: priceData.buff163?.starting_at || null,
        volume: priceData.steam?.volume || 0
      };
    });

    // Apply filters
    if (search) {
      const searchTerm = search.toLowerCase();
      items = items.filter(item => 
        item.market_hash_name.toLowerCase().includes(searchTerm)
      );
    }

    if (min_price) {
      const minPriceCents = parseFloat(min_price) * 100;
      items = items.filter(item => item.price >= minPriceCents);
    }

    if (max_price) {
      const maxPriceCents = parseFloat(max_price) * 100;
      items = items.filter(item => item.price <= maxPriceCents);
    }

    // Apply sorting
    switch (sort) {
      case 'price_asc':
        items.sort((a, b) => a.price - b.price);
        break;
      case 'price_desc':
        items.sort((a, b) => b.price - a.price);
        break;
      case 'name_asc':
        items.sort((a, b) => a.market_hash_name.localeCompare(b.market_hash_name));
        break;
      case 'name_desc':
        items.sort((a, b) => b.market_hash_name.localeCompare(a.market_hash_name));
        break;
      default:
        items.sort((a, b) => b.price - a.price);
    }

    // Apply pagination
    const startIndex = parseInt(offset);
    const endIndex = startIndex + parseInt(limit);
    const paginatedItems = items.slice(startIndex, endIndex);

    res.json({
      success: true,
      total: items.length,
      offset: startIndex,
      limit: parseInt(limit),
      items: paginatedItems,
      cache_updated: new Date(priceCacheTime).toISOString()
    });

  } catch (error) {
    console.error('Error fetching CSGO items:', error);
    res.status(500).json({ 
      message: 'Failed to fetch CSGO items',
      error: error.message 
    });
  }
});

// Steam inventory endpoint - moved from Next.js to Express for proper authentication
app.get('/api/steam-inventory', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  const steamId = req.user.steam_id;
  
  try {
    console.log('🔍 Fetching Steam inventory for user:', steamId);
   
    // Steam inventory API endpoint for CS:GO (appid: 730, contextid: 2)
    const inventoryUrl = `https://steamcommunity.com/inventory/${steamId}/730/2`;
    console.log('📡 Steam API URL:', inventoryUrl);

    const response = await fetch(inventoryUrl, {
      headers: {
        'User-Agent': 'SkinMax Trading Platform'
      }
    });

    console.log('📊 Steam API Response Status:', response.status);

    if (!response.ok) {
      if (response.status === 403) {
        console.log('🔒 Steam inventory is private');
        return res.status(403).json({ 
          message: 'Steam inventory is private',
          error: 'PRIVATE_INVENTORY'
        });
      }
      throw new Error(`Steam API returned ${response.status}`);
    }

    const data = await response.json();
    console.log('📦 Raw Steam API Response:', {
      success: data.success,
      assets_count: data.assets ? data.assets.length : 0,
      descriptions_count: data.descriptions ? data.descriptions.length : 0,
      more_items: data.more_items,
      last_assetid: data.last_assetid,
      total_inventory_count: data.total_inventory_count
    });
    
    if (!data.success) {
      console.log('❌ Steam API returned success: false');
      return res.status(400).json({ 
        message: 'Failed to fetch inventory from Steam',
        error: 'STEAM_API_ERROR',
        steam_response: data
      });
    }

    // Parse inventory data
    const assets = data.assets || [];
    const descriptions = data.descriptions || [];
    
    console.log('🔧 Processing inventory data:', {
      raw_assets: assets.length,
      raw_descriptions: descriptions.length
    });
    
    // Create a map of descriptions for quick lookup
    const descriptionMap = {};
    descriptions.forEach(desc => {
      const key = `${desc.classid}_${desc.instanceid}`;
      descriptionMap[key] = desc;
    });

    // Process inventory items
    const processedInventory = assets.map(asset => {
      const key = `${asset.classid}_${asset.instanceid}`;
      const description = descriptionMap[key];
      
      if (!description) {
        console.log('⚠️ No description found for asset:', asset.assetid, 'key:', key);
        return null;
      }

      // Extract item information
      const marketHashName = description.market_hash_name || description.name;
      const iconUrl = description.icon_url;
      const imageUrl = iconUrl ? `https://steamcommunity-a.akamaihd.net/economy/image/${iconUrl}` : null;
      
      // Determine rarity from tags
      let rarity = 'Consumer Grade';
      let skinType = 'Unknown';
      let weapon = 'Unknown';
      
      if (description.tags) {
        // Find rarity tag
        const rarityTag = description.tags.find(tag => tag.category === 'Rarity');
        if (rarityTag) {
          rarity = rarityTag.localized_tag_name || rarityTag.name;
        }
        
        // Find weapon type
        const typeTag = description.tags.find(tag => tag.category === 'Type');
        if (typeTag) {
          skinType = typeTag.localized_tag_name || typeTag.name;
        }
        
        // Find weapon name
        const weaponTag = description.tags.find(tag => tag.category === 'Weapon');
        if (weaponTag) {
          weapon = weaponTag.localized_tag_name || weaponTag.name;
        }
      }

      // Extract wear condition from name
      let wearCondition = null;
      const wearPatterns = [
        'Factory New',
        'Minimal Wear', 
        'Field-Tested',
        'Well-Worn',
        'Battle-Scarred'
      ];
      
      for (const wear of wearPatterns) {
        if (marketHashName.includes(`(${wear})`)) {
          wearCondition = wear;
          break;
        }
      }

      const processedItem = {
        asset_id: asset.assetid,
        class_id: asset.classid,
        instance_id: asset.instanceid,
        skin_name: marketHashName,
        skin_type: skinType,
        weapon: weapon,
        rarity: rarity,
        wear_condition: wearCondition,
        image_url: imageUrl,
        tradable: description.tradable === 1,
        marketable: description.marketable === 1,
        steam_data: {
          description: description,
          asset: asset
        }
      };

      console.log('✅ Processed item:', {
        asset_id: processedItem.asset_id,
        name: processedItem.skin_name,
        tradable: processedItem.tradable,
        marketable: processedItem.marketable
      });

      return processedItem;
    }).filter(item => item !== null);

    console.log('📋 Final processed inventory:', {
      total_processed: processedInventory.length,
      filtered_out: assets.length - processedInventory.length
    });

    // Log some sample items for debugging
    if (processedInventory.length > 0) {
      console.log('🎯 Sample processed items:');
      processedInventory.slice(0, 3).forEach((item, idx) => {
        console.log(`  ${idx + 1}. ${item.skin_name} (${item.asset_id}) - Tradable: ${item.tradable}`);
      });
    }

    res.json({
      success: true,
      count: processedInventory.length,
      inventory: processedInventory,
      steam_id: steamId,
      debug_info: {
        raw_assets_count: assets.length,
        raw_descriptions_count: descriptions.length,
        processed_count: processedInventory.length,
        filtered_out_count: assets.length - processedInventory.length,
        steam_response_success: data.success,
        more_items: data.more_items,
        total_inventory_count: data.total_inventory_count
      }
    });

  } catch (error) {
    console.error('❌ Error fetching Steam inventory:', error);
    
    if (error.message.includes('403')) {
      return res.status(403).json({ 
        message: 'Steam inventory is private or inaccessible',
        error: 'PRIVATE_INVENTORY'
      });
    }
    
    res.status(500).json({ 
      message: 'Failed to fetch Steam inventory',
      error: error.message 
    });
  }
});

app.get('/api/steam-price', async (req, res) => {
  const { name } = req.query;
  if (!name) return res.status(400).json({ error: 'Missing item name' });

  const encodedName = encodeURIComponent(name);
  const url = `https://steamcommunity.com/market/priceoverview/?appid=730&currency=1&market_hash_name=${encodedName}`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (!data || typeof data !== 'object' || data.success !== true) {
      return res.status(404).json({ error: 'Price not found or malformed response', response: data });
    }

    res.json({
      lowest_price: data.lowest_price,
      median_price: data.median_price,
      volume: data.volume
    });
  } catch (err) {
    console.error('Error fetching Steam price:', err);
    res.status(500).json({ error: 'Failed to fetch Steam price' });
  }
});

let priceCache = null;
let priceCacheTime = 0;
const PRICE_TTL = 12 * 60 * 60 * 1000; // 12 hours
const CACHE_FILE_PATH = path.join(__dirname, 'cache', 'prices_cache.json');
const BACKUP_CACHE_PATH = path.join(__dirname, 'cache', 'prices_backup.json');

// Ensure cache directory exists
async function ensureCacheDirectory() {
  const cacheDir = path.join(__dirname, 'cache');
  try {
    await fs.access(cacheDir);
  } catch {
    await fs.mkdir(cacheDir, { recursive: true });
  }
}

// Load price cache from file on startup
async function loadPriceCacheFromFile() {
  try {
    await ensureCacheDirectory();
    const cacheData = await fs.readFile(CACHE_FILE_PATH, 'utf-8');
    const parsed = JSON.parse(cacheData);
    
    if (parsed.timestamp && parsed.data) {
      priceCache = parsed.data;
      priceCacheTime = parsed.timestamp;
      console.log('✅ Loaded price cache from file:', new Date(priceCacheTime).toISOString());
      return true;
    }
  } catch (error) {
    console.log('⚠️ Could not load price cache from file:', error.message);
    
    // Try backup file
    try {
      const backupData = await fs.readFile(BACKUP_CACHE_PATH, 'utf-8');
      const parsed = JSON.parse(backupData);
      if (parsed.timestamp && parsed.data) {
        priceCache = parsed.data;
        priceCacheTime = parsed.timestamp;
        console.log('✅ Loaded price cache from backup file');
        return true;
      }
    } catch (backupError) {
      console.log('⚠️ Could not load backup cache either');
    }
  }
  return false;
}

// Save price cache to file
async function savePriceCacheToFile() {
  try {
    await ensureCacheDirectory();
    
    // Create backup of current cache
    try {
      await fs.access(CACHE_FILE_PATH);
      await fs.copyFile(CACHE_FILE_PATH, BACKUP_CACHE_PATH);
    } catch {
      // No existing cache file to backup
    }
    
    const cacheData = {
      timestamp: priceCacheTime,
      data: priceCache,
      source: 'csgotrader',
      version: 'v6'
    };
    
    await fs.writeFile(CACHE_FILE_PATH, JSON.stringify(cacheData, null, 2));
    console.log('💾 Saved price cache to file');
  } catch (error) {
    console.error('❌ Failed to save price cache:', error);
  }
}

// Refresh bulk price data if stale
async function refreshPrices() {
  const needsUpdate = !priceCache || Date.now() - priceCacheTime > PRICE_TTL;
  
  if (needsUpdate) {
    console.log('🔄 Fetching fresh price data from CSGOTrader...');
    try {
      const resp = await fetch('https://prices.csgotrader.app/latest/prices_v6.json', {
        headers: {
          'User-Agent': 'SkinMax Trading Platform'
        }
      });
      
      if (!resp.ok) {
        throw new Error(`Failed bulk price fetch: ${resp.status} ${resp.statusText}`);
      }
      
      const data = await resp.json();
      
      // Validate data structure
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid price data received');
      }
      
      priceCache = data;
      priceCacheTime = Date.now();
      
      // Save to file for persistence
      await savePriceCacheToFile();
      
      console.log(`✅ Updated price cache with ${Object.keys(data).length} items`);
    } catch (error) {
      console.error('❌ Failed to fetch fresh prices:', error.message);
      
      // If we have no cache at all, try to load from file
      if (!priceCache) {
        console.log('🔄 Attempting to load cached prices from file...');
        await loadPriceCacheFromFile();
      }
      
      // If still no cache, throw error
      if (!priceCache) {
        throw new Error('No price data available and failed to fetch fresh data');
      }
    }
  }
}

// Enhanced pricing API endpoints

// Force price update
app.get('/api/prices/update', async (req, res) => {
  try {
    // Force refresh by clearing cache time
    priceCacheTime = 0;
    await refreshPrices();
    res.json({ 
      success: true,
      updated: new Date(priceCacheTime).toISOString(),
      total: Object.keys(priceCache || {}).length,
      source: 'csgotrader'
    });
  } catch (e) {
    console.error('Forced price update failed:', e);
    res.status(502).json({ error: e.message });
  }
});

// Get cache status
app.get('/api/prices/status', async (req, res) => {
  const cacheAge = priceCache ? Date.now() - priceCacheTime : null;
  const isStale = cacheAge ? cacheAge > PRICE_TTL : true;
  
  res.json({
    cached: !!priceCache,
    total_items: priceCache ? Object.keys(priceCache).length : 0,
    last_updated: priceCacheTime ? new Date(priceCacheTime).toISOString() : null,
    cache_age_hours: cacheAge ? Math.round(cacheAge / (1000 * 60 * 60) * 100) / 100 : null,
    is_stale: isStale,
    ttl_hours: PRICE_TTL / (1000 * 60 * 60),
    source: 'csgotrader'
  });
});

// Get specific item price with enhanced data and analytics
app.get('/api/prices/item/:name', async (req, res) => {
  const { name } = req.params;
  if (!name) return res.status(400).json({ error: 'Missing item name' });
  
  try {
    await refreshPrices();
    const info = priceCache[name];
    
    if (!info) {
      return res.status(404).json({ 
        error: 'Price not found',
        item_name: name,
        suggestion: 'Check item name spelling or try searching'
      });
    }

    // Calculate price trends and analytics
    const steam24h = info.steam?.last_24h || 0;
    const steam7d = info.steam?.last_7d || 0;
    const steam30d = info.steam?.last_30d || 0;
    const steam90d = info.steam?.last_90d || 0;

    // Calculate price changes
    const change24h = steam7d > 0 ? ((steam24h - steam7d) / steam7d * 100) : 0;
    const change7d = steam30d > 0 ? ((steam7d - steam30d) / steam30d * 100) : 0;
    const change30d = steam90d > 0 ? ((steam30d - steam90d) / steam90d * 100) : 0;

    // Determine trend direction
    let trend = 'stable';
    if (Math.abs(change24h) > 5) {
      trend = change24h > 0 ? 'rising' : 'falling';
    }

    // Calculate volatility (coefficient of variation)
    const prices = [steam24h, steam7d, steam30d, steam90d].filter(p => p > 0);
    let volatility = 'low';
    if (prices.length >= 3) {
      const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
      const variance = prices.reduce((sum, price) => sum + Math.pow(price - avg, 2), 0) / prices.length;
      const stdDev = Math.sqrt(variance);
      const cv = (stdDev / avg) * 100;
      
      if (cv > 20) volatility = 'high';
      else if (cv > 10) volatility = 'medium';
    }

    // Find best platform to buy/sell
    const platformPrices = [
      { platform: 'Steam', price: steam24h, type: 'market' },
      { platform: 'Buff163', price: info.buff163?.starting_at || 0, type: 'marketplace' },
      { platform: 'CSMoney', price: info.csmoney?.price || 0, type: 'instant' },
      { platform: 'Skinport', price: info.skinport?.starting_at || 0, type: 'marketplace' }
    ].filter(p => p.price > 0).sort((a, b) => a.price - b.price);

    const bestBuy = platformPrices[0] || null;
    const bestSell = platformPrices[platformPrices.length - 1] || null;

    // CSGOTrader API provides rich price data
    res.json({
      item_name: name,
      steam: {
        last_24h: steam24h,
        last_7d: steam7d,
        last_30d: steam30d,
        last_90d: steam90d,
        volume: info.steam?.volume || 0
      },
      buff163: {
        starting_at: info.buff163?.starting_at || null,
        highest_order: info.buff163?.highest_order || null
      },
      csmoney: {
        price: info.csmoney?.price || null
      },
      skinport: {
        suggested_price: info.skinport?.suggested_price || null,
        starting_at: info.skinport?.starting_at || null
      },
      // Price analytics
      analytics: {
        trend: trend,
        volatility: volatility,
        change_24h: Math.round(change24h * 100) / 100,
        change_7d: Math.round(change7d * 100) / 100,
        change_30d: Math.round(change30d * 100) / 100,
        best_buy_platform: bestBuy,
        best_sell_platform: bestSell,
        price_spread: bestSell && bestBuy ? Math.round((bestSell.price - bestBuy.price) * 100) / 100 : 0
      },
      // Fallback to simple price if detailed data not available
      price: info.price || steam24h || null,
      currency: 'USD',
      last_updated: new Date(priceCacheTime).toISOString()
    });
  } catch (error) {
    console.error('Error fetching item price:', error);
    res.status(500).json({ error: 'Failed to fetch item price' });
  }
});

// Search items by name
app.get('/api/prices/search', async (req, res) => {
  const { q, limit = 50 } = req.query;
  if (!q || q.length < 2) {
    return res.status(400).json({ error: 'Search query must be at least 2 characters' });
  }

  try {
    await refreshPrices();
    
    const searchTerm = q.toLowerCase();
    const results = [];
    
    for (const [itemName, priceData] of Object.entries(priceCache || {})) {
      if (itemName.toLowerCase().includes(searchTerm)) {
        results.push({
          name: itemName,
          price: priceData.price || priceData.steam?.last_24h || null,
          steam_price: priceData.steam?.last_24h || null,
          buff_price: priceData.buff163?.starting_at || null
        });
        
        if (results.length >= parseInt(limit)) break;
      }
    }
    
    // Sort by price descending
    results.sort((a, b) => (b.price || 0) - (a.price || 0));
    
    res.json({
      query: q,
      total_results: results.length,
      results: results
    });
  } catch (error) {
    console.error('Error searching items:', error);
    res.status(500).json({ error: 'Failed to search items' });
  }
});

// Legacy endpoints for backward compatibility
app.get('/api/bulk-prices-update', async (req, res) => {
  try {
    await refreshPrices();
    res.json({ updated: priceCacheTime, total: Object.keys(priceCache || {}).length });
  } catch (e) {
    console.error('Bulk price update failed:', e);
    res.status(502).json({ error: e.message });
  }
});

app.get('/api/item-price', async (req, res) => {
  const { name } = req.query;
  if (!name) return res.status(400).json({ error: 'Missing name' });
  
  try {
    await refreshPrices();
    const info = priceCache[name];
    if (!info) return res.status(404).json({ error: 'Price not found' });
    
    // Return simplified format for backward compatibility
    res.json({ 
      price: info.price || info.steam?.last_24h || 0,
      median: info.steam?.last_7d || info.price || 0,
      volume: info.steam?.volume || 0
    });
  } catch (error) {
    console.error('Error fetching item price:', error);
    res.status(500).json({ error: 'Failed to fetch item price' });
  }
});


// Trade submission endpoint - File-first storage with database fallback
app.post('/api/trades', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  try {
    const { haveItems, wantItems, title, description } = req.body;
    const userId = req.user.id || req.user.steam_id;

    if (!haveItems || !Array.isArray(haveItems) || haveItems.length === 0) {
      return res.status(400).json({ message: 'HAVE items are required' });
    }

    if (!wantItems || !Array.isArray(wantItems) || wantItems.length === 0) {
      return res.status(400).json({ message: 'WANT items are required' });
    }

    // Calculate total values
    const totalHaveValue = haveItems.reduce((sum, item) => sum + (item.price || 0), 0);
    const totalWantValue = wantItems.reduce((sum, item) => sum + (item.price || 0), 0);

    if (dbConnected && pool) {
      // Use database storage
      const listingResult = await pool.query(`
        INSERT INTO trade_listings (user_id, title, description, total_have_value, total_want_value)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, created_at
      `, [
        userId,
        title || `Trade by ${req.user.username}`,
        description || '',
        totalHaveValue,
        totalWantValue
      ]);

      const tradeId = listingResult.rows[0].id;

      // Insert HAVE items
      for (const item of haveItems) {
        await pool.query(`
          INSERT INTO trade_have_items (trade_id, asset_id, item_name, price, image_url, rarity, wear_condition)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [
          tradeId,
          item.asset_id,
          item.name,
          item.price || 0,
          item.image_url || null,
          item.rarity || null,
          item.wear_condition || null
        ]);
      }

      // Insert WANT items
      for (const item of wantItems) {
        await pool.query(`
          INSERT INTO trade_want_items (trade_id, item_name, price, search_id)
          VALUES ($1, $2, $3, $4)
        `, [
          tradeId,
          item.name,
          item.price || 0,
          item.search_id || null
        ]);
      }

      console.log('✅ Trade listing created (database):', {
        trade_id: tradeId,
        user_id: userId,
        username: req.user.username,
        have_count: haveItems.length,
        want_count: wantItems.length,
        total_have_value: totalHaveValue,
        total_want_value: totalWantValue
      });

      res.json({
        success: true,
        message: 'Trade listing created successfully',
        trade_id: tradeId,
        have_count: haveItems.length,
        want_count: wantItems.length,
        total_have_value: totalHaveValue,
        total_want_value: totalWantValue,
        created_at: listingResult.rows[0].created_at,
        storage: 'database'
      });
    } else {
      // Use file-first storage
      const createdAt = new Date().toISOString();

      // Process HAVE items
      const processedHaveItems = haveItems.map(item => ({
        asset_id: item.asset_id,
        item_name: item.name,
        price: item.price || 0,
        image_url: item.image_url || null,
        rarity: item.rarity || null,
        wear_condition: item.wear_condition || null
      }));

      // Process WANT items
      const processedWantItems = wantItems.map(item => ({
        item_name: item.name,
        price: item.price || 0,
        search_id: item.search_id || null
      }));

      // Create new listing object
      const newListing = {
        user_id: userId,
        username: req.user.username,
        avatar: req.user.avatar || null,
        steam_id: req.user.steam_id,
        title: title || `Trade by ${req.user.username}`,
        description: description || '',
        status: 'active',
        total_have_value: totalHaveValue,
        total_want_value: totalWantValue,
        have_count: haveItems.length,
        want_count: wantItems.length,
        have_items: processedHaveItems,
        want_items: processedWantItems,
        created_at: createdAt,
        updated_at: createdAt
      };

      // Add to file (this assigns the ID)
      const savedListing = await addListingToFile(newListing);

      console.log('✅ Trade listing created (file storage):', {
        trade_id: savedListing.id,
        user_id: userId,
        username: req.user.username,
        have_count: haveItems.length,
        want_count: wantItems.length,
        total_have_value: totalHaveValue,
        total_want_value: totalWantValue
      });

      res.json({
        success: true,
        message: 'Trade listing created successfully',
        trade_id: savedListing.id,
        have_count: haveItems.length,
        want_count: wantItems.length,
        total_have_value: totalHaveValue,
        total_want_value: totalWantValue,
        created_at: createdAt,
        storage: 'file'
      });
    }

  } catch (error) {
    console.error('❌ Error creating trade listing:', error);
    res.status(500).json({ 
      message: 'Failed to create trade listing',
      error: error.message 
    });
  }
});

// Get all trade listings with filtering and search - File-first storage with database fallback
app.get('/api/listings', async (req, res) => {
  try {
    const {
      search,
      min_value,
      max_value,
      status = 'active',
      sort = 'newest',
      limit = 20,
      offset = 0,
      user_id
    } = req.query;

    if (dbConnected && pool) {
      // Use database storage
      let query = `
        SELECT 
          tl.*,
          u.username,
          u.avatar,
          u.steam_id,
          COUNT(thi.id) as have_count,
          COUNT(twi.id) as want_count
        FROM trade_listings tl
        JOIN users u ON tl.user_id = u.id
        LEFT JOIN trade_have_items thi ON tl.id = thi.trade_id
        LEFT JOIN trade_want_items twi ON tl.id = twi.trade_id
        WHERE tl.status = $1
      `;
      
      const params = [status];
      let paramCount = 1;

      // Add filters
      if (user_id) {
        paramCount++;
        query += ` AND tl.user_id = $${paramCount}`;
        params.push(user_id);
      }

      if (min_value) {
        paramCount++;
        query += ` AND (tl.total_have_value >= $${paramCount} OR tl.total_want_value >= $${paramCount})`;
        params.push(parseFloat(min_value));
      }

      if (max_value) {
        paramCount++;
        query += ` AND (tl.total_have_value <= $${paramCount} OR tl.total_want_value <= $${paramCount})`;
        params.push(parseFloat(max_value));
      }

      // Add search functionality
      if (search) {
        paramCount++;
        query += ` AND (
          tl.title ILIKE $${paramCount} OR 
          tl.description ILIKE $${paramCount} OR
          EXISTS (
            SELECT 1 FROM trade_have_items thi2 
            WHERE thi2.trade_id = tl.id AND thi2.item_name ILIKE $${paramCount}
          ) OR
          EXISTS (
            SELECT 1 FROM trade_want_items twi2 
            WHERE twi2.trade_id = tl.id AND twi2.item_name ILIKE $${paramCount}
          )
        )`;
        params.push(`%${search}%`);
      }

      query += ` GROUP BY tl.id, u.username, u.avatar, u.steam_id`;

      // Add sorting
      switch (sort) {
        case 'newest':
          query += ` ORDER BY tl.created_at DESC`;
          break;
        case 'oldest':
          query += ` ORDER BY tl.created_at ASC`;
          break;
        case 'highest_value':
          query += ` ORDER BY (tl.total_have_value + tl.total_want_value) DESC`;
          break;
        case 'lowest_value':
          query += ` ORDER BY (tl.total_have_value + tl.total_want_value) ASC`;
          break;
        default:
          query += ` ORDER BY tl.created_at DESC`;
      }

      // Add pagination
      paramCount++;
      query += ` LIMIT $${paramCount}`;
      params.push(parseInt(limit));
      
      paramCount++;
      query += ` OFFSET $${paramCount}`;
      params.push(parseInt(offset));

      const result = await pool.query(query, params);

      // Get items for each listing
      const listingsWithItems = await Promise.all(result.rows.map(async (listing) => {
        // Get HAVE items
        const haveItemsResult = await pool.query(`
          SELECT * FROM trade_have_items WHERE trade_id = $1 ORDER BY price DESC
        `, [listing.id]);

        // Get WANT items  
        const wantItemsResult = await pool.query(`
          SELECT * FROM trade_want_items WHERE trade_id = $1 ORDER BY price DESC
        `, [listing.id]);

        return {
          ...listing,
          have_items: haveItemsResult.rows,
          want_items: wantItemsResult.rows
        };
      }));

      // Get total count for pagination
      let countQuery = `
        SELECT COUNT(DISTINCT tl.id) as total
        FROM trade_listings tl
        JOIN users u ON tl.user_id = u.id
        WHERE tl.status = $1
      `;
      const countParams = [status];
      let countParamCount = 1;

      if (user_id) {
        countParamCount++;
        countQuery += ` AND tl.user_id = $${countParamCount}`;
        countParams.push(user_id);
      }

      if (search) {
        countParamCount++;
        countQuery += ` AND (
          tl.title ILIKE $${countParamCount} OR 
          tl.description ILIKE $${countParamCount} OR
          EXISTS (
            SELECT 1 FROM trade_have_items thi 
            WHERE thi.trade_id = tl.id AND thi.item_name ILIKE $${countParamCount}
          ) OR
          EXISTS (
            SELECT 1 FROM trade_want_items twi 
            WHERE twi.trade_id = tl.id AND twi.item_name ILIKE $${countParamCount}
          )
        )`;
        countParams.push(`%${search}%`);
      }

      const countResult = await pool.query(countQuery, countParams);

      res.json({
        success: true,
        listings: listingsWithItems,
        total: parseInt(countResult.rows[0].total),
        offset: parseInt(offset),
        limit: parseInt(limit),
        filters: {
          search,
          min_value,
          max_value,
          status,
          sort,
          user_id
        },
        storage: 'database'
      });
    } else {
      // Use file-first storage
      const listingsData = await readListingsFromFile();
      let listings = [...listingsData.listings];

      // Apply filters
      if (status) {
        listings = listings.filter(listing => listing.status === status);
      }

      if (user_id) {
        listings = listings.filter(listing => listing.user_id === user_id);
      }

      if (min_value) {
        const minVal = parseFloat(min_value);
        listings = listings.filter(listing => 
          listing.total_have_value >= minVal || listing.total_want_value >= minVal
        );
      }

      if (max_value) {
        const maxVal = parseFloat(max_value);
        listings = listings.filter(listing => 
          listing.total_have_value <= maxVal || listing.total_want_value <= maxVal
        );
      }

      if (search) {
        const searchTerm = search.toLowerCase();
        listings = listings.filter(listing => {
          // Search in title and description
          const titleMatch = listing.title?.toLowerCase().includes(searchTerm);
          const descMatch = listing.description?.toLowerCase().includes(searchTerm);
          
          // Search in have items
          const haveMatch = listing.have_items?.some(item => 
            item.item_name?.toLowerCase().includes(searchTerm)
          );
          
          // Search in want items
          const wantMatch = listing.want_items?.some(item => 
            item.item_name?.toLowerCase().includes(searchTerm)
          );
          
          return titleMatch || descMatch || haveMatch || wantMatch;
        });
      }

      // Apply sorting
      switch (sort) {
        case 'newest':
          listings.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
          break;
        case 'oldest':
          listings.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
          break;
        case 'highest_value':
          listings.sort((a, b) => 
            (b.total_have_value + b.total_want_value) - (a.total_have_value + a.total_want_value)
          );
          break;
        case 'lowest_value':
          listings.sort((a, b) => 
            (a.total_have_value + a.total_want_value) - (b.total_have_value + b.total_want_value)
          );
          break;
        default:
          listings.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      }

      // Apply pagination
      const total = listings.length;
      const startIndex = parseInt(offset);
      const endIndex = startIndex + parseInt(limit);
      const paginatedListings = listings.slice(startIndex, endIndex);

      console.log('✅ Fetched listings from file:', {
        total_listings: total,
        returned_listings: paginatedListings.length,
        filters: { search, min_value, max_value, status, sort, user_id }
      });

      res.json({
        success: true,
        listings: paginatedListings,
        total: total,
        offset: parseInt(offset),
        limit: parseInt(limit),
        filters: {
          search,
          min_value,
          max_value,
          status,
          sort,
          user_id
        },
        storage: 'file',
        message: total === 0 ? 'No trade listings available. Create your first listing to get started!' : undefined
      });
    }

  } catch (error) {
    console.error('❌ Error fetching listings:', error);
    res.status(500).json({ 
      message: 'Failed to fetch listings',
      error: error.message 
    });
  }
});

// Get specific listing details
app.get('/api/listings/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (dbConnected && pool) {
      // Use database storage
      const listingResult = await pool.query(`
        SELECT 
          tl.*,
          u.username,
          u.avatar,
          u.avatarfull,
          u.steam_id,
          u.profileurl,
          u.steam_trade_url
        FROM trade_listings tl
        JOIN users u ON tl.user_id = u.id
        WHERE tl.id = $1
      `, [id]);

      if (listingResult.rows.length === 0) {
        return res.status(404).json({ message: 'Listing not found' });
      }

      const listing = listingResult.rows[0];

      // Get HAVE items
      const haveItemsResult = await pool.query(`
        SELECT * FROM trade_have_items WHERE trade_id = $1 ORDER BY created_at
      `, [id]);

      // Get WANT items
      const wantItemsResult = await pool.query(`
        SELECT * FROM trade_want_items WHERE trade_id = $1 ORDER BY created_at
      `, [id]);

      res.json({
        success: true,
        listing: {
          ...listing,
          have_items: haveItemsResult.rows,
          want_items: wantItemsResult.rows
        }
      });
    } else {
      // Use file storage
      const listingsData = await readListingsFromFile();
      const listing = listingsData.listings.find(l => l.id === parseInt(id));

      if (!listing) {
        return res.status(404).json({ message: 'Listing not found' });
      }

      res.json({
        success: true,
        listing: listing,
        storage: 'file'
      });
    }

  } catch (error) {
    console.error('Error fetching listing details:', error);
    res.status(500).json({ 
      message: 'Failed to fetch listing details',
      error: error.message 
    });
  }
});

// Get user's own listings - Works with both database and in-memory storage
app.get('/api/listings/user/me', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  try {
    const userId = req.user.id || req.user.steam_id;
    const { status, limit = 10, offset = 0 } = req.query;

    if (dbConnected && pool) {
      // Use database storage
      let query = `
        SELECT 
          tl.*,
          COUNT(thi.id) as have_count,
          COUNT(twi.id) as want_count
        FROM trade_listings tl
        LEFT JOIN trade_have_items thi ON tl.id = thi.trade_id
        LEFT JOIN trade_want_items twi ON tl.id = twi.trade_id
        WHERE tl.user_id = $1
      `;
      
      const params = [userId];
      let paramCount = 1;

      if (status) {
        paramCount++;
        query += ` AND tl.status = $${paramCount}`;
        params.push(status);
      }

      query += ` GROUP BY tl.id ORDER BY tl.created_at DESC`;
      
      paramCount++;
      query += ` LIMIT $${paramCount}`;
      params.push(parseInt(limit));
      
      paramCount++;
      query += ` OFFSET $${paramCount}`;
      params.push(parseInt(offset));

      const result = await pool.query(query, params);

      res.json({
        success: true,
        listings: result.rows,
        user_id: userId,
        storage: 'database'
      });
    } else {
      // Use in-memory storage
      let userListings = Array.from(tradeListings.values()).filter(listing => 
        listing.user_id === userId
      );

      // Apply status filter
      if (status) {
        userListings = userListings.filter(listing => listing.status === status);
      }

      // Add counts and items for have/want items
      userListings = userListings.map(listing => {
        const haveItems = tradeHaveItems.get(listing.id) || [];
        const wantItems = tradeWantItems.get(listing.id) || [];
        
        return {
          ...listing,
          have_count: haveItems.length,
          want_count: wantItems.length
        };
      });

      // Apply sorting (newest first)
      userListings.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      // Apply pagination
      const startIndex = parseInt(offset);
      const endIndex = startIndex + parseInt(limit);
      const paginatedListings = userListings.slice(startIndex, endIndex);

      console.log('✅ Fetched user listings (in-memory):', {
        user_id: userId,
        username: req.user.username,
        total_listings: userListings.length,
        returned_listings: paginatedListings.length,
        status_filter: status || 'all'
      });

      res.json({
        success: true,
        listings: paginatedListings,
        total: userListings.length,
        user_id: userId,
        storage: 'memory',
        message: userListings.length === 0 ? 'No trade listings found. Create your first listing to get started!' : undefined
      });
    }

  } catch (error) {
    console.error('❌ Error fetching user listings:', error);
    res.status(500).json({ 
      message: 'Failed to fetch user listings',
      error: error.message 
    });
  }
});

// Update listing status
app.put('/api/listings/:id/status', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  try {
    const { id } = req.params;
    const { status } = req.body;
    const userId = req.user.id;

    if (!['active', 'completed', 'cancelled', 'expired'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    // Verify user owns the listing
    const ownerCheck = await pool.query(
      'SELECT user_id FROM trade_listings WHERE id = $1',
      [id]
    );

    if (ownerCheck.rows.length === 0) {
      return res.status(404).json({ message: 'Listing not found' });
    }

    if (ownerCheck.rows[0].user_id !== userId) {
      return res.status(403).json({ message: 'Not authorized to modify this listing' });
    }

    // Update status
    await pool.query(
      'UPDATE trade_listings SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [status, id]
    );

    res.json({
      success: true,
      message: 'Listing status updated',
      listing_id: id,
      new_status: status
    });

  } catch (error) {
    console.error('Error updating listing status:', error);
    res.status(500).json({ 
      message: 'Failed to update listing status',
      error: error.message 
    });
  }
});

// Comments API endpoints

// Get comments for a profile or listing
app.get('/api/comments/:targetType/:targetId', async (req, res) => {
  try {
    const { targetType, targetId } = req.params;
    const { limit = 20, offset = 0 } = req.query;

    if (!['profile', 'listing'].includes(targetType)) {
      return res.status(400).json({ message: 'Invalid target type' });
    }

    if (dbConnected && pool) {
      const result = await pool.query(`
        SELECT 
          c.id,
          c.content,
          c.created_at,
          c.updated_at,
          c.is_deleted,
          u.username,
          u.avatar,
          u.steam_id
        FROM comments c
        JOIN users u ON c.user_id = u.id
        WHERE c.target_type = $1 AND c.target_id = $2 AND c.is_deleted = FALSE
        ORDER BY c.created_at DESC
        LIMIT $3 OFFSET $4
      `, [targetType, targetId, parseInt(limit), parseInt(offset)]);

      // Get total count
      const countResult = await pool.query(`
        SELECT COUNT(*) as total
        FROM comments
        WHERE target_type = $1 AND target_id = $2 AND is_deleted = FALSE
      `, [targetType, targetId]);

      res.json({
        success: true,
        comments: result.rows,
        total: parseInt(countResult.rows[0].total),
        offset: parseInt(offset),
        limit: parseInt(limit)
      });
    } else {
      // File-based storage fallback (simplified)
      res.json({
        success: true,
        comments: [],
        total: 0,
        message: 'Comments require database connection',
        storage: 'file'
      });
    }
  } catch (error) {
    console.error('Error fetching comments:', error);
    res.status(500).json({ message: 'Failed to fetch comments' });
  }
});

// Create a new comment
app.post('/api/comments', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  try {
    const { targetType, targetId, content } = req.body;
    const userId = req.user.id;

    if (!['profile', 'listing'].includes(targetType)) {
      return res.status(400).json({ message: 'Invalid target type' });
    }

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ message: 'Comment content is required' });
    }

    if (content.trim().length > 1000) {
      return res.status(400).json({ message: 'Comment is too long (max 1000 characters)' });
    }

    // Prevent users from commenting on their own profiles
    if (targetType === 'profile' && targetId === req.user.steam_id) {
      return res.status(400).json({ message: 'Cannot comment on your own profile' });
    }

    if (dbConnected && pool) {
      const result = await pool.query(`
        INSERT INTO comments (user_id, target_type, target_id, content)
        VALUES ($1, $2, $3, $4)
        RETURNING id, created_at
      `, [userId, targetType, targetId, content.trim()]);

      // Get the created comment with user info
      const commentResult = await pool.query(`
        SELECT 
          c.id,
          c.content,
          c.created_at,
          c.updated_at,
          u.username,
          u.avatar,
          u.steam_id
        FROM comments c
        JOIN users u ON c.user_id = u.id
        WHERE c.id = $1
      `, [result.rows[0].id]);

      console.log('✅ Comment created:', {
        comment_id: result.rows[0].id,
        user: req.user.username,
        target_type: targetType,
        target_id: targetId
      });

      res.json({
        success: true,
        message: 'Comment created successfully',
        comment: commentResult.rows[0]
      });
    } else {
      res.status(503).json({ 
        message: 'Comments require database connection',
        storage: 'file'
      });
    }
  } catch (error) {
    console.error('Error creating comment:', error);
    res.status(500).json({ message: 'Failed to create comment' });
  }
});

// Edit a comment
app.put('/api/comments/:id', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  try {
    const { id } = req.params;
    const { content } = req.body;
    const userId = req.user.id;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ message: 'Comment content is required' });
    }

    if (content.trim().length > 1000) {
      return res.status(400).json({ message: 'Comment is too long (max 1000 characters)' });
    }

    if (dbConnected && pool) {
      // Check if user owns the comment
      const ownerCheck = await pool.query(
        'SELECT user_id FROM comments WHERE id = $1 AND is_deleted = FALSE',
        [id]
      );

      if (ownerCheck.rows.length === 0) {
        return res.status(404).json({ message: 'Comment not found' });
      }

      if (ownerCheck.rows[0].user_id !== userId) {
        return res.status(403).json({ message: 'Not authorized to edit this comment' });
      }

      // Update comment
      await pool.query(
        'UPDATE comments SET content = $1 WHERE id = $2',
        [content.trim(), id]
      );

      res.json({
        success: true,
        message: 'Comment updated successfully'
      });
    } else {
      res.status(503).json({ 
        message: 'Comments require database connection',
        storage: 'file'
      });
    }
  } catch (error) {
    console.error('Error updating comment:', error);
    res.status(500).json({ message: 'Failed to update comment' });
  }
});

// Delete a comment
app.delete('/api/comments/:id', async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Not authenticated' });
  }

  try {
    const { id } = req.params;
    const userId = req.user.id;

    if (dbConnected && pool) {
      // Check if user owns the comment
      const ownerCheck = await pool.query(
        'SELECT user_id FROM comments WHERE id = $1 AND is_deleted = FALSE',
        [id]
      );

      if (ownerCheck.rows.length === 0) {
        return res.status(404).json({ message: 'Comment not found' });
      }

      if (ownerCheck.rows[0].user_id !== userId) {
        return res.status(403).json({ message: 'Not authorized to delete this comment' });
      }

      // Soft delete comment
      await pool.query(
        'UPDATE comments SET is_deleted = TRUE WHERE id = $1',
        [id]
      );

      res.json({
        success: true,
        message: 'Comment deleted successfully'
      });
    } else {
      res.status(503).json({ 
        message: 'Comments require database connection',
        storage: 'file'
      });
    }
  } catch (error) {
    console.error('Error deleting comment:', error);
    res.status(500).json({ message: 'Failed to delete comment' });
  }
});

app.get('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      console.error('Logout error:', err);
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.redirect('http://localhost:3000/');
  });
});

// Initialize price cache on startup
async function initializePriceCache() {
  console.log('🔄 Initializing price cache...');
  try {
    // Try to load from file first
    const loaded = await loadPriceCacheFromFile();
    if (!loaded) {
      console.log('📥 No cached prices found, fetching fresh data...');
      await refreshPrices();
    }
    console.log('✅ Price cache initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize price cache:', error);
  }
}

// Start server
const PORT = process.env.PORT || 3001;
app.listen(PORT, async () => {
  console.log(`🚀 Backend server running on port ${PORT}`);
  await initializeDatabase();
  await initializePriceCache();
  
  // Initialize listings file structure
  console.log('🔄 Initializing listings file structure...');
  const listingsData = await readListingsFromFile();
  console.log('✅ Listings file initialized:', {
    version: listingsData.version,
    total_listings: listingsData.listings.length,
    next_id: listingsData.nextId
  });
});
