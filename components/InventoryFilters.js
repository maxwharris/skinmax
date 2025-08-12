export default function InventoryFilters({
  searchQuery,
  setSearchQuery,
  sortOption,
  setSortOption,
  filters,
  setFilters,
  inventory = [],
  placeholder = "Search inventory...",
  showItemsPerPage = false,
  itemsPerPage,
  setItemsPerPage
}) {
  // Get unique values for filter dropdowns from inventory
  const rarities = [...new Set(inventory.map(item => item.rarity).filter(Boolean))];
  const itemTypes = [...new Set(inventory.map(item => item.weapon).filter(Boolean))];
  const conditions = [...new Set(inventory.map(item => item.wear_condition).filter(Boolean))];

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  return (
    <div className="filters-section">
      <div className="search-row">
        <input
          type="text"
          placeholder={placeholder}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="search-input"
        />
      </div>

      <div className="filters-row">
        <select 
          value={sortOption} 
          onChange={(e) => setSortOption(e.target.value)}
          className="filter-select"
        >
          <option value="price_desc">Price High-Low</option>
          <option value="price_asc">Price Low-High</option>
          <option value="name_asc">Name A-Z</option>
          <option value="name_desc">Name Z-A</option>
          <option value="rarity_desc">Rarity High-Low</option>
          <option value="rarity_asc">Rarity Low-High</option>
          <option value="type_asc">Type A-Z</option>
          <option value="type_desc">Type Z-A</option>
        </select>

        <select 
          value={filters.rarity || ''} 
          onChange={(e) => handleFilterChange('rarity', e.target.value)}
          className="filter-select"
        >
          <option value="">All Rarities</option>
          {rarities.map(rarity => (
            <option key={rarity} value={rarity}>{rarity}</option>
          ))}
        </select>

        <select 
          value={filters.itemType || ''} 
          onChange={(e) => handleFilterChange('itemType', e.target.value)}
          className="filter-select"
        >
          <option value="">All Types</option>
          {itemTypes.map(type => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </div>

      <div className="filters-row">
        <select 
          value={filters.condition || ''} 
          onChange={(e) => handleFilterChange('condition', e.target.value)}
          className="filter-select"
        >
          <option value="">All Conditions</option>
          {conditions.map(condition => (
            <option key={condition} value={condition}>{condition}</option>
          ))}
        </select>

        <input
          type="number"
          placeholder="Min Price"
          value={filters.minPrice || ''}
          onChange={(e) => handleFilterChange('minPrice', e.target.value)}
          className="price-input"
        />

        <input
          type="number"
          placeholder="Max Price"
          value={filters.maxPrice || ''}
          onChange={(e) => handleFilterChange('maxPrice', e.target.value)}
          className="price-input"
        />

        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={filters.tradableOnly || false}
            onChange={(e) => handleFilterChange('tradableOnly', e.target.checked)}
          />
          Tradable Only
        </label>
      </div>

      {showItemsPerPage && (
        <div className="filters-row">
          <select 
            value={itemsPerPage} 
            onChange={(e) => setItemsPerPage(parseInt(e.target.value))}
            className="filter-select"
            style={{ maxWidth: '150px' }}
          >
            <option value={20}>Show 20 items</option>
            <option value={50}>Show 50 items</option>
            <option value={100}>Show 100 items</option>
            <option value={-1}>Show all items</option>
          </select>
        </div>
      )}
    </div>
  );
}
