import { useState, useEffect } from 'react';
import Head from 'next/head';

export default function Store() {
  const [storeItems, setStoreItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchStoreItems();
  }, []);

  const fetchStoreItems = async () => {
    try {
      const response = await fetch('/api/store', {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        setStoreItems(data);
      } else {
        setError('Failed to fetch store items');
      }
    } catch (err) {
      setError('Error connecting to server');
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price) => {
    return `$${(price / 100).toFixed(2)}`;
  };

  const getRarityColor = (rarity) => {
    const colors = {
      'Consumer Grade': 'text-gray-400',
      'Industrial Grade': 'text-blue-400',
      'Mil-Spec': 'text-blue-600',
      'Restricted': 'text-purple-500',
      'Classified': 'text-pink-500',
      'Covert': 'text-red-500',
      'Contraband': 'text-yellow-500'
    };
    return colors[rarity] || 'text-gray-400';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white">
        <Head>
          <title>Store - SkinMax</title>
        </Head>
        <div className="container mx-auto px-4 py-8">
          <div className="flex justify-center items-center h-64">
            <div className="text-xl">Loading store inventory...</div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 text-white">
        <Head>
          <title>Store - SkinMax</title>
        </Head>
        <div className="container mx-auto px-4 py-8">
          <div className="flex justify-center items-center h-64">
            <div className="text-xl text-red-500">{error}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <Head>
        <title>Store - SkinMax</title>
      </Head>
      
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4">🏪 Store Inventory</h1>
          <p className="text-gray-300">Browse and purchase CS:GO skins from our store inventory</p>
        </div>

        <div className="mb-6">
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex justify-between items-center">
              <span className="text-lg font-semibold">Total Items Available: {storeItems.length}</span>
              <div className="flex space-x-4">
                <button className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg transition-colors">
                  Filter by Rarity
                </button>
                <button className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded-lg transition-colors">
                  Sort by Price
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {storeItems.map((item) => (
            <div key={item.id} className="bg-gray-800 rounded-lg p-6 hover:bg-gray-750 transition-colors">
              <div className="mb-4">
                <div className="w-full h-32 bg-gray-700 rounded-lg flex items-center justify-center mb-3">
                  <span className="text-gray-500">🎯 {item.skin_type}</span>
                </div>
                <h3 className="text-lg font-semibold mb-2">{item.skin_name}</h3>
                <p className="text-sm text-gray-400 mb-1">Type: {item.skin_type}</p>
                <p className={`text-sm font-medium mb-2 ${getRarityColor(item.rarity)}`}>
                  {item.rarity}
                </p>
              </div>
              
              <div className="flex justify-between items-center mb-4">
                <span className="text-2xl font-bold text-green-400">{formatPrice(item.price)}</span>
                <span className="text-sm text-gray-400">Qty: {item.quantity}</span>
              </div>
              
              <button className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-lg transition-colors font-medium">
                Purchase
              </button>
            </div>
          ))}
        </div>

        {storeItems.length === 0 && (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">🛒</div>
            <h2 className="text-2xl font-bold mb-2">No items available</h2>
            <p className="text-gray-400">Check back later for new inventory!</p>
          </div>
        )}
      </div>
    </div>
  );
}
