import Link from 'next/link';
import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import TradeUrlReminderPopup from '../components/TradeUrlReminderPopup';

export default function Home() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showTradeUrlPopup, setShowTradeUrlPopup] = useState(false);
  const [recentListings, setRecentListings] = useState([]);
  const [listingsLoading, setListingsLoading] = useState(false);

  useEffect(() => {
    async function checkAuth() {
      try {
        const res = await fetch('http://localhost:3001/api/user', {
          credentials: 'include'
        });
        if (res.ok) {
          const userData = await res.json();
          setUser(userData);
          checkTradeUrlReminder();
        }
      } catch (error) {
        console.error('Auth check failed', error);
      } finally {
        setLoading(false);
      }
    }
    checkAuth();
    fetchRecentListings();
  }, []);

  const fetchRecentListings = async () => {
    setListingsLoading(true);
    try {
      const response = await fetch('http://localhost:3001/api/listings?limit=6&sort=newest', {
        credentials: 'include'
      });
      if (response.ok) {
        const data = await response.json();
        setRecentListings(data.listings || []);
      }
    } catch (error) {
      console.error('Error fetching recent listings:', error);
    } finally {
      setListingsLoading(false);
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
        
        // Show popup if no trade URL is set (with longer delay on home page)
        if (!hasTradeUrl) {
          setTimeout(() => {
            setShowTradeUrlPopup(true);
          }, 3000);
        }
      }
    } catch (error) {
      console.error('Error checking trade URL status:', error);
    }
  };

  if (loading) {
    return (
      <div className="page-wrapper">
        <div className="loading-container">
          <div className="loading-spinner">
            <span style={{color: 'white', fontSize: '1.5rem'}}>🎮</span>
          </div>
          <p className="loading-text">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <div className="container">
        <Navbar user={user} />
      </div>
      
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1}}>
        {/* Main Content */}
      <div style={{textAlign: 'center', marginBottom: '3rem'}}>
        <div style={{marginBottom: '1.5rem'}}>
          <div style={{
            width: '96px', 
            height: '96px', 
            margin: '0 auto 1rem', 
            background: 'linear-gradient(135deg, #000 0%, #333 100%)', 
            borderRadius: '16px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)'
          }}>
            <span style={{fontSize: '2.5rem', color: 'white'}}>🔫</span>
          </div>
        </div>
        <h1 style={{fontSize: '3.5rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '1rem'}}>
          SkinMax
        </h1>
        <p style={{fontSize: '1.25rem', color: 'var(--text-secondary)', maxWidth: '400px', margin: '0 auto'}}>
          Professional CS:GO skin inventory management with Steam integration
        </p>
      </div>
      
      {user ? (
        <div className="stats-card" style={{width: '100%', maxWidth: '500px'}}>
          <div style={{textAlign: 'center', marginBottom: '2rem'}}>
            <div style={{
              width: '64px', 
              height: '64px', 
              margin: '0 auto 1rem', 
              background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)', 
              borderRadius: '50%', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
            }}>
              <span style={{fontSize: '1.5rem', color: 'white'}}>👤</span>
            </div>
            <h2 style={{fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.5rem'}}>Welcome back!</h2>
            <p className="stats-value primary">{user.username}</p>
          </div>
          
          <div style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
            <Link href="/profile" className="btn btn-primary" style={{textAlign: 'center', textDecoration: 'none'}}>
              <span style={{marginRight: '0.5rem'}}>📦</span>
              View My Inventory
            </Link>
            <Link href="/trades" className="btn btn-success" style={{textAlign: 'center', textDecoration: 'none'}}>
              <span style={{marginRight: '0.5rem'}}>🔄</span>
              Create Trade
            </Link>
            <Link href="/listings" className="btn btn-info" style={{textAlign: 'center', textDecoration: 'none'}}>
              <span style={{marginRight: '0.5rem'}}>📋</span>
              Browse Listings
            </Link>
            <a href="http://localhost:3001/logout" className="btn btn-secondary" style={{textAlign: 'center', textDecoration: 'none'}}>
              <span style={{marginRight: '0.5rem'}}>🚪</span>
              Logout
            </a>
          </div>
        </div>
      ) : (
        <div className="stats-card" style={{width: '100%', maxWidth: '500px'}}>
          <div style={{textAlign: 'center', marginBottom: '2rem'}}>
            <div style={{
              width: '64px', 
              height: '64px', 
              margin: '0 auto 1rem', 
              background: 'linear-gradient(135deg, #6c757d 0%, #495057 100%)', 
              borderRadius: '50%', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
            }}>
              <span style={{fontSize: '1.5rem', color: 'white'}}>🔐</span>
            </div>
            <h2 style={{fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '1rem'}}>Get Started</h2>
            <p style={{color: 'var(--text-secondary)', lineHeight: '1.6'}}>
              Connect your Steam account to view and manage your CS:GO skin inventory with real-time pricing and professional portfolio tracking.
            </p>
          </div>
          
          <div style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
            <a href="http://localhost:3001/auth/steam" className="btn btn-primary" style={{textAlign: 'center', textDecoration: 'none'}}>
              <span style={{marginRight: '0.5rem'}}>🎮</span>
              Login with Steam
            </a>
            
            <div className="grid grid-cols-3" style={{paddingTop: '1rem', borderTop: '1px solid #f0f0f0'}}>
              <div style={{textAlign: 'center'}}>
                <div style={{
                  width: '32px', 
                  height: '32px', 
                  margin: '0 auto 0.5rem', 
                  background: '#e3f2fd', 
                  borderRadius: '6px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center'
                }}>
                  <span style={{fontSize: '0.875rem'}}>📊</span>
                </div>
                <p style={{fontSize: '0.75rem', color: 'var(--text-muted)'}}>Portfolio Tracking</p>
              </div>
              <div style={{textAlign: 'center'}}>
                <div style={{
                  width: '32px', 
                  height: '32px', 
                  margin: '0 auto 0.5rem', 
                  background: '#e8f5e8', 
                  borderRadius: '6px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center'
                }}>
                  <span style={{fontSize: '0.875rem'}}>💰</span>
                </div>
                <p style={{fontSize: '0.75rem', color: 'var(--text-muted)'}}>Real-time Pricing</p>
              </div>
              <div style={{textAlign: 'center'}}>
                <div style={{
                  width: '32px', 
                  height: '32px', 
                  margin: '0 auto 0.5rem', 
                  background: '#f3e5f5', 
                  borderRadius: '6px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center'
                }}>
                  <span style={{fontSize: '0.875rem'}}>🔒</span>
                </div>
                <p style={{fontSize: '0.75rem', color: 'var(--text-muted)'}}>Secure & Safe</p>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Recent Listings Section */}
      <div className="container" style={{marginTop: '3rem'}}>
        <div className="card">
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem'}}>
            <div>
              <h2>Recent Trade Listings</h2>
              <p style={{color: '#999', margin: 0}}>Latest trades from the community</p>
            </div>
            <Link href="/listings" className="btn btn-primary">
              View All Listings
            </Link>
          </div>

          {listingsLoading ? (
            <div className="loading-container">
              <div className="loading-spinner">
                <span style={{color: 'white', fontSize: '1.5rem'}}>📋</span>
              </div>
              <p className="loading-text">Loading recent listings...</p>
            </div>
          ) : recentListings.length > 0 ? (
            <div className="listings-grid">
              {recentListings.map(listing => (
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
              <h3 className="empty-title">No Recent Listings</h3>
              <p className="empty-message">No trade listings available at the moment.</p>
              {user && (
                <Link href="/trades" className="btn btn-primary">
                  Create Your First Listing
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Trade URL Reminder Popup */}
      {showTradeUrlPopup && user && (
        <TradeUrlReminderPopup 
          user={user} 
          onClose={() => setShowTradeUrlPopup(false)} 
        />
      )}
    </div>
  );
}
