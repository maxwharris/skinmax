import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Navbar from '../components/Navbar';

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({
    steam_trade_url: ''
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchUser();
    fetchSettings();
  }, []);

  const fetchUser = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/user', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      } else {
        router.push('/');
      }
    } catch (error) {
      console.error('Failed to fetch user', error);
      router.push('/');
    } finally {
      setLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/user/settings', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setSettings({
          steam_trade_url: data.settings.steam_trade_url || ''
        });
      } else if (res.status === 401) {
        // User not authenticated, redirect to login
        router.push('/');
      }
    } catch (error) {
      console.error('Failed to fetch settings', error);
      // If there's a network error or server issue, redirect to home
      router.push('/');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const res = await fetch('http://localhost:3001/api/user/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(settings)
      });

      // Check if response is JSON before parsing
      const contentType = res.headers.get('content-type');
      const isJson = contentType && contentType.includes('application/json');

      if (!isJson) {
        // Server returned HTML or other non-JSON content
        const textResponse = await res.text();
        console.error('Non-JSON response received:', {
          status: res.status,
          statusText: res.statusText,
          contentType: contentType,
          response: textResponse.substring(0, 500) // First 500 chars for debugging
        });

        if (res.status === 401) {
          setMessage({ type: 'error', text: 'Session expired. Please log in again.' });
          setTimeout(() => router.push('/'), 2000);
          return;
        }

        setMessage({ 
          type: 'error', 
          text: `Server error (${res.status}). Please check if the backend is running.` 
        });
        return;
      }

      const data = await res.json();

      if (res.ok) {
        setMessage({ type: 'success', text: 'Settings saved successfully!' });
        // Update settings with the response
        setSettings(prev => ({
          ...prev,
          steam_trade_url: data.settings.steam_trade_url || ''
        }));
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to save settings' });
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      
      // Provide more specific error messages
      if (error.name === 'SyntaxError' && error.message.includes('Unexpected token')) {
        setMessage({ 
          type: 'error', 
          text: 'Server returned invalid response. Please check if the backend server is running on port 3001.' 
        });
      } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
        setMessage({ 
          type: 'error', 
          text: 'Cannot connect to server. Please ensure the backend is running on port 3001.' 
        });
      } else {
        setMessage({ type: 'error', text: `Failed to save settings: ${error.message}` });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field, value) => {
    setSettings(prev => ({
      ...prev,
      [field]: value
    }));
    // Clear message when user starts typing
    if (message.text) {
      setMessage({ type: '', text: '' });
    }
  };

  const validateTradeUrl = (url) => {
    if (!url || !url.trim()) return true; // Empty is valid
    const pattern = /^https:\/\/steamcommunity\.com\/tradeoffer\/new\/\?partner=\d+&token=[a-zA-Z0-9_-]+$/;
    return pattern.test(url.trim());
  };

  const isTradeUrlValid = validateTradeUrl(settings.steam_trade_url);

  if (loading) {
    return (
      <div className="page-wrapper">
        <div className="loading-container">
          <div className="loading-spinner">
            <span style={{color: 'white', fontSize: '1.5rem'}}>⚙️</span>
          </div>
          <p className="loading-text">Loading settings...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="page-wrapper">
        <div className="loading-container">
          <p className="loading-text">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <div className="container">
        <Navbar user={user} />

        <div style={{ marginBottom: '2rem' }}>
          <h1>Profile Settings</h1>
          <p>Manage your account settings and trading preferences</p>
        </div>

        {/* User Info Card */}
        <div className="card">
          <h2>Account Information</h2>
          <div className="user-info-grid">
            <div className="user-info-item">
              <img 
                src={user.avatar || '/default-avatar.png'} 
                alt={user.username}
                className="settings-avatar"
              />
              <div>
                <h3>{user.username}</h3>
                <p className="steam-id">Steam ID: {user.steam_id}</p>
                {user.realname && (
                  <p className="real-name">Real Name: {user.realname}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Trading Settings */}
        <div className="card">
          <h2>Trading Settings</h2>
          <form onSubmit={handleSaveSettings}>
            <div className="form-group">
              <label htmlFor="steam_trade_url">
                <span className="label-text">Steam Trade URL</span>
                <span className="label-optional">(Optional)</span>
              </label>
              <input
                type="url"
                id="steam_trade_url"
                value={settings.steam_trade_url}
                onChange={(e) => handleInputChange('steam_trade_url', e.target.value)}
                placeholder="https://steamcommunity.com/tradeoffer/new/?partner=XXXXXXXXX&token=XXXXXXXX"
                className={`form-input ${!isTradeUrlValid ? 'error' : ''}`}
              />
              {!isTradeUrlValid && (
                <div className="form-error">
                  Please enter a valid Steam trade URL format
                </div>
              )}
              <div className="form-help">
                <h4>How to find your Steam Trade URL:</h4>
                <p>
                  <a 
                    href="https://steamcommunity.com/id/_____/tradeoffers/privacy" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                    style={{ marginBottom: '1rem', display: 'inline-block' }}
                  >
                    🔗 Get Your Steam Trade URL
                  </a>
                </p>
                <p className="help-note">
                  <strong>Instructions:</strong> Click the link above to go to your Steam trade offers privacy page. 
                  Copy the trade URL from the "Third-Party Sites" section and paste it in the field above.
                </p>
                <p className="help-note">
                  <strong>Why do we need this?</strong> Your trade URL allows other users to send you trade offers directly from listings, making trading faster and more convenient.
                </p>
              </div>
            </div>

            {/* Trade URL Status */}
            <div className="trade-url-status">
              {settings.steam_trade_url ? (
                <div className="status-item status-configured">
                  <span className="status-icon">✅</span>
                  <div>
                    <strong>Trade URL Configured</strong>
                    <p>Other users can send you trade offers directly from listings</p>
                  </div>
                </div>
              ) : (
                <div className="status-item status-not-configured">
                  <span className="status-icon">⚠️</span>
                  <div>
                    <strong>Trade URL Not Set</strong>
                    <p>Users will need to add you as a friend or visit your Steam profile to trade</p>
                  </div>
                </div>
              )}
            </div>

            {/* Message Display */}
            {message.text && (
              <div className={`form-message ${message.type}`}>
                <span className="message-icon">
                  {message.type === 'success' ? '✅' : '❌'}
                </span>
                {message.text}
              </div>
            )}

            {/* Save Button */}
            <div className="form-actions">
              <button 
                type="submit" 
                disabled={saving || !isTradeUrlValid}
                className="btn btn-primary"
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
              <button 
                type="button" 
                onClick={() => router.push('/profile')}
                className="btn btn-secondary"
              >
                Back to Profile
              </button>
            </div>
          </form>
        </div>

        {/* Privacy & Security */}
        <div className="card">
          <h2>Privacy & Security</h2>
          <div className="privacy-info">
            <div className="privacy-item">
              <span className="privacy-icon">🔒</span>
              <div>
                <h4>Data Security</h4>
                <p>Your Steam trade URL is stored securely and only used to facilitate direct trade offers. We never store your Steam login credentials.</p>
              </div>
            </div>
            <div className="privacy-item">
              <span className="privacy-icon">👥</span>
              <div>
                <h4>Public Information</h4>
                <p>Your Steam username, avatar, and trade listings are visible to other users. Your trade URL is only used for direct trade functionality.</p>
              </div>
            </div>
            <div className="privacy-item">
              <span className="privacy-icon">🛡️</span>
              <div>
                <h4>Trading Safety</h4>
                <p>Always verify trades through Steam's official trading system. Never trade outside of Steam's secure platform.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
