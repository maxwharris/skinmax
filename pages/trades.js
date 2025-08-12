import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import ItemIcon from '../components/ItemIcon';

export default function TradePage() {
  const [user, setUser] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [catalogItems, setCatalogItems] = useState([]);
  const [haveItems, setHaveItems] = useState([]); // Items from user's inventory
  const [wantItems, setWantItems] = useState([]); // Items from catalog search
  const [prices, setPrices] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  // Filter states for inventory (left column)
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventorySort, setInventorySort] = useState('name_asc');
  const [inventoryFilters, setInventoryFilters] = useState({
    rarity: '',
    itemType: '',
    condition: '',
    minPrice: '',
    maxPrice: '',
    tradableOnly: false
  });

  // Filter states for item search (right column)
  const [catalogSort, setCatalogSort] = useState('price_desc');
  const [catalogFilters, setCatalogFilters] = useState({
    rarity: '',
    itemType: '',
    condition: '',
    minPrice: '',
    maxPrice: ''
  });

  useEffect(() => {
    fetchUser();
    fetchInitialData();
  }, []);

  const fetchUser = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/user', {
        credentials: 'include'
      });
      if (res.ok) {
        const userData = await res.json();
        setUser(userData);
      }
    } catch (error) {
      console.error('Auth check failed', error);
    }
  };

  useEffect(() => {
    if (inventory.length || catalogItems.length) {
      loadBulkPrices();
    }
  }, [inventory, catalogItems]);

  const fetchInitialData = async () => {
    try {
      const inv = await fetch('http://localhost:3001/api/steam-inventory', { credentials: 'include' }).then(r => r.json());
      setInventory(inv.inventory || []);
    } catch (error) {
      console.error('Error fetching initial data:', error);
    }
  };

  const loadBulkPrices = async () => {
    try {
      // Trigger price cache update
      await fetch('http://localhost:3001/api/bulk-prices-update', { credentials: 'include' });
      
      // Populate individual prices for inventory items
      const priceMap = {};
      
      // Process inventory items
      for (const item of inventory) {
        const itemName = item.skin_name || item.market_hash_name;
        if (itemName) {
          try {
            const priceRes = await fetch(`http://localhost:3001/api/item-price?name=${encodeURIComponent(itemName)}`, { credentials: 'include' });
            if (priceRes.ok) {
              const priceData = await priceRes.json();
              priceMap[item.asset_id] = parseFloat(priceData.price) || 0;
            }
          } catch (error) {
            console.warn(`Failed to get price for ${itemName}:`, error);
            priceMap[item.asset_id] = 0;
          }
        }
      }
      
      setPrices(priceMap);
    } catch (error) {
      console.error('Error loading bulk prices:', error);
    }
  };

  // Search functionality for WANT items
  const searchItems = async (query) => {
    if (!query || query.length < 2) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(`http://localhost:3001/api/prices/search?q=${encodeURIComponent(query)}&limit=50`, { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setSearchResults(data.results || []);
      }
    } catch (error) {
      console.error('Error searching items:', error);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Debounced search
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      searchItems(searchQuery);
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  // Filter and sort inventory
  const getFilteredInventory = () => {
    let filtered = [...inventory];

    // Apply search filter
    if (inventorySearch) {
      const searchLower = inventorySearch.toLowerCase();
      filtered = filtered.filter(item => 
        (item.skin_name || item.market_hash_name || '').toLowerCase().includes(searchLower)
      );
    }

    // Apply filters
    if (inventoryFilters.rarity) {
      filtered = filtered.filter(item => item.rarity === inventoryFilters.rarity);
    }
    if (inventoryFilters.itemType) {
      filtered = filtered.filter(item => item.weapon === inventoryFilters.itemType);
    }
    if (inventoryFilters.condition) {
      filtered = filtered.filter(item => item.wear_condition === inventoryFilters.condition);
    }
    if (inventoryFilters.tradableOnly) {
      filtered = filtered.filter(item => item.tradable !== false);
    }
    if (inventoryFilters.minPrice) {
      const minPrice = parseFloat(inventoryFilters.minPrice);
      filtered = filtered.filter(item => (prices[item.asset_id] || 0) >= minPrice);
    }
    if (inventoryFilters.maxPrice) {
      const maxPrice = parseFloat(inventoryFilters.maxPrice);
      filtered = filtered.filter(item => (prices[item.asset_id] || 0) <= maxPrice);
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (inventorySort) {
        case 'name_asc':
          return (a.skin_name || '').localeCompare(b.skin_name || '');
        case 'name_desc':
          return (b.skin_name || '').localeCompare(a.skin_name || '');
        case 'price_asc':
          return (prices[a.asset_id] || 0) - (prices[b.asset_id] || 0);
        case 'price_desc':
          return (prices[b.asset_id] || 0) - (prices[a.asset_id] || 0);
        case 'rarity_asc':
          return (a.rarity || '').localeCompare(b.rarity || '');
        case 'rarity_desc':
          return (b.rarity || '').localeCompare(a.rarity || '');
        default:
          return 0;
      }
    });

    return filtered;
  };

  // Filter and sort search results
  const getFilteredSearchResults = () => {
    let filtered = [...searchResults];

    // Apply filters
    if (catalogFilters.minPrice) {
      const minPrice = parseFloat(catalogFilters.minPrice);
      filtered = filtered.filter(item => (item.price || 0) >= minPrice);
    }
    if (catalogFilters.maxPrice) {
      const maxPrice = parseFloat(catalogFilters.maxPrice);
      filtered = filtered.filter(item => (item.price || 0) <= maxPrice);
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (catalogSort) {
        case 'name_asc':
          return (a.name || '').localeCompare(b.name || '');
        case 'name_desc':
          return (b.name || '').localeCompare(a.name || '');
        case 'price_asc':
          return (a.price || 0) - (b.price || 0);
        case 'price_desc':
          return (b.price || 0) - (a.price || 0);
        default:
          return 0;
      }
    });

    return filtered;
  };

  const toggleHave = (asset_id) => {
    setHaveItems(prev => prev.includes(asset_id)
      ? prev.filter(id => id !== asset_id)
      : [...prev, asset_id]);
  };

  const addToWant = (item) => {
    const itemWithId = {
      ...item,
      search_id: `search_${item.name.replace(/\s+/g, '_')}_${Date.now()}`
    };
    setWantItems(prev => [...prev, itemWithId]);
    // Add price to prices map
    setPrices(prev => ({
      ...prev,
      [itemWithId.search_id]: item.price || 0
    }));
  };

  const removeFromHave = (asset_id) => setHaveItems(prev => prev.filter(id => id !== asset_id));
  const removeFromWant = (search_id) => {
    setWantItems(prev => prev.filter(item => item.search_id !== search_id));
    setPrices(prev => {
      const newPrices = { ...prev };
      delete newPrices[search_id];
      return newPrices;
    });
  };

  const submitTrade = async () => {
    const tradeData = {
      haveItems: haveItems.map(asset_id => {
        const item = inventory.find(i => i.asset_id === asset_id);
        return {
          asset_id,
          name: item?.skin_name || item?.market_hash_name,
          price: prices[asset_id] || 0,
          image_url: item?.image_url,
          rarity: item?.rarity,
          wear_condition: item?.wear_condition
        };
      }),
      wantItems: wantItems.map(item => ({
        search_id: item.search_id,
        name: item.name,
        price: item.price || 0
      }))
    };

    try {
      const response = await fetch('http://localhost:3001/api/trades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(tradeData)
      });

      if (response.ok) {
        const result = await response.json();
        alert('Trade submitted successfully!');
        console.log('Trade created:', result);
        // Reset the form
        setHaveItems([]);
        setWantItems([]);
      } else {
        const error = await response.json();
        alert(`Error submitting trade: ${error.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error submitting trade:', error);
      alert('Error submitting trade: Network error');
    }
  };

  const haveList = inventory.filter(i => haveItems.includes(i.asset_id));
  const haveTotal = haveList.reduce((s, i) => s + (prices[i.asset_id] || 0), 0);
  const wantTotal = wantItems.reduce((s, i) => s + (prices[i.search_id] || 0), 0);

  const filteredInventory = getFilteredInventory();
  const filteredSearchResults = getFilteredSearchResults();

  // Get unique values for filter dropdowns
  const rarities = [...new Set(inventory.map(item => item.rarity).filter(Boolean))];
  const itemTypes = [...new Set(inventory.map(item => item.weapon).filter(Boolean))];
  const conditions = [...new Set(inventory.map(item => item.wear_condition).filter(Boolean))];

  return (
    <div className="page-wrapper">
      <div className="container">
        <Navbar user={user} />

        {/* Trade Listing Preview */}
        <div className="card">
          <h2>Current Trade Listing</h2>
          <div className="listing-section">
            <div>
              <h3>HAVE - Items I'm Offering (${haveTotal.toFixed(2)})</h3>
              <div className="inventory-grid">
                {haveList.map(item => (
                  <div key={item.asset_id} className="inventory-item selected" onClick={() => removeFromHave(item.asset_id)}>
                    <div className="item-image">
                      <img src={item.image_url} alt={item.skin_name} />
                    </div>
                    <p className="item-name">{item.skin_name}</p>
                    <p className="item-price">${(prices[item.asset_id] || 0).toFixed(2)}</p>
                    <span className="remove-indicator">✕</span>
                  </div>
                ))}
                {haveList.length === 0 && (
                  <p className="empty-message">Select items from your inventory below</p>
                )}
              </div>
            </div>

            <div>
              <h3>WANT - Items I'm Looking For (${wantTotal.toFixed(2)})</h3>
              <div className="inventory-grid">
                {wantItems.map(item => (
                  <div key={item.search_id} className="inventory-item selected" onClick={() => removeFromWant(item.search_id)}>
                    <div className="item-image">
                      <span style={{fontSize: '1.5rem'}}>🔫</span>
                    </div>
                    <p className="item-name">{item.name}</p>
                    <p className="item-price">${(prices[item.search_id] || 0).toFixed(2)}</p>
                    <span className="remove-indicator">✕</span>
                  </div>
                ))}
                {wantItems.length === 0 && (
                  <p className="empty-message">Search for items below to add to your want list</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Submission Button */}
        {(haveItems.length > 0 || wantItems.length > 0) && (
          <div className="form-actions">
            <button 
              onClick={submitTrade} 
              className="btn btn-primary"
              disabled={haveItems.length === 0 && wantItems.length === 0}
            >
              Submit Trade Listing
            </button>
          </div>
        )}

        {/* Two Column Layout */}
        <div className="trade-columns">
          {/* Left Column - User Inventory */}
          <div className="trade-column">
            <div className="column-header">
              <h2>Your Inventory</h2>
              <p className="column-subtitle">Select items to offer in your trade</p>
            </div>

            {/* Inventory Filters */}
            <div className="filters-section">
              <div className="search-row">
                <input
                  type="text"
                  placeholder="Search your inventory..."
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  className="search-input"
                />
              </div>

              <div className="filters-row">
                <select 
                  value={inventorySort} 
                  onChange={(e) => setInventorySort(e.target.value)}
                  className="filter-select"
                >
                  <option value="name_asc">Name A-Z</option>
                  <option value="name_desc">Name Z-A</option>
                  <option value="price_desc">Price High-Low</option>
                  <option value="price_asc">Price Low-High</option>
                  <option value="rarity_desc">Rarity High-Low</option>
                  <option value="rarity_asc">Rarity Low-High</option>
                </select>

                <select 
                  value={inventoryFilters.rarity} 
                  onChange={(e) => setInventoryFilters(prev => ({...prev, rarity: e.target.value}))}
                  className="filter-select"
                >
                  <option value="">All Rarities</option>
                  {rarities.map(rarity => (
                    <option key={rarity} value={rarity}>{rarity}</option>
                  ))}
                </select>

                <select 
                  value={inventoryFilters.itemType} 
                  onChange={(e) => setInventoryFilters(prev => ({...prev, itemType: e.target.value}))}
                  className="filter-select"
                >
                  <option value="">All Types</option>
                  {itemTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="filters-row">
                <select 
                  value={inventoryFilters.condition} 
                  onChange={(e) => setInventoryFilters(prev => ({...prev, condition: e.target.value}))}
                  className="filter-select"
                >
                  <option value="">All Conditions</option>
                  {conditions.map(condition => (
                    <option key={condition} value={condition}>{condition}</option>
                  ))}
                </select>

                <input
                  type="number"
                  placeholder="Min Price"
                  value={inventoryFilters.minPrice}
                  onChange={(e) => setInventoryFilters(prev => ({...prev, minPrice: e.target.value}))}
                  className="price-input"
                />

                <input
                  type="number"
                  placeholder="Max Price"
                  value={inventoryFilters.maxPrice}
                  onChange={(e) => setInventoryFilters(prev => ({...prev, maxPrice: e.target.value}))}
                  className="price-input"
                />

                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={inventoryFilters.tradableOnly}
                    onChange={(e) => setInventoryFilters(prev => ({...prev, tradableOnly: e.target.checked}))}
                  />
                  Tradable Only
                </label>
              </div>
            </div>

            {/* Inventory Grid */}
            <div className="scrollable-content">
              <div className="inventory-grid">
                {filteredInventory.map(item => {
                  const itemWithPrice = {
                    ...item,
                    price: prices[item.asset_id] || 0
                  };
                  
                  return (
                    <ItemIcon
                      key={item.asset_id}
                      item={itemWithPrice}
                      size="inventory"
                      onClick={() => item.tradable !== false && toggleHave(item.asset_id)}
                      selected={haveItems.includes(item.asset_id)}
                      disabled={item.tradable === false}
                      showPrice={true}
                      showTooltip={true}
                    />
                  );
                })}
                {filteredInventory.length === 0 && (
                  <div className="empty-container">
                    <div className="empty-icon">📦</div>
                    <div className="empty-title">No items found</div>
                    <div className="empty-message">
                      {inventory.length === 0 
                        ? "No inventory items found. Make sure you're logged in and your inventory is public."
                        : "Try adjusting your search or filters."
                      }
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column - Item Search */}
          <div className="trade-column">
            <div className="column-header">
              <h2>Search CS2 Skins</h2>
              <p className="column-subtitle">Find items you want to trade for</p>
            </div>

            {/* Search Filters */}
            <div className="filters-section">
              <div className="search-row">
                <input
                  type="text"
                  placeholder="Search for CS2 skins (e.g., AK-47 Redline, AWP Dragon Lore)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="search-input"
                />
              </div>

              <div className="filters-row">
                <select 
                  value={catalogSort} 
                  onChange={(e) => setCatalogSort(e.target.value)}
                  className="filter-select"
                >
                  <option value="price_desc">Price High-Low</option>
                  <option value="price_asc">Price Low-High</option>
                  <option value="name_asc">Name A-Z</option>
                  <option value="name_desc">Name Z-A</option>
                </select>

                <input
                  type="number"
                  placeholder="Min Price"
                  value={catalogFilters.minPrice}
                  onChange={(e) => setCatalogFilters(prev => ({...prev, minPrice: e.target.value}))}
                  className="price-input"
                />

                <input
                  type="number"
                  placeholder="Max Price"
                  value={catalogFilters.maxPrice}
                  onChange={(e) => setCatalogFilters(prev => ({...prev, maxPrice: e.target.value}))}
                  className="price-input"
                />
              </div>
            </div>

            {/* Search Results */}
            <div className="scrollable-content">
              {isSearching && (
                <div className="loading-container">
                  <div className="loading-spinner"></div>
                  <p>Searching...</p>
                </div>
              )}

              {searchQuery.length >= 2 && !isSearching && filteredSearchResults.length === 0 && (
                <div className="empty-container">
                  <div className="empty-icon">🔍</div>
                  <div className="empty-title">No items found</div>
                  <div className="empty-message">No items found for "{searchQuery}"</div>
                </div>
              )}

              {filteredSearchResults.length > 0 && (
                <div>
                  <p className="results-count">
                    Found {filteredSearchResults.length} items
                  </p>
                  <div className="inventory-grid">
                    {filteredSearchResults.map((item, index) => (
                      <ItemIcon
                        key={`${item.name}_${index}`}
                        item={item}
                        size="medium"
                        onClick={() => addToWant(item)}
                        showPrice={true}
                        showTooltip={true}
                        className="search-result"
                      />
                    ))}
                  </div>
                </div>
              )}

              {searchQuery.length < 2 && (
                <div className="empty-container">
                  <div className="empty-icon">🔍</div>
                  <div className="empty-title">Start searching</div>
                  <div className="empty-message">
                    Type at least 2 characters to search for CS2 skins
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
