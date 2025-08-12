import { useEffect, useState } from 'react';
import Link from 'next/link';
import Navbar from '../components/Navbar';
import ItemIcon from '../components/ItemIcon';

export default function ListingsPage() {
  const [user, setUser] = useState(null);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    min_value: '',
    max_value: '',
    status: 'active',
    sort: 'highest_value'
  });
  const [pagination, setPagination] = useState({
    offset: 0,
    limit: 12,
    total: 0
  });

  useEffect(() => {
    fetchUser();
    fetchListings();
  }, [filters, pagination.offset]);

  const fetchUser = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/user', {
        credentials: 'include'
      });
      if (res.ok) {
        const userData = await res.json();
        setUser(userData);
      } else {
        // User not authenticated - that's fine for listings page
        setUser(null);
      }
    } catch (error) {
      console.error('Auth check failed', error);
      // Continue without authentication - listings should still be viewable
      setUser(null);
    }
  };

  const fetchListings = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        ...filters,
        limit: pagination.limit,
        offset: pagination.offset
      });

      // Remove empty filters
      Object.keys(filters).forEach(key => {
        if (!filters[key]) params.delete(key);
      });

      const response = await fetch(`http://localhost:3001/api/listings?${params}`, {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setListings(data.listings || []);
        setPagination(prev => ({ ...prev, total: data.total || 0 }));
      }
    } catch (error) {
      console.error('Error fetching listings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, offset: 0 })); // Reset to first page
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchListings();
  };

  const nextPage = () => {
    if (pagination.offset + pagination.limit < pagination.total) {
      setPagination(prev => ({ ...prev, offset: prev.offset + prev.limit }));
    }
  };

  const prevPage = () => {
    if (pagination.offset > 0) {
      setPagination(prev => ({ ...prev, offset: Math.max(0, prev.offset - prev.limit) }));
    }
  };

  const formatTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now - date) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;
    return date.toLocaleDateString();
  };

  const currentPage = Math.floor(pagination.offset / pagination.limit) + 1;
  const totalPages = Math.ceil(pagination.total / pagination.limit);

  // Function to render item icons with hover tooltips using ItemIcon component
  const renderItemIcons = (items, type) => {
    if (!items || items.length === 0) {
      return <span className="no-items-text">No items</span>;
    }

    // Sort by price descending and take first 6
    const sortedItems = [...items].sort((a, b) => (b.price || 0) - (a.price || 0));
    const displayItems = sortedItems.slice(0, 6);
    const remainingItems = sortedItems.slice(6);

    return (
      <div className="item-icons-container">
        {displayItems.map((item, index) => {
          // Normalize item data for ItemIcon component
          const normalizedItem = {
            ...item,
            skin_name: item.item_name || item.name,
            market_hash_name: item.item_name || item.name,
            image_url: item.image_url || item.icon_url || null, // Handle both formats
            price: item.price || 0
          };

          return (
            <ItemIcon
              key={index}
              item={normalizedItem}
              size="small"
              showPrice={false}
              showTooltip={true}
            />
          );
        })}
        
        {remainingItems.length > 0 && (
          <div className="item-icon-wrapper more-items">
            <div className="item-icon more-indicator">
              <span>+{remainingItems.length}</span>
            </div>
            <div className="item-tooltip more-tooltip">
              <div className="tooltip-title">Remaining Items:</div>
              {remainingItems.map((item, index) => (
                <div key={index} className="tooltip-item">
                  <span className="tooltip-name">{item.item_name || item.name}</span>
                  <span className="tooltip-price">${(Number(item.price) || 0).toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="page-wrapper">
      <div className="container">
        <Navbar user={user} />
        
        <div style={{ marginBottom: '2rem' }}>
          <h1>Trade Listings</h1>
          <p>Browse and search through community trade listings</p>
        </div>

        {/* Search and Filters */}
        <div className="card">
          <h2>Search & Filter Listings</h2>
          
          <form onSubmit={handleSearch} className="search-form">
            <div className="search-row">
              <input
                type="text"
                placeholder="Search by item name, user, or description..."
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                className="search-input"
              />
              <button type="submit" className="btn btn-primary search-btn">
                🔍 Search
              </button>
            </div>
          </form>

          <div className="filters-grid">
            <div className="filter-group">
              <label>Min Value ($)</label>
              <input
                type="number"
                placeholder="0"
                value={filters.min_value}
                onChange={(e) => handleFilterChange('min_value', e.target.value)}
                className="filter-input"
              />
            </div>

            <div className="filter-group">
              <label>Max Value ($)</label>
              <input
                type="number"
                placeholder="1000"
                value={filters.max_value}
                onChange={(e) => handleFilterChange('max_value', e.target.value)}
                className="filter-input"
              />
            </div>

            <div className="filter-group">
              <label>Status</label>
              <select
                value={filters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                className="filter-select"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            <div className="filter-group">
              <label>Sort By</label>
              <select
                value={filters.sort}
                onChange={(e) => handleFilterChange('sort', e.target.value)}
                className="filter-select"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="highest_value">Highest Value</option>
                <option value="lowest_value">Lowest Value</option>
              </select>
            </div>
          </div>

          <div className="filter-summary">
            <span className="results-count">
              {pagination.total} listing{pagination.total !== 1 ? 's' : ''} found
            </span>
            {filters.search && (
              <span className="search-term">
                for "{filters.search}"
              </span>
            )}
          </div>
        </div>

        {/* Listings Grid */}
        {loading ? (
          <div className="loading-container">
            <div className="loading-spinner">
              <span style={{color: 'white', fontSize: '1.5rem'}}>🔄</span>
            </div>
            <p className="loading-text">Loading listings...</p>
          </div>
        ) : (
          <>
            {listings.length > 0 ? (
              <div className="listings-grid">
                {listings.map(listing => (
                  <div key={listing.id} className="listing-card">
                    <div className="listing-header">
                      <div className="user-info">
                        <img 
                          src={listing.avatar || '/default-avatar.png'} 
                          alt={listing.username}
                          className="user-avatar"
                        />
                        <div>
                          <h3 className="username">{listing.username}</h3>
                          <p className="listing-time">{formatTimeAgo(listing.created_at)}</p>
                        </div>
                      </div>
                      <div className="listing-status">
                        <span className={`status-badge status-${listing.status}`}>
                          {listing.status}
                        </span>
                      </div>
                    </div>

                    <div className="listing-content">
                      <h4 className="listing-title">
                        {listing.title || `Trade by ${listing.username}`}
                      </h4>
                      
                      {listing.description && (
                        <p className="listing-description">{listing.description}</p>
                      )}

                      <div className="trade-summary">
                        <div className="trade-section">
                          <span className="section-label">OFFERING</span>
                          <div className="section-value">
                            <span className="item-count">{listing.have_count} items</span>
                            <span className="section-total">${listing.total_have_value}</span>
                          </div>
                        </div>

                        <div className="trade-arrow">⇄</div>

                        <div className="trade-section">
                          <span className="section-label">WANTING</span>
                          <div className="section-value">
                            <span className="item-count">{listing.want_count} items</span>
                            <span className="section-total">${listing.total_want_value}</span>
                          </div>
                        </div>
                      </div>

                      <div className="trade-balance">
                        {listing.total_have_value > listing.total_want_value ? (
                          <span className="balance-indicator overpay">
                            💰 Overpay: +${(listing.total_have_value - listing.total_want_value).toFixed(2)}
                          </span>
                        ) : listing.total_want_value > listing.total_have_value ? (
                          <span className="balance-indicator underpay">
                            📉 Underpay: -${(listing.total_want_value - listing.total_have_value).toFixed(2)}
                          </span>
                        ) : (
                          <span className="balance-indicator fair">
                            ⚖️ Fair Trade
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Item Icons and Names Section */}
                    <div className="listing-items">
                      <div className="items-section">
                        <h5 className="items-section-title">Offering</h5>
                        <div className="items-display">
                          <div className="items-icons">
                            {renderItemIcons(listing.have_items || [], 'have')}
                          </div>
                          <div className="items-names">
                            {(listing.have_items || []).slice(0, 3).map((item, index) => (
                              <div key={index} className="item-name-entry">
                                <span className="item-name">{item.item_name || item.name}</span>
                                <span className="item-price">${(Number(item.price) || 0).toFixed(2)}</span>
                              </div>
                            ))}
                            {(listing.have_items || []).length > 3 && (
                              <div className="item-name-entry more-items-text">
                                <span className="item-name">+{(listing.have_items || []).length - 3} more items</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="items-section">
                        <h5 className="items-section-title">Wanting</h5>
                        <div className="items-display">
                          <div className="items-icons">
                            {renderItemIcons(listing.want_items || [], 'want')}
                          </div>
                          <div className="items-names">
                            {(listing.want_items || []).slice(0, 3).map((item, index) => (
                              <div key={index} className="item-name-entry">
                                <span className="item-name">{item.item_name || item.name}</span>
                                <span className="item-price">${(Number(item.price) || 0).toFixed(2)}</span>
                              </div>
                            ))}
                            {(listing.want_items || []).length > 3 && (
                              <div className="item-name-entry more-items-text">
                                <span className="item-name">+{(listing.want_items || []).length - 3} more items</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="listing-actions">
                      <Link 
                        href={`/listings/${listing.id}`}
                        className="btn btn-primary"
                      >
                        More Details
                      </Link>
                      <a 
                        href={listing.steam_trade_url || `https://steamcommunity.com/tradeoffer/new/?partner=${listing.steam_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-success"
                      >
                        🔄 Send Trade Offer
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-container">
                <div className="empty-icon">
                  <span>📋</span>
                </div>
                <h3 className="empty-title">No Listings Found</h3>
                <p className="empty-message">
                  {filters.search 
                    ? `No listings match your search for "${filters.search}"`
                    : 'No trade listings available at the moment'
                  }
                </p>
                <Link href="/trades" className="btn btn-primary">
                  Create Your First Listing
                </Link>
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="pagination">
                <button 
                  onClick={prevPage} 
                  disabled={pagination.offset === 0}
                  className="btn btn-secondary"
                >
                  ← Previous
                </button>
                
                <span className="pagination-info">
                  Page {currentPage} of {totalPages}
                </span>
                
                <button 
                  onClick={nextPage} 
                  disabled={pagination.offset + pagination.limit >= pagination.total}
                  className="btn btn-secondary"
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
