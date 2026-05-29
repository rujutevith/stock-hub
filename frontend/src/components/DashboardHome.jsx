import React, { useState, useEffect } from 'react';
import axios from 'axios';

const DashboardHome = () => {
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalWarehouses: 0,
    totalTransactions: 0,
    lowStockItems: 0
  });
  const [loading, setLoading] = useState(true);
  const [recentTransactions, setRecentTransactions] = useState([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    const token = localStorage.getItem('token');
    try {
      const [productsRes, warehousesRes, transactionsRes] = await Promise.all([
        axios.get('http://localhost:5000/api/products', { headers: { Authorization: `Bearer ${token}` } }),
        axios.get('http://localhost:5000/api/warehouses', { headers: { Authorization: `Bearer ${token}` } }),
        axios.get('http://localhost:5000/api/transactions', { headers: { Authorization: `Bearer ${token}` } })
      ]);

      const products = productsRes.data;
      const lowStock = products.filter(p => p.quantityInStock < 10).length;

      setStats({
        totalProducts: products.length,
        totalWarehouses: warehousesRes.data.length,
        totalTransactions: transactionsRes.data.length,
        lowStockItems: lowStock
      });

      setRecentTransactions(transactionsRes.data.slice(0, 5));
      setLoading(false);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setLoading(false);
    }
  };

  const statCards = [
    { title: 'Total Products', value: stats.totalProducts, icon: '📦', color: 'bg-blue-500' },
    { title: 'Total Warehouses', value: stats.totalWarehouses, icon: '🏭', color: 'bg-green-500' },
    { title: 'Total Transactions', value: stats.totalTransactions, icon: '🔄', color: 'bg-purple-500' },
    { title: 'Low Stock Items', value: stats.lowStockItems, icon: '⚠️', color: 'bg-red-500' }
  ];

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div>
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((card, index) => (
          <div key={index} className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">{card.title}</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{card.value}</p>
              </div>
              <div className={`${card.color} p-3 rounded-full text-white text-2xl`}>
                {card.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h3 className="text-xl font-bold text-gray-800 mb-4">Recent Transactions</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Warehouse</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quantity</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {recentTransactions.map((transaction, index) => (
                <tr key={index}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Date(transaction.transactionDate).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{transaction.productName}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{transaction.warehouseName}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{transaction.quantityMoved}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      transaction.transactionType === 'IN' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {transaction.transactionType === 'IN' ? 'Stock In' : 'Stock Out'}
                    </span>
                  </td>
                </tr>
              ))}
              {recentTransactions.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-6 py-4 text-center text-gray-500">
                    No transactions found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DashboardHome;