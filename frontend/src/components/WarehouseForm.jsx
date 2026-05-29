import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';

const WarehouseForm = () => {
  const [warehouse, setWarehouse] = useState({
    warehouseCode: '',
    warehouseName: '',
    warehouseLocation: ''
  });
  const [warehouses, setWarehouses] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const formRef = useRef(null);

  useEffect(() => {
    fetchWarehouses();
  }, []);

  const fetchWarehouses = async () => {
    const token = localStorage.getItem('token');
    try {
      const response = await axios.get('http://localhost:5000/api/warehouses', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setWarehouses(response.data);
    } catch (err) {
      console.error('Error fetching warehouses:', err);
      showMessage('Error loading warehouses', 'error');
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
    setWarehouse({ ...warehouse, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!warehouse.warehouseCode || !warehouse.warehouseName) {
      showMessage('Warehouse code and name are required', 'error');
      return;
    }
    
    setLoading(true);
    const token = localStorage.getItem('token');
    
    try {
      if (editingId) {
        await axios.put(`http://localhost:5000/api/warehouses/${editingId}`, warehouse, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMessage('Warehouse updated successfully!', 'success');
      } else {
        await axios.post('http://localhost:5000/api/warehouses', warehouse, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMessage('Warehouse added successfully!', 'success');
      }
      
      resetForm();
      fetchWarehouses();
    } catch (err) {
      console.error('Error saving warehouse:', err);
      showMessage(err.response?.data?.error || 'Error saving warehouse', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (warehouseItem) => {
    setEditingId(warehouseItem.warehouseCode);
    setWarehouse({
      warehouseCode: warehouseItem.warehouseCode,
      warehouseName: warehouseItem.warehouseName,
      warehouseLocation: warehouseItem.warehouseLocation || ''
    });
    // Scroll to form smoothly
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDelete = async (warehouseCode, warehouseName) => {
    if (window.confirm(`Are you sure you want to delete "${warehouseName}"?`)) {
      setLoading(true);
      const token = localStorage.getItem('token');
      try {
        await axios.delete(`http://localhost:5000/api/warehouses/${warehouseCode}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMessage('Warehouse deleted successfully!', 'success');
        fetchWarehouses();
        if (editingId === warehouseCode) resetForm();
      } catch (err) {
        console.error('Error deleting warehouse:', err);
        showMessage('Error deleting warehouse', 'error');
      } finally {
        setLoading(false);
      }
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setWarehouse({
      warehouseCode: '',
      warehouseName: '',
      warehouseLocation: ''
    });
  };

  const filteredWarehouses = warehouses.filter(warehouse =>
    warehouse.warehouseName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    warehouse.warehouseCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Form Section - Compact */}
      <div ref={formRef} className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">
            {editingId ? 'Edit Warehouse' : 'Add New Warehouse'}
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Warehouse Code <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="warehouseCode"
                value={warehouse.warehouseCode}
                onChange={handleChange}
                disabled={editingId !== null}
                placeholder="e.g., WH001"
                className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent ${
                  editingId ? 'bg-gray-100 cursor-not-allowed' : ''
                }`}
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Warehouse Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="warehouseName"
                value={warehouse.warehouseName}
                onChange={handleChange}
                placeholder="e.g., Main Warehouse"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
              <input
                type="text"
                name="warehouseLocation"
                value={warehouse.warehouseLocation}
                onChange={handleChange}
                placeholder="e.g., Kigali"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              />
            </div>
          </div>
          
          <div className="mt-6 flex space-x-3">
            <button
              type="submit"
              disabled={loading}
              className={`px-6 py-2 rounded-md text-white font-medium transition ${
                loading 
                  ? 'bg-gray-400 cursor-not-allowed' 
                  : 'bg-sky-600 hover:bg-sky-700'
              }`}
            >
              {loading ? 'Processing...' : (editingId ? 'Update Warehouse' : 'Add Warehouse')}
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

      {/* Warehouses List Table */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Warehouses List</h2>
          <div className="flex space-x-3">
            <input
              type="text"
              placeholder="Search warehouses..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 w-64"
            />
          </div>
        </div>
        
        <div className="overflow-x-auto" style={{ maxHeight: '500px', overflowY: 'auto' }}>
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50 sticky top-0 z-10">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Code</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Location</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredWarehouses.map((warehouse) => (
                <tr key={warehouse.warehouseCode} className="hover:bg-gray-50 transition">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{warehouse.warehouseCode}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{warehouse.warehouseName}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {warehouse.warehouseLocation || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button
                      onClick={() => handleEdit(warehouse)}
                      className="text-sky-600 hover:text-sky-900 mr-3 transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(warehouse.warehouseCode, warehouse.warehouseName)}
                      className="text-red-600 hover:text-red-900 transition"
                    >
                      Delete
                    </button>
                   </td>
                 </tr>
              ))}
            </tbody>
          </table>
          {filteredWarehouses.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No warehouses found. Add your first warehouse above.
            </div>
          )}
        </div>
        <div className="mt-4 text-sm text-gray-500">
          Total Warehouses: {filteredWarehouses.length}
        </div>
      </div>
    </div>
  );
};

export default WarehouseForm;