import { useState } from 'react';

const ItemIcon = ({ 
  item, 
  size = 'medium', 
  onClick, 
  selected = false, 
  disabled = false, 
  showPrice = true, 
  showTooltip = true, 
  className = '' 
}) => {
  const [imageError, setImageError] = useState(false);
  const [tooltipVisible, setTooltipVisible] = useState(false);

  // Size configurations
  const sizeConfig = {
    small: { width: '48px', height: '48px', fontSize: '0.75rem' },
    medium: { width: '64px', height: '64px', fontSize: '0.875rem' },
    large: { width: '80px', height: '80px', fontSize: '1rem' },
    inventory: { width: '160px', height: '120px', fontSize: '0.875rem' }
  };

  const currentSize = sizeConfig[size] || sizeConfig.medium;

  // Extract item data with fallbacks
  const itemName = item?.skin_name || item?.market_hash_name || item?.name || 'Unknown Item';
  const itemPrice = item?.price || 0;
  const itemImage = item?.image_url;
  const itemRarity = item?.rarity;
  const itemCondition = item?.wear_condition;
  const itemType = item?.skin_type || item?.weapon;
  const isTradable = item?.tradable !== false;
  const floatValue = item?.float_value;
  const assetId = item?.asset_id || item?.search_id;

  // Handle click events
  const handleClick = (e) => {
    e.preventDefault();
    if (!disabled && onClick) {
      onClick(assetId, item);
    }
  };

  // Handle image error
  const handleImageError = () => {
    setImageError(true);
  };

  // Get rarity color
  const getRarityColor = (rarity) => {
    const rarityColors = {
      'Consumer Grade': '#b0c3d9',
      'Industrial Grade': '#5e98d9',
      'Mil-Spec Grade': '#4b69ff',
      'Restricted': '#8847ff',
      'Classified': '#d32ce6',
      'Covert': '#eb4b4b',
      'Extraordinary': '#e4ae39'
    };
    return rarityColors[rarity] || '#cccccc';
  };

  // Get condition color
  const getConditionColor = (condition) => {
    const conditionColors = {
      'Factory New': '#4CAF50',
      'Minimal Wear': '#8BC34A',
      'Field-Tested': '#FFC107',
      'Well-Worn': '#FF9800',
      'Battle-Scarred': '#F44336'
    };
    return conditionColors[condition] || '#cccccc';
  };

  return (
    <div 
      className={`item-icon-container ${size} ${selected ? 'selected' : ''} ${disabled ? 'disabled' : ''} ${className}`}
      onClick={handleClick}
      onMouseEnter={() => showTooltip && setTooltipVisible(true)}
      onMouseLeave={() => showTooltip && setTooltipVisible(false)}
      style={{
        width: currentSize.width,
        height: currentSize.height,
        cursor: disabled ? 'not-allowed' : (onClick ? 'pointer' : 'default')
      }}
    >
      {/* Item Image */}
      <div className="item-icon-image">
        {itemImage && !imageError ? (
          <img 
            src={itemImage} 
            alt={itemName}
            onError={handleImageError}
          />
        ) : (
          <span className="item-placeholder">🔫</span>
        )}
      </div>

      {/* Inventory size specific content */}
      {size === 'inventory' && (
        <div className="item-icon-details">
          <div className="item-icon-name">{itemName}</div>
          {showPrice && itemPrice > 0 && (
            <div className="item-icon-price">${itemPrice.toFixed(2)}</div>
          )}
          {disabled && <span className="disabled-label">Not Tradable</span>}
        </div>
      )}

      {/* Price Badge for non-inventory sizes */}
      {size !== 'inventory' && showPrice && itemPrice > 0 && (
        <div className="item-price-badge">
          ${itemPrice.toFixed(2)}
        </div>
      )}

      {/* Selection Indicator */}
      {selected && (
        <div className="selection-indicator">
          <span>✓</span>
        </div>
      )}

      {/* Disabled Overlay */}
      {disabled && (
        <div className="disabled-overlay">
          <span>🚫</span>
        </div>
      )}

      {/* Enhanced Tooltip */}
      {showTooltip && tooltipVisible && (
        <div className="item-tooltip-enhanced">
          <div className="tooltip-header">
            <div className="tooltip-image">
              {itemImage && !imageError ? (
                <img src={itemImage} alt={itemName} />
              ) : (
                <span className="tooltip-placeholder">🔫</span>
              )}
            </div>
            <div className="tooltip-title">
              <h4>{itemName}</h4>
              {itemType && <p className="tooltip-type">{itemType}</p>}
            </div>
          </div>

          <div className="tooltip-content">
            {/* Rarity */}
            {itemRarity && (
              <div className="tooltip-row">
                <span className="tooltip-label">Rarity:</span>
                <span 
                  className="tooltip-value rarity"
                  style={{ color: getRarityColor(itemRarity) }}
                >
                  {itemRarity}
                </span>
              </div>
            )}

            {/* Condition */}
            {itemCondition && (
              <div className="tooltip-row">
                <span className="tooltip-label">Condition:</span>
                <span 
                  className="tooltip-value condition"
                  style={{ color: getConditionColor(itemCondition) }}
                >
                  {itemCondition}
                </span>
              </div>
            )}

            {/* Float Value */}
            {floatValue && (
              <div className="tooltip-row">
                <span className="tooltip-label">Float:</span>
                <span className="tooltip-value">{floatValue.toFixed(6)}</span>
              </div>
            )}

            {/* Price */}
            {itemPrice > 0 && (
              <div className="tooltip-row price-row">
                <span className="tooltip-label">Market Price:</span>
                <span className="tooltip-value price">${itemPrice.toFixed(2)}</span>
              </div>
            )}

            {/* Tradable Status */}
            <div className="tooltip-row">
              <span className="tooltip-label">Tradable:</span>
              <span className={`tooltip-value ${isTradable ? 'tradable' : 'not-tradable'}`}>
                {isTradable ? '✓ Yes' : '✗ No'}
              </span>
            </div>

            {/* Asset ID for debugging */}
            {assetId && (
              <div className="tooltip-row asset-id">
                <span className="tooltip-label">ID:</span>
                <span className="tooltip-value">{assetId}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ItemIcon;
