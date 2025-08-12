import { useState, useEffect } from 'react';

export default function TradeUrlReminderPopup({ user, onClose }) {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const handleClose = () => {
    if (dontShowAgain) {
      // Store preference in localStorage
      localStorage.setItem('hideTradeUrlReminder', 'true');
    }
    onClose();
  };

  const handleAddNow = () => {
    handleClose();
    window.location.href = '/settings';
  };

  const handleGetTradeUrl = () => {
    window.open('https://steamcommunity.com/id/_____/tradeoffers/privacy', '_blank');
  };

  return (
    <div className="popup-overlay" onClick={handleClose}>
      <div className="popup-container" onClick={(e) => e.stopPropagation()}>
        <div className="popup-header">
          <div className="popup-icon">
            <span>🔗</span>
          </div>
          <h3>Complete Your Trading Setup</h3>
          <button className="popup-close" onClick={handleClose}>
            ×
          </button>
        </div>

        <div className="popup-content">
          <p className="popup-message">
            Hi <strong>{user?.username}</strong>! To enable direct trading with other users, 
            you'll need to add your Steam Trade URL to your profile.
          </p>

          <div className="popup-benefits">
            <div className="benefit-item">
              <span className="benefit-icon">⚡</span>
              <span>Receive trade offers instantly</span>
            </div>
            <div className="benefit-item">
              <span className="benefit-icon">🤝</span>
              <span>No need to add friends first</span>
            </div>
            <div className="benefit-item">
              <span className="benefit-icon">🛡️</span>
              <span>Secure Steam-verified trading</span>
            </div>
          </div>

          <div className="popup-actions">
            <button 
              onClick={handleGetTradeUrl}
              className="btn btn-primary"
            >
              🔗 Get My Steam Trade URL
            </button>
            <button 
              onClick={handleAddNow}
              className="btn btn-success"
            >
              ⚙️ Add to Settings
            </button>
          </div>

          <div className="popup-footer">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
              />
              <span className="checkbox-text">Don't show this again</span>
            </label>
            <button 
              onClick={handleClose}
              className="btn btn-ghost"
            >
              Maybe Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
