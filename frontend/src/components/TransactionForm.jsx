import React, { useState, useEffect } from 'react';
import axios from 'axios';

const TransactionForm = () => {
  const [transaction, setTransaction] = useState({
    transactionDate: '',
    quantityMoved: '',
    transactionType: 'IN',
    productCode: '',
    warehouseCode: ''
  });
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [loading, setLoading] = useState(false);
  
  useEffect(() => {
    fetchData();
    fetchTransactions();
  }, []);
  
  const fetchData = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    
    try {
      const [productsRes, warehousesRes] = await Promise.all([
        axios.get('http://localhost:5000/api/products', { 
          headers: { Authorization: `Bearer ${token}` } 
        }),
        axios.get('http://localhost:5000/api/warehouses', { 
          headers: { Authorization: `Bearer ${token}` } 
        })
      ]);
      setProducts(productsRes.data);
      setWarehouses(warehousesRes.data);
    } catch (err) {
      console.error('Error fetching data:', err);
      showMessage('Error loading products and warehouses', 'error');
    }
  };
  
  const fetchTransactions = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    
    try {
      const response = await axios.get('http://localhost:5000/api/transactions', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTransactions(response.data);
    } catch (err) {
      console.error('Error fetching transactions:', err);
      showMessage('Error loading transactions', 'error');
    }
  };
  
  const showMessage = (msg, type) => {
    setMessage(msg);
    setMessageType(type);
    setTimeout(() => {
      setMessage('');
      setMessageType('');
    }, 3000);
  };
  
  const handleChange = (e) => {
    setTransaction({ ...transaction, [e.target.name]: e.target.value });
  };
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!transaction.transactionDate) {
      showMessage('Please select transaction date', 'error');
      return;
    }
    if (!transaction.quantityMoved || transaction.quantityMoved <= 0) {
      showMessage('Please enter valid quantity', 'error');
      return;
    }
    if (!transaction.productCode) {
      showMessage('Please select a product', 'error');
      return;
    }
    if (!transaction.warehouseCode) {
      showMessage('Please select a warehouse', 'error');
      return;
    }
    
    setLoading(true);
    const token = localStorage.getItem('token');
    
    try {
      if (editingId) {
        await axios.put(`http://localhost:5000/api/transactions/${editingId}`, transaction, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMessage('Transaction updated successfully!', 'success');
      } else {
        await axios.post('http://localhost:5000/api/transactions', transaction, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMessage('Transaction recorded successfully!', 'success');
      }
      resetForm();
      await fetchTransactions();
      await fetchData(); // Refresh data to update stock quantities
    } catch (err) {
      console.error('Error saving transaction:', err);
      showMessage(err.response?.data?.error || 'Error saving transaction', 'error');
    } finally {
      setLoading(false);
    }
  };
  
  const handleEdit = (trans) => {
    setEditingId(trans.transactionID);
    setTransaction({
      transactionDate: trans.transactionDate.split('T')[0],
      quantityMoved: trans.quantityMoved,
      transactionType: trans.transactionType,
      productCode: trans.productCode,
      warehouseCode: trans.warehouseCode
    });
    // Scroll to form
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  const handleDelete = async (id, productName) => {
    if (window.confirm(`Are you sure you want to delete this transaction for ${productName}?`)) {
      setLoading(true);
      const token = localStorage.getItem('token');
      try {
        await axios.delete(`http://localhost:5000/api/transactions/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMessage('Transaction deleted successfully!', 'success');
        await fetchTransactions();
        await fetchData(); // Refresh data to update stock quantities
      } catch (err) {
        console.error('Error deleting transaction:', err);
        showMessage('Error deleting transaction', 'error');
      } finally {
        setLoading(false);
      }
    }
  };
  
  const resetForm = () => {
    setEditingId(null);
    setTransaction({
      transactionDate: '',
      quantityMoved: '',
      transactionType: 'IN',
      productCode: '',
      warehouseCode: ''
    });
  };
  
  const getProductName = (productCode) => {
    const product = products.find(p => p.productCode === productCode);
    return product ? product.productName : productCode;
  };
  
  const getWarehouseName = (warehouseCode) => {
    const warehouse = warehouses.find(w => w.warehouseCode === warehouseCode);
    return warehouse ? warehouse.warehouseName : warehouseCode;
  };
  
  return (
    <div className="space-y-6">
      {/* Form Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">
            {editingId ? 'Edit Transaction' : 'New Transaction'}
          </h2>
          {editingId && (
            <button
              onClick={resetForm}
              className="text-gray-600 hover:text-gray-800 font-medium"
            >
              Cancel Edit
            </button>
          )}
        </div>
        
        {/* Message Display */}
        {message && (
          <div className={`mb-4 p-3 rounded ${
            messageType === 'success' 
              ? 'bg-green-100 text-green-700 border border-green-200' 
              : 'bg-red-100 text-red-700 border border-red-200'
          }`}>
            {message}
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Transaction Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                name="transactionDate"
                value={transaction.transactionDate}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Quantity Moved <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="quantityMoved"
                value={transaction.quantityMoved}
                onChange={handleChange}
                placeholder="Enter quantity"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
                min="1"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Transaction Type <span className="text-red-500">*</span>
              </label>
              <select
                name="transactionType"
                value={transaction.transactionType}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              >
                <option value="IN">📥 Stock In (Receive)</option>
                <option value="OUT">📤 Stock Out (Dispatch)</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Product <span className="text-red-500">*</span>
              </label>
              <select
                name="productCode"
                value={transaction.productCode}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              >
                <option value="">Select Product</option>
                {products.map(product => (
                  <option key={product.productCode} value={product.productCode}>
                    {product.productName} (Stock: {product.quantityInStock})
                  </option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Warehouse <span className="text-red-500">*</span>
              </label>
              <select
                name="warehouseCode"
                value={transaction.warehouseCode}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              >
                <option value="">Select Warehouse</option>
                {warehouses.map(warehouse => (
                  <option key={warehouse.warehouseCode} value={warehouse.warehouseCode}>
                    {warehouse.warehouseName} - {warehouse.warehouseLocation}
                  </option>
                ))}
              </select>
            </div>
          </div>
          
          <div className="mt-6 flex space-x-3">
            <button
              type="submit"
              disabled={loading}
              className={`px-6 py-2 rounded-md text-white font-medium transition ${
                loading 
                  ? 'bg-gray-400 cursor-not-allowed' 
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {loading ? (
                <span className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </span>
              ) : (
                editingId ? 'Update Transaction' : 'Add Transaction'
              )}
            </button>
            
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-6 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 transition font-medium"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
      
      {/* Transactions List Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-2xl font-bold mb-6 text-gray-800">Transaction History</h2>
        
        {transactions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No transactions recorded yet. Add your first transaction above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Warehouse</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Quantity</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {transactions.map((trans) => (
                  <tr key={trans.transactionID} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(trans.transactionDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {trans.productName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {trans.warehouseName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {trans.quantityMoved}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        trans.transactionType === 'IN' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {trans.transactionType === 'IN' ? '📥 Stock In' : '📤 Stock Out'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleEdit(trans)}
                        className="text-blue-600 hover:text-blue-900 mr-3 transition"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(trans.transactionID, trans.productName)}
                        className="text-red-600 hover:text-red-900 transition"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        
        <div className="mt-4 text-sm text-gray-500">
          Total Transactions: {transactions.length}
        </div>
      </div>
    </div>
  );
};

export default TransactionForm;