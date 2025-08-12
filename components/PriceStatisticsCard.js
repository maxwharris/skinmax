import { useState, useEffect } from 'react';

export default function PriceStatisticsCard({ itemName, showDetailed = false }) {
  const [priceData, setPriceData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(showDetailed);

  useEffect(() => {
    if (itemName && (expanded || showDetailed)) {
      fetchPriceData();
    }
  }, [itemName, expanded, showDetailed]);

  const fetchPriceData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`http://localhost:3001/api/prices/item/${encodeURIComponent(itemName)}`);
      if (response.ok) {
        const data = await response.json();
        setPriceData(data);
      } else {
        setError('Price data not available');
      }
    } catch (error) {
      console.error('Error fetching price data:', error);
      setError('Failed to load price data');
    } finally {
      setLoading(false);
    }
  };

  const getTrendIcon = (trend) => {
    switch (trend) {
      case 'rising': return '📈';
      case 'falling': return '📉';
      default: return '➡️';
    }
  };

  const getTrendColor = (trend) => {
    switch (trend) {
      case 'rising': return '#4ade80';
      case 'falling': return '#f87171';
      default: return '#94a3b8';
    }
  };

  const getVolatilityColor = (volatility) => {
    switch (volatility) {
      case 'high': return '#f87171';
      case 'medium': return '#fbbf24';
      default: return '#4ade80';
    }
  };

  const formatPrice = (price) => {
    if (!price || price === 0) return 'N/A';
    return `$${price.toFixed(2)}`;
  };

  const formatChange = (change) => {
    if (!change || change === 0) return '0.00%';
    const sign = change > 0 ? '+' : '';
    return `${sign}${change.toFixed(2)}%`;
  };

  if (!itemName) return null;

  return (
    <div className="price-statistics-card">
      <div className="price-stats-header">
        <h4 className="price-stats-title">
          <span className="price-icon">💰</span>
          Price Analysis
        </h4>
        {!showDetailed && (
          <button 
            onClick={() => setExpanded(!expanded)}
            className="btn btn-ghost btn-sm"
          >
            {expanded ? 'Hide Details' : 'Show Details'}
          </button>
        )}
      </div>

      {(expanded || showDetailed) && (
        <>
          {loading && (
            <div className="price-stats-loading">
              <span className="loading-spinner">⏳</span>
              <span>Loading price data...</span>
            </div>
          )}

          {error && (
            <div className="price-stats-error">
              <span className="error-icon">⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {priceData && (
            <div className="price-stats-content">
              {/* Current Price Overview */}
              <div className="price-overview">
                <div className="current-price">
                  <span className="price-label">Current Price</span>
                  <span className="price-value primary">
                    {formatPrice(priceData.steam.last_24h || priceData.price)}
                  </span>
                </div>
                
                {priceData.analytics && (
                  <div className="price-trend">
                    <span 
                      className="trend-indicator"
                      style={{ color: getTrendColor(priceData.analytics.trend) }}
                    >
                      {getTrendIcon(priceData.analytics.trend)} {priceData.analytics.trend}
                    </span>
                    <span className="volatility-badge" style={{ 
                      backgroundColor: getVolatilityColor(priceData.analytics.volatility) + '20',
                      color: getVolatilityColor(priceData.analytics.volatility)
                    }}>
                      {priceData.analytics.volatility} volatility
                    </span>
                  </div>
                )}
              </div>

              {/* Steam Market History */}
              <div className="price-section">
                <h5 className="section-title">
                  <span className="platform-icon">🎮</span>
                  Steam Market History
                </h5>
                <div className="price-history-grid">
                  <div className="price-period">
                    <span className="period-label">24 Hours</span>
                    <span className="period-price">{formatPrice(priceData.steam.last_24h)}</span>
                    {priceData.analytics?.change_24h && (
                      <span className={`period-change ${priceData.analytics.change_24h >= 0 ? 'positive' : 'negative'}`}>
                        {formatChange(priceData.analytics.change_24h)}
                      </span>
                    )}
                  </div>
                  <div className="price-period">
                    <span className="period-label">7 Days</span>
                    <span className="period-price">{formatPrice(priceData.steam.last_7d)}</span>
                    {priceData.analytics?.change_7d && (
                      <span className={`period-change ${priceData.analytics.change_7d >= 0 ? 'positive' : 'negative'}`}>
                        {formatChange(priceData.analytics.change_7d)}
                      </span>
                    )}
                  </div>
                  <div className="price-period">
                    <span className="period-label">30 Days</span>
                    <span className="period-price">{formatPrice(priceData.steam.last_30d)}</span>
                    {priceData.analytics?.change_30d && (
                      <span className={`period-change ${priceData.analytics.change_30d >= 0 ? 'positive' : 'negative'}`}>
                        {formatChange(priceData.analytics.change_30d)}
                      </span>
                    )}
                  </div>
                  <div className="price-period">
                    <span className="period-label">90 Days</span>
                    <span className="period-price">{formatPrice(priceData.steam.last_90d)}</span>
                  </div>
                </div>
                {priceData.steam.volume > 0 && (
                  <div className="volume-info">
                    <span className="volume-label">24h Volume:</span>
                    <span className="volume-value">{priceData.steam.volume} sales</span>
                  </div>
                )}
              </div>

              {/* Platform Comparison */}
              <div className="price-section">
                <h5 className="section-title">
                  <span className="platform-icon">🏪</span>
                  Platform Comparison
                </h5>
                <div className="platform-prices">
                  {priceData.steam.last_24h > 0 && (
                    <div className="platform-price">
                      <span className="platform-name">Steam Market</span>
                      <span className="platform-value">{formatPrice(priceData.steam.last_24h)}</span>
                      <span className="platform-type">Market</span>
                    </div>
                  )}
                  {priceData.buff163?.starting_at > 0 && (
                    <div className="platform-price">
                      <span className="platform-name">Buff163</span>
                      <span className="platform-value">{formatPrice(priceData.buff163.starting_at)}</span>
                      <span className="platform-type">Marketplace</span>
                    </div>
                  )}
                  {priceData.csmoney?.price > 0 && (
                    <div className="platform-price">
                      <span className="platform-name">CSMoney</span>
                      <span className="platform-value">{formatPrice(priceData.csmoney.price)}</span>
                      <span className="platform-type">Instant</span>
                    </div>
                  )}
                  {priceData.skinport?.starting_at > 0 && (
                    <div className="platform-price">
                      <span className="platform-name">Skinport</span>
                      <span className="platform-value">{formatPrice(priceData.skinport.starting_at)}</span>
                      <span className="platform-type">Marketplace</span>
                    </div>
                  )}
                </div>

                {/* Best Buy/Sell Recommendations */}
                {priceData.analytics && (priceData.analytics.best_buy_platform || priceData.analytics.best_sell_platform) && (
                  <div className="trading-recommendations">
                    {priceData.analytics.best_buy_platform && (
                      <div className="recommendation buy">
                        <span className="rec-icon">💰</span>
                        <span className="rec-text">
                          Best to buy: <strong>{priceData.analytics.best_buy_platform.platform}</strong> 
                          ({formatPrice(priceData.analytics.best_buy_platform.price)})
                        </span>
                      </div>
                    )}
                    {priceData.analytics.best_sell_platform && (
                      <div className="recommendation sell">
                        <span className="rec-icon">💸</span>
                        <span className="rec-text">
                          Best to sell: <strong>{priceData.analytics.best_sell_platform.platform}</strong> 
                          ({formatPrice(priceData.analytics.best_sell_platform.price)})
                        </span>
                      </div>
                    )}
                    {priceData.analytics.price_spread > 0 && (
                      <div className="price-spread">
                        <span className="spread-label">Price Spread:</span>
                        <span className="spread-value">{formatPrice(priceData.analytics.price_spread)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Data Source */}
              <div className="price-stats-footer">
                <span className="data-source">
                  Data from CSGOTrader • Updated {new Date(priceData.last_updated).toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
