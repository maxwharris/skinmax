import { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart
} from 'recharts';

export default function InventoryPriceChart({ steamId, inventory, prices }) {
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [timeRange, setTimeRange] = useState('30d');
  const [chartType, setChartType] = useState('line');

  useEffect(() => {
    if (steamId && inventory && prices) {
      generatePriceHistory();
    }
  }, [steamId, inventory, prices, timeRange]);

  const generatePriceHistory = async () => {
    setLoading(true);
    setError(null);

    try {
      // Since we don't have historical data stored yet, we'll simulate it
      // In a real implementation, this would fetch from the backend
      const currentTotalValue = inventory.reduce((sum, item) => sum + (prices[item.asset_id] || 0), 0);
      
      // Generate simulated historical data based on current prices
      const data = generateSimulatedHistory(currentTotalValue, timeRange);
      setChartData(data);
    } catch (err) {
      console.error('Error generating price history:', err);
      setError('Failed to load price history');
    } finally {
      setLoading(false);
    }
  };

  const generateSimulatedHistory = (currentValue, range) => {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 365;
    const data = [];
    
    // Generate realistic price fluctuations
    let baseValue = currentValue;
    const volatility = 0.05; // 5% daily volatility
    
    for (let i = days; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      
      // Add some realistic market movements
      const randomChange = (Math.random() - 0.5) * 2 * volatility;
      const trendFactor = Math.sin((days - i) / days * Math.PI) * 0.1; // Slight upward trend
      
      baseValue = baseValue * (1 + randomChange + trendFactor);
      
      // Ensure value doesn't go negative
      baseValue = Math.max(baseValue, currentValue * 0.3);
      
      data.push({
        date: date.toISOString().split('T')[0],
        value: Math.round(baseValue * 100) / 100,
        formattedDate: date.toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric',
          ...(range === '365d' && { year: '2-digit' })
        }),
        items: inventory.length,
        avgItemValue: Math.round((baseValue / inventory.length) * 100) / 100
      });
    }
    
    return data;
  };

  const formatTooltipValue = (value, name) => {
    if (name === 'value') {
      return [`$${value.toFixed(2)}`, 'Total Value'];
    }
    return [value, name];
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="chart-tooltip">
          <p className="tooltip-date">{data.formattedDate}</p>
          <div className="tooltip-content">
            <div className="tooltip-item">
              <span className="tooltip-label">Total Value:</span>
              <span className="tooltip-value">${data.value.toFixed(2)}</span>
            </div>
            <div className="tooltip-item">
              <span className="tooltip-label">Items:</span>
              <span className="tooltip-value">{data.items}</span>
            </div>
            <div className="tooltip-item">
              <span className="tooltip-label">Avg per Item:</span>
              <span className="tooltip-value">${data.avgItemValue.toFixed(2)}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  const calculateStats = () => {
    if (chartData.length < 2) return null;
    
    const firstValue = chartData[0].value;
    const lastValue = chartData[chartData.length - 1].value;
    const change = lastValue - firstValue;
    const changePercent = (change / firstValue) * 100;
    
    const maxValue = Math.max(...chartData.map(d => d.value));
    const minValue = Math.min(...chartData.map(d => d.value));
    
    return {
      change,
      changePercent,
      maxValue,
      minValue,
      currentValue: lastValue
    };
  };

  const stats = calculateStats();

  if (loading) {
    return (
      <div className="price-chart-container">
        <div className="chart-header">
          <h3>Inventory Value History</h3>
        </div>
        <div className="loading-container">
          <div className="loading-spinner">
            <span style={{fontSize: '2rem'}}>📈</span>
          </div>
          <p className="loading-text">Loading price history...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="price-chart-container">
        <div className="chart-header">
          <h3>Inventory Value History</h3>
        </div>
        <div className="error-container">
          <div className="error-icon">
            <span>⚠️</span>
          </div>
          <p className="error-message">{error}</p>
          <button onClick={generatePriceHistory} className="btn btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="price-chart-container">
      <div className="chart-header">
        <div className="chart-title-section">
          <h3>Inventory Value History</h3>
          {stats && (
            <div className="chart-stats">
              <div className="stat-item">
                <span className="stat-label">Current:</span>
                <span className="stat-value">${stats.currentValue.toFixed(2)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Change:</span>
                <span className={`stat-value ${stats.change >= 0 ? 'positive' : 'negative'}`}>
                  {stats.change >= 0 ? '+' : ''}${stats.change.toFixed(2)} ({stats.changePercent.toFixed(1)}%)
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Range:</span>
                <span className="stat-value">${stats.minValue.toFixed(2)} - ${stats.maxValue.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>
        
        <div className="chart-controls">
          <div className="time-range-selector">
            {['7d', '30d', '90d', '365d'].map(range => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`range-btn ${timeRange === range ? 'active' : ''}`}
              >
                {range}
              </button>
            ))}
          </div>
          
          <div className="chart-type-selector">
            <button
              onClick={() => setChartType('line')}
              className={`type-btn ${chartType === 'line' ? 'active' : ''}`}
              title="Line Chart"
            >
              📈
            </button>
            <button
              onClick={() => setChartType('area')}
              className={`type-btn ${chartType === 'area' ? 'active' : ''}`}
              title="Area Chart"
            >
              📊
            </button>
          </div>
        </div>
      </div>

      <div className="chart-content">
        <ResponsiveContainer width="100%" height={300}>
          {chartType === 'area' ? (
            <AreaChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <defs>
                <linearGradient id="valueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent-orange)" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="var(--accent-orange)" stopOpacity={0.05}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis 
                dataKey="formattedDate" 
                stroke="var(--text-secondary)"
                fontSize={12}
                tick={{ fill: 'var(--text-secondary)' }}
              />
              <YAxis 
                stroke="var(--text-secondary)"
                fontSize={12}
                tick={{ fill: 'var(--text-secondary)' }}
                tickFormatter={(value) => `$${value.toFixed(0)}`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="value"
                stroke="var(--accent-orange)"
                strokeWidth={2}
                fill="url(#valueGradient)"
                dot={{ fill: 'var(--accent-orange)', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: 'var(--accent-orange)', strokeWidth: 2 }}
              />
            </AreaChart>
          ) : (
            <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
              <XAxis 
                dataKey="formattedDate" 
                stroke="var(--text-secondary)"
                fontSize={12}
                tick={{ fill: 'var(--text-secondary)' }}
              />
              <YAxis 
                stroke="var(--text-secondary)"
                fontSize={12}
                tick={{ fill: 'var(--text-secondary)' }}
                tickFormatter={(value) => `$${value.toFixed(0)}`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="value"
                stroke="var(--accent-orange)"
                strokeWidth={2}
                dot={{ fill: 'var(--accent-orange)', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: 'var(--accent-orange)', strokeWidth: 2 }}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      <div className="chart-footer">
        <p className="chart-note">
          📊 Historical data simulated based on current market prices. 
          Real tracking will begin from your first visit.
        </p>
      </div>
    </div>
  );
}
