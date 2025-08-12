import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import CommentSection from '../../components/CommentSection';
import PriceStatisticsCard from '../../components/PriceStatisticsCard';

export default function ListingDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const [listing, setListing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetchUser();
    if (id) {
      fetchListingDetails();
    }
  }, [id]);

  const fetchUser = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/user', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      }
    } catch (error) {
      console.error('Failed to fetch user', error);
    }
  };

  const fetchListingDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/listings/${id}`);
      if (response.ok) {
        const data = await response.json();
        setListing(data.listing);
      } else if (response.status === 404) {
        setError('Listing not found');
      } else {
        setError('Failed to load listing');
      }
    } catch (error) {
      console.error('Error fetching listing details:', error);
      setError('Failed to load listing');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="page-wrapper">
        <div className="container">
          <div className="loading-container">
            <div className="loading-spinner">
              <span style={{color: 'white', fontSize: '2rem'}}>🔄</span>
            </div>
            <p className="loading-text">Loading listing details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-wrapper">
        <div className="container">
          <div className="error-container">
            <div className="error-icon">
              <span>❌</span>
            </div>
            <h2 className="error-title">{error}</h2>
            <Link href="/listings" className="btn btn-primary">
              Back to Listings
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!listing) {
    return null;
  }

  return (
    <div className="page-wrapper">
      <div className="container">
        <div className="nav-header">
          <h1>Trade Listing Details</h1>
          <div className="nav-links">
            <Link href="/" className="nav-link">Home</Link>
            <Link href="/listings" className="nav-link">All Listings</Link>
            <Link href="/trades" className="nav-link">Create Trade</Link>
          </div>
        </div>

        {/* Listing Header */}
        <div className="card">
          <div className="listing-detail-header">
            <div className="user-section">
              <img 
                src={listing.avatarfull || listing.avatar || '/default-avatar.png'} 
                alt={listing.username}
                className="user-avatar-large"
              />
              <div className="user-details">
                <h2 className="username">{listing.username}</h2>
                <p className="listing-date">Listed on {formatDate(listing.created_at)}</p>
                <div className="user-links">
                  <a 
                    href={listing.profileurl || `https://steamcommunity.com/profiles/${listing.steam_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary"
                  >
                    View Steam Profile
                  </a>
                </div>
              </div>
            </div>
            
            <div className="listing-meta">
              <span className={`status-badge status-${listing.status}`}>
                {listing.status.toUpperCase()}
              </span>
              <div className="listing-id">
                ID: #{listing.id}
              </div>
            </div>
          </div>

          {listing.title && (
            <h3 className="listing-title">{listing.title}</h3>
          )}
          
          {listing.description && (
            <div className="listing-description">
              <h4>Description</h4>
              <p>{listing.description}</p>
            </div>
          )}
        </div>

        {/* Trade Summary */}
        <div className="card">
          <h3>Trade Summary</h3>
          <div className="trade-summary-detail">
            <div className="trade-section-detail">
              <h4 className="section-title">
                <span className="section-icon">📤</span>
                OFFERING ({listing.have_items?.length || 0} items)
              </h4>
              <div className="section-total-large">
                ${parseFloat(listing.total_have_value || 0).toFixed(2)}
              </div>
            </div>

            <div className="trade-arrow-large">⇄</div>

            <div className="trade-section-detail">
              <h4 className="section-title">
                <span className="section-icon">📥</span>
                WANTING ({listing.want_items?.length || 0} items)
              </h4>
              <div className="section-total-large">
                ${parseFloat(listing.total_want_value || 0).toFixed(2)}
              </div>
            </div>
          </div>

          <div className="trade-balance-detail">
            {listing.total_have_value > listing.total_want_value ? (
              <div className="balance-indicator overpay">
                <span className="balance-icon">💰</span>
                <span className="balance-text">
                  Overpay: +${(listing.total_have_value - listing.total_want_value).toFixed(2)}
                </span>
              </div>
            ) : listing.total_want_value > listing.total_have_value ? (
              <div className="balance-indicator underpay">
                <span className="balance-icon">📉</span>
                <span className="balance-text">
                  Underpay: -${(listing.total_want_value - listing.total_have_value).toFixed(2)}
                </span>
              </div>
            ) : (
              <div className="balance-indicator fair">
                <span className="balance-icon">⚖️</span>
                <span className="balance-text">Fair Trade</span>
              </div>
            )}
          </div>
        </div>

        {/* Items Being Offered */}
        <div className="card">
          <h3>
            <span className="section-icon">📤</span>
            Items Being Offered
          </h3>
          {listing.have_items && listing.have_items.length > 0 ? (
            <div className="items-grid">
              {listing.have_items.map((item, index) => (
                <div key={index} className="item-detail-card">
                  <div className="item-image">
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.item_name} />
                    ) : (
                      <span className="item-placeholder">🔫</span>
                    )}
                  </div>
                  <div className="item-info">
                    <h5 className="item-name">{item.item_name}</h5>
                    {item.wear_condition && (
                      <p className="item-wear">{item.wear_condition}</p>
                    )}
                    {item.rarity && (
                      <p className="item-rarity">{item.rarity}</p>
                    )}
                    <p className="item-price">${parseFloat(item.price || 0).toFixed(2)}</p>
                  </div>
                  
                  {/* Price Statistics for this item */}
                  <PriceStatisticsCard 
                    itemName={item.item_name} 
                    showDetailed={false}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="no-items">No items being offered</p>
          )}
        </div>

        {/* Items Wanted */}
        <div className="card">
          <h3>
            <span className="section-icon">📥</span>
            Items Wanted
          </h3>
          {listing.want_items && listing.want_items.length > 0 ? (
            <div className="items-grid">
              {listing.want_items.map((item, index) => (
                <div key={index} className="item-detail-card">
                  <div className="item-image">
                    <span className="item-placeholder">🔫</span>
                  </div>
                  <div className="item-info">
                    <h5 className="item-name">{item.item_name}</h5>
                    <p className="item-price">${parseFloat(item.price || 0).toFixed(2)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="no-items">No specific items wanted</p>
          )}
        </div>

        {/* Contact Section */}
        <div className="card">
          <h3>Interested in This Trade?</h3>
          <div className="contact-section">
            <p>Contact {listing.username} on Steam to discuss this trade:</p>
            <div className="contact-actions">
              {listing.steam_trade_url ? (
                <a 
                  href={listing.steam_trade_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-large"
                >
                  <span>🔄</span>
                  Send Trade Offer
                </a>
              ) : (
                <a 
                  href={listing.profileurl || `https://steamcommunity.com/profiles/${listing.steam_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-large"
                >
                  <span>💬</span>
                  Contact on Steam
                </a>
              )}
              <a 
                href={listing.profileurl || `https://steamcommunity.com/profiles/${listing.steam_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <span>👤</span>
                Steam Profile
              </a>
              <a 
                href={`steam://friends/add/${listing.steam_id}`}
                className="btn btn-secondary"
              >
                <span>➕</span>
                Add Friend
              </a>
            </div>
            {listing.steam_trade_url ? (
              <p className="contact-note">
                <strong>✅ Direct Trade Offers Available:</strong> This user has configured their trade URL, 
                so you can send trade offers directly. Always verify trades through Steam's official trading system.
              </p>
            ) : (
              <p className="contact-note">
                <strong>⚠️ Trade URL Not Configured:</strong> This user hasn't set up direct trade offers. 
                You'll need to add them as a friend or contact them through their Steam profile to arrange a trade.
              </p>
            )}
            <p className="contact-note">
              <strong>Safety Reminder:</strong> Be cautious of scams and never trade outside of Steam's secure platform.
            </p>
          </div>
        </div>

        {/* Comments Section */}
        <div className="card">
          <CommentSection 
            targetType="listing" 
            targetId={listing.id} 
            user={user} 
          />
        </div>

        {/* Back to Listings */}
        <div className="back-navigation">
          <Link href="/listings" className="btn btn-secondary">
            ← Back to All Listings
          </Link>
        </div>
      </div>
    </div>
  );
}
