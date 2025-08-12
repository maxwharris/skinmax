import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import InventoryFilters from '../components/InventoryFilters';
import ItemIcon from '../components/ItemIcon';
import TradeUrlReminderPopup from '../components/TradeUrlReminderPopup';
import CommentSection from '../components/CommentSection';
import InventoryPriceChart from '../components/InventoryPriceChart';
import TopItemsPerformance from '../components/TopItemsPerformance';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [steamInventory, setSteamInventory] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryError, setInventoryError] = useState(null);
  const [prices, setPrices] = useState({});
  const [pricesLoading, setPricesLoading] = useState(false);

  // User listings states
  const [userListings, setUserListings] = useState([]);
  const [listingsLoading, setListingsLoading] = useState(false);
  const [listingsError, setListingsError] = useState(null);

  // UI states
  const [inventoryCollapsed, setInventoryCollapsed] = useState(false);
  const [showTradeUrlPopup, setShowTradeUrlPopup] = useState(false);

  // Filter and search states
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState('price_desc');
  const [filters, setFilters] = useState({
    rarity: '',
    itemType: '',
    condition: '',
    minPrice: '',
    maxPrice: '',
    tradableOnly: true
  });
  const [itemsPerPage, setItemsPerPage] = useState(20);

  useEffect(() => {
    fetchUser();
  }, []);

  useEffect(() => {
    if (user) {
      fetchUserListings();
      checkTradeUrlReminder();
    }
  }, [user]);

  const checkTradeUrlReminder = async () => {
    // Check if user dismissed the popup before
    const hideReminder = localStorage.getItem('hideTradeUrlReminder');
    if (hideReminder === 'true') {
      return;
    }

    try {
      // Check if user has a trade URL
      const res = await fetch('http://localhost:3001/api/user/settings', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        const hasTradeUrl = data.settings.steam_trade_url && data.settings.steam_trade_url.trim() !== '';
        
        // Show popup if no trade URL is set
        if (!hasTradeUrl) {
          // Add a small delay to let the page load first
          setTimeout(() => {
            setShowTradeUrlPopup(true);
          }, 1500);
        }
      }
    } catch (error) {
      console.error('Error checking trade URL status:', error);
    }
  };

  useEffect(() => {
    if (steamInventory.length > 0) loadPrices();
  }, [steamInventory]);

  const fetchUser = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/user', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
        fetchSteamInventory();
      } else {
        // Don't immediately redirect - let the user see they need to login
        console.log('User not authenticated, status:', res.status);
        setUser(null);
      }
    } catch (error) {
      console.error('Failed to fetch user', error);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserListings = async () => {
    setListingsLoading(true);
    setListingsError(null);
    try {
      const res = await fetch('http://localhost:3001/api/listings/user/me', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUserListings(data.listings || []);
      } else {
        const errorData = await res.json();
        setListingsError(errorData.message || 'Failed to load listings');
      }
    } catch (error) {
      setListingsError('Error loading listings');
    } finally {
      setListingsLoading(false);
    }
  };

  const fetchSteamInventory = async () => {
    setInventoryLoading(true);
    setInventoryError(null);
    try {
      const res = await fetch('http://localhost:3001/api/steam-inventory', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setSteamInventory(data.inventory || []);
      } else {
        const errorData = await res.json();
        setInventoryError(errorData.message || 'Failed to load inventory');
      }
    } catch (error) {
      setInventoryError('Error connecting to Steam');
    } finally {
      setInventoryLoading(false);
    }
  };

  const loadPrices = async () => {
    setPricesLoading(true);
    try {
      // Trigger price cache update to ensure we have fresh data
      await fetch('/api/bulk-prices-update');
      
      // Load prices for all inventory items using our cached pricing system
      const newPrices = {};
      
      for (const item of steamInventory) {
        const itemName = item.skin_name || item.market_hash_name;
        if (itemName) {
          try {
            const priceRes = await fetch(`/api/item-price?name=${encodeURIComponent(itemName)}`);
            if (priceRes.ok) {
              const priceData = await priceRes.json();
              // Use the cached price data (much faster and more reliable)
              newPrices[item.asset_id] = parseFloat(priceData.price) || 0;
            } else {
              console.warn(`Failed to get cached price for ${itemName}`);
              newPrices[item.asset_id] = 0;
            }
          } catch (error) {
            console.warn(`Error fetching price for ${itemName}:`, error);
            newPrices[item.asset_id] = 0;
          }
        } else {
          newPrices[item.asset_id] = 0;
        }
      }
      
      setPrices(newPrices);
    } catch (error) {
      console.error('Error loading bulk prices:', error);
      // Fallback: set all prices to 0 if bulk pricing fails
      const fallbackPrices = {};
      steamInventory.forEach(item => {
        fallbackPrices[item.asset_id] = 0;
      });
      setPrices(fallbackPrices);
    } finally {
      setPricesLoading(false);
    }
  };

  const refreshPrices = async () => {
    if (steamInventory.length > 0) {
      await loadPrices();
    }
  };

  // Filter and sort inventory
  const getFilteredInventory = () => {
    let filtered = [...steamInventory];

    // Apply search filter
    if (searchQuery) {
      const searchLower = searchQuery.toLowerCase();
      filtered = filtered.filter(item => 
        (item.skin_name || item.market_hash_name || '').toLowerCase().includes(searchLower)
      );
    }

    // Apply filters
    if (filters.rarity) {
      filtered = filtered.filter(item => item.rarity === filters.rarity);
    }
    if (filters.itemType) {
      filtered = filtered.filter(item => item.weapon === filters.itemType);
    }
    if (filters.condition) {
      filtered = filtered.filter(item => item.wear_condition === filters.condition);
    }
    if (filters.tradableOnly) {
      filtered = filtered.filter(item => item.tradable !== false);
    }
    if (filters.minPrice) {
      const minPrice = parseFloat(filters.minPrice);
      filtered = filtered.filter(item => (prices[item.asset_id] || 0) >= minPrice);
    }
    if (filters.maxPrice) {
      const maxPrice = parseFloat(filters.maxPrice);
      filtered = filtered.filter(item => (prices[item.asset_id] || 0) <= maxPrice);
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortOption) {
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
        case 'type_asc':
          return (a.weapon || '').localeCompare(b.weapon || '');
        case 'type_desc':
          return (b.weapon || '').localeCompare(a.weapon || '');
        default:
          return 0;
      }
    });

    return filtered;
  };

  const filteredInventory = getFilteredInventory();
  const displayedInventory = itemsPerPage === -1 ? filteredInventory : filteredInventory.slice(0, itemsPerPage);
  const totalValue = steamInventory.reduce((sum, item) => sum + (prices[item.asset_id] || 0), 0);
  const filteredValue = filteredInventory.reduce((sum, item) => sum + (prices[item.asset_id] || 0), 0);

  if (loading) {
    return (
      <div className="page-wrapper">
        <div className="loading-container">
          <div className="loading-spinner">
            <span style={{color: 'white', fontSize: '1.5rem'}}>📦</span>
          </div>
          <p className="loading-text">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-wrapper">
        <div className="container">
          <Navbar user={null} />
          <div className="card" style={{textAlign: 'center', maxWidth: '500px', margin: '2rem auto'}}>
            <div className="empty-icon">
              <span>🔐</span>
            </div>
            <h2 className="empty-title">Login Required</h2>
            <p className="empty-message">
              You need to be logged in with Steam to view your profile and inventory.
            </p>
            <div style={{marginTop: '1.5rem'}}>
              <a 
                href="http://localhost:3001/auth/steam" 
                className="btn btn-primary"
                style={{display: 'inline-flex', alignItems: 'center', gap: '0.5rem'}}
              >
                <span>🎮</span>
                Login with Steam
              </a>
            </div>
            <p style={{color: '#999', fontSize: '0.875rem', marginTop: '1rem'}}>
              Your Steam account will be used to authenticate and load your CS:GO inventory.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <div className="container">
        <Navbar user={user} />

        <div className="grid grid-cols-3">
          <div className="stats-card">
            <h3>Welcome Back</h3>
            <p className="stats-value primary">{user.username}</p>
            <p className="stats-label">Steam ID: {user.steam_id}</p>
          </div>
          <div className="stats-card">
            <h3>CS:GO Items</h3>
            <p className="stats-value purple">{steamInventory.length}</p>
            <p className="stats-label">Items in inventory</p>
          </div>
          <div className="stats-card">
            <h3>Total Value</h3>
            <p className="stats-value green">${totalValue.toFixed(2)}</p>
            <p className="stats-label">Estimated total market value</p>
          </div>
        </div>

        {/* Inventory Analytics Section */}
        {!inventoryLoading && !inventoryError && steamInventory.length > 0 && (
          <>
            <InventoryPriceChart 
              inventory={steamInventory} 
              prices={prices} 
              loading={pricesLoading}
            />
            
            <TopItemsPerformance 
              inventory={steamInventory} 
              prices={prices} 
            />
          </>
        )}

        {/* User Listings Section */}
        <div className="card">
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem'}}>
            <div>
              <h2>My Trade Listings</h2>
              <p style={{color: '#999', margin: 0}}>Your active and recent trade listings</p>
            </div>
            <div style={{display: 'flex', gap: '0.5rem'}}>
              <button 
                onClick={fetchUserListings}
                disabled={listingsLoading}
                className="btn btn-secondary"
              >
                {listingsLoading ? 'Loading...' : 'Refresh'}
              </button>
              <a href="/trades" className="btn btn-primary">
                Create New Listing
              </a>
            </div>
          </div>

          {listingsLoading && (
            <div className="loading-container">
              <div className="loading-spinner">
                <span style={{color: 'white', fontSize: '1.5rem'}}>📋</span>
              </div>
              <p className="loading-text">Loading your listings...</p>
            </div>
          )}

          {listingsError && !listingsLoading && (
            <div className="error-container">
              <div className="error-icon">
                <span>⚠️</span>
              </div>
              <h3 className="error-title">Unable to Load Listings</h3>
              <p className="error-message">{listingsError}</p>
              <button onClick={fetchUserListings} className="btn btn-primary">
                Try Again
              </button>
            </div>
          )}

          {!listingsLoading && !listingsError && userListings.length > 0 && (
            <div className="user-listings-grid">
              {userListings.slice(0, 6).map(listing => (
                <div key={listing.id} className="user-listing-card">
                  <div className="listing-header">
                    <div className="listing-status">
                      <span className={`status-badge status-${listing.status}`}>
                        {listing.status}
                      </span>
                    </div>
                    <div className="listing-date">
                      {new Date(listing.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  
                  <div className="listing-content">
                    <h4 className="listing-title">
                      {listing.title || `Trade Listing #${listing.id}`}
                    </h4>
                    
                    <div className="listing-summary">
                      <div className="summary-item">
                        <span className="summary-label">Offering</span>
                        <span className="summary-value">
                          {listing.have_count} items • ${listing.total_have_value}
                        </span>
                      </div>
                      <div className="summary-item">
                        <span className="summary-label">Wanting</span>
                        <span className="summary-value">
                          {listing.want_count} items • ${listing.total_want_value}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="listing-actions">
                    <a 
                      href={`/listings/${listing.id}`}
                      className="btn btn-secondary btn-sm"
                    >
                      View Details
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!listingsLoading && !listingsError && userListings.length === 0 && (
            <div className="empty-container">
              <div className="empty-icon">
                <span>📋</span>
              </div>
              <h3 className="empty-title">No Trade Listings</h3>
              <p className="empty-message">You haven't created any trade listings yet.</p>
              <a href="/trades" className="btn btn-primary">
                Create Your First Listing
              </a>
            </div>
          )}

          {userListings.length > 6 && (
            <div style={{textAlign: 'center', marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #333'}}>
              <a href="/listings?user_id=me" className="btn btn-secondary">
                View All My Listings ({userListings.length})
              </a>
            </div>
          )}
        </div>

        <div className="card">
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem'}}>
            <div style={{display: 'flex', alignItems: 'center', gap: '1rem'}}>
              <div>
                <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                  <h2>Steam CS:GO Inventory</h2>
                  <button 
                    onClick={() => setInventoryCollapsed(!inventoryCollapsed)}
                    className="btn btn-ghost btn-sm"
                    style={{padding: '0.25rem 0.5rem', fontSize: '0.875rem'}}
                  >
                    {inventoryCollapsed ? '▼ Expand' : '▲ Collapse'}
                  </button>
                </div>
                {!inventoryCollapsed && filteredInventory.length !== steamInventory.length && (
                  <p className="results-count">
                    Showing {displayedInventory.length} of {filteredInventory.length} items 
                    {filteredInventory.length !== steamInventory.length && ` (filtered from ${steamInventory.length} total)`}
                    {filteredValue !== totalValue && ` • Filtered value: $${filteredValue.toFixed(2)}`}
                  </p>
                )}
                {inventoryCollapsed && (
                  <p className="results-count">
                    {steamInventory.length} items • ${totalValue.toFixed(2)} total value
                  </p>
                )}
              </div>
            </div>
            {!inventoryCollapsed && (
              <div style={{display: 'flex', gap: '0.5rem'}}>
                <button 
                  onClick={refreshPrices}
                  disabled={pricesLoading || inventoryLoading}
                  className="btn btn-secondary"
                >
                  {pricesLoading ? 'Updating Prices...' : 'Refresh Prices'}
                </button>
                <button 
                  onClick={fetchSteamInventory}
                  disabled={inventoryLoading}
                  className="btn btn-primary"
                >
                  {inventoryLoading ? 'Loading...' : 'Refresh Inventory'}
                </button>
              </div>
            )}
          </div>

          {!inventoryCollapsed && (
            <>
              {pricesLoading && !inventoryLoading && (
                <div style={{marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#1a1a1a', borderRadius: '0.5rem', border: '1px solid #333'}}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                    <span style={{fontSize: '1rem'}}>💰</span>
                    <span style={{color: '#ffd700'}}>Updating prices from CSGOTrader...</span>
                  </div>
                </div>
              )}

              {/* Inventory Filters */}
              {!inventoryLoading && !inventoryError && steamInventory.length > 0 && (
                <div className="profile-filters">
                  <InventoryFilters
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    sortOption={sortOption}
                    setSortOption={setSortOption}
                    filters={filters}
                    setFilters={setFilters}
                    inventory={steamInventory}
                    placeholder="Search your inventory..."
                    showItemsPerPage={true}
                    itemsPerPage={itemsPerPage}
                    setItemsPerPage={setItemsPerPage}
                  />
                </div>
              )}

              {inventoryLoading && (
                <div className="loading-container">
                  <div className="loading-spinner spin">
                    <span style={{color: 'white', fontSize: '1.5rem'}}>🎮</span>
                  </div>
                  <p className="loading-text">Loading Steam inventory...</p>
                </div>
              )}

              {inventoryError && !inventoryLoading && (
                <div className="error-container">
                  <div className="error-icon">
                    <span>⚠️</span>
                  </div>
                  <h3 className="error-title">Unable to Load Inventory</h3>
                  <p className="error-message">{inventoryError}</p>
                  <button onClick={fetchSteamInventory} className="btn btn-primary">
                    Try Again
                  </button>
                </div>
              )}

              {!inventoryLoading && !inventoryError && steamInventory.length > 0 && (
                <div className="scrollable-content">
                  <div className="inventory-grid">
                    {displayedInventory.map((item, idx) => {
                      const itemWithPrice = {
                        ...item,
                        price: prices[item.asset_id] || 0
                      };
                      
                      return (
                        <ItemIcon
                          key={item.asset_id || idx}
                          item={itemWithPrice}
                          size="inventory"
                          showPrice={true}
                          showTooltip={true}
                          disabled={item.tradable === false}
                        />
                      );
                    })}
                  </div>
                  
                  {itemsPerPage !== -1 && filteredInventory.length > itemsPerPage && (
                    <div style={{textAlign: 'center', marginTop: '1.5rem', padding: '1rem', borderTop: '1px solid #333'}}>
                      <p style={{color: '#999', marginBottom: '1rem'}}>
                        Showing {displayedInventory.length} of {filteredInventory.length} items
                      </p>
                      <button 
                        onClick={() => setItemsPerPage(-1)}
                        className="btn btn-secondary"
                      >
                        Show All Items
                      </button>
                    </div>
                  )}
                </div>
              )}

              {!inventoryLoading && !inventoryError && steamInventory.length === 0 && (
                <div className="empty-container">
                  <div className="empty-icon">
                    <span>📦</span>
                  </div>
                  <h3 className="empty-title">No CS:GO Items Found</h3>
                  <p className="empty-message">Your Steam inventory appears to be empty or private.</p>
                </div>
              )}

              {!inventoryLoading && !inventoryError && steamInventory.length > 0 && filteredInventory.length === 0 && (
                <div className="empty-container">
                  <div className="empty-icon">
                    <span>🔍</span>
                  </div>
                  <h3 className="empty-title">No items match your filters</h3>
                  <p className="empty-message">Try adjusting your search or filter criteria.</p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Profile Comments Section */}
        <div className="card">
          <CommentSection 
            targetType="profile" 
            targetId={user.steam_id} 
            user={user} 
          />
        </div>
      </div>

      {/* Trade URL Reminder Popup */}
      {showTradeUrlPopup && (
        <TradeUrlReminderPopup 
          user={user} 
          onClose={() => setShowTradeUrlPopup(false)} 
        />
      )}
    </div>
  );
}
