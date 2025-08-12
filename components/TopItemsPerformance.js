import { useState, useEffect } from 'react';
import ItemPriceHistoryChart from './ItemPriceHistoryChart';

export default function TopItemsPerformance({ inventory, prices }) {
  const [topItems, setTopItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [sortBy, setSortBy] = useState('value'); // 'value', 'change', 'percentage'

  useEffect(() => {
    if (inventory && prices) {
      calculateTopItems();
    }
  }, [inventory, prices, sortBy]);

  const calculateTopItems = () => {
    // Create items with price data and simulated performance
    const itemsWithPerformance = inventory.map(item => {
      const currentPrice = prices[item.asset_id] || 0;
      
      // Simulate price changes (in a real app, this would come from historical data)
      const simulatedChange = (Math.random() - 0.5) * 0.4 * currentPrice; // ±40% max change
      const previousPrice = currentPrice - simulatedChange;
      const changePercent = previousPrice > 0 ? (simulatedChange / previousPrice) * 100 : 0;
      
      return {
        ...item,
        currentPrice,
        previousPrice,
        priceChange: simulatedChange,
        changePercent,
        performance: changePercent > 0 ? 'gain' : changePercent < 0 ? 'loss' : 'neutral'
      };
    }).filter(item => item.currentPrice > 0); // Only include items with prices

    // Sort based on selected criteria
    let sortedItems = [...itemsWithPerformance];
    
    switch (sortBy) {
      case 'value':
        sortedItems.sort((a, b) => b.currentPrice - a.currentPrice);
        break;
      case 'change':
        sortedItems.sort((a, b) => Math.abs(b.priceChange) - Math.abs(a.priceChange));
        break;
      case 'percentage':
        sortedItems.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
        break;
      case 'gains':
        sortedItems = sortedItems.filter(item => item.changePercent > 0)
          .sort((a, b) => b.changePercent - a.changePercent);
        break;
      case 'losses':
        sortedItems = sortedItems.filter(item => item.changePercent < 0)
          .sort((a, b) => a.changePercent - b.changePercent);
        break;
      default:
        sortedItems.sort((a, b) => b.currentPrice - a.currentPrice);
    }

    // Take top 6 items
    setTopItems(sortedItems.slice(0, 6));
  };

  const formatPrice = (price) => {
    return `$${price.toFixed(2)}`;
  };

  const formatChange = (change, percent) => {
    const sign = change >= 0 ? '+' : '';
    return `${sign}${formatPrice(change)} (${sign}${percent.toFixed(1)}%)`;
  };

  const getPerformanceIcon = (performance) => {
    switch (performance) {
      case 'gain': return '📈';
      case 'loss': return '📉';
      default: return '➡️';
    }
  };

  if (!inventory || !prices || topItems.length === 0) {
    return (
      <div className="top-items-performance">
        <div className="top-items-header">
          <h3>Top Items Performance</h3>
        </div>
        <div className="loading-container">
          <div className="loading-spinner">
            <span style={{fontSize: '2rem'}}>🏆</span>
          </div>
          <p className="loading-text">Calculating item performance...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="top-items-performance">
      <div className="top-items-header">
        <h3>Top Items Performance</h3>
        <div className="performance-controls">
          <select 
            value={sortBy} 
            onChange={(e) => setSortBy(e.target.value)}
            className="filter-select"
          >
            <option value="value">Highest Value</option>
            <option value="change">Biggest Changes</option>
            <option value="percentage">Highest % Change</option>
            <option value="gains">Top Gainers</option>
            <option value="losses">Top Losers</option>
          </select>
        </div>
      </div>

      <div className="items-performance-grid">
        {topItems.map((item, index) => (
          <div 
            key={item.asset_id} 
            className={`performance-item ${selectedItem === item.asset_id ? 'selected' : ''}`}
            onClick={() => setSelectedItem(selectedItem === item.asset_id ? null : item.asset_id)}
          >
            <div className="performance-header">
              <div className="performance-icon">
                {item.image_url ? (
                  <img src={item.image_url} alt={item.skin_name} />
                ) : (
                  <span>🔫</span>
                )}
              </div>
              <div className="performance-info">
                <h4>{item.skin_name || item.market_hash_name}</h4>
                <div className="performance-stats">
                  <span className="performance-price">
                    {formatPrice(item.currentPrice)}
                  </span>
                  <span className={`performance-change ${item.performance}`}>
                    {getPerformanceIcon(item.performance)} {formatChange(item.priceChange, item.changePercent)}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="performance-details">
              <div className="detail-row">
                <span className="detail-label">Rank:</span>
                <span className="detail-value">#{index + 1}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Rarity:</span>
                <span className="detail-value">{item.rarity || 'Unknown'}</span>
              </div>
              {item.wear_condition && (
                <div className="detail-row">
                  <span className="detail-label">Condition:</span>
                  <span className="detail-value">{item.wear_condition}</span>
                </div>
              )}
              <div className="detail-row">
                <span className="detail-label">Tradable:</span>
                <span className={`detail-value ${item.tradable ? 'tradable' : 'not-tradable'}`}>
                  {item.tradable ? '✅ Yes' : '❌ No'}
                </span>
              </div>
            </div>

            {selectedItem === item.asset_id && (
              <div className="performance-chart">
                <ItemPriceHistoryChart 
                  itemName={item.skin_name || item.market_hash_name}
                  currentPrice={item.currentPrice}
                  showVolume={true}
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="performance-summary">
        <div className="summary-stats">
          <div className="summary-stat">
            <span className="summary-label">Total Items Analyzed:</span>
            <span className="summary-value">{inventory.length}</span>
          </div>
          <div className="summary-stat">
            <span className="summary-label">Items with Prices:</span>
            <span className="summary-value">{inventory.filter(item => prices[item.asset_id] > 0).length}</span>
          </div>
          <div className="summary-stat">
            <span className="summary-label">Avg Item Value:</span>
            <span className="summary-value">
              {formatPrice(inventory.reduce((sum, item) => sum + (prices[item.asset_id] || 0), 0) / inventory.length)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
