import React, { useState } from 'react';
import axios from 'axios';

function WarehouseForm() {
  const [warehouse, setWarehouse] = useState({
    warehouseCode: '',
    warehouseName: '',
    warehouseLocation: ''
  });
  const [message, setMessage] = useState('');
  
  const handleChange = (e) => {
    setWarehouse({ ...warehouse, [e.target.name]: e.target.value });
  };
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    try {
      await axios.post('http://localhost:5000/api/warehouses', warehouse, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessage('Warehouse added successfully!');
      setWarehouse({
        warehouseCode: '',
        warehouseName: '',
        warehouseLocation: ''
      });
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setMessage('Error adding warehouse');
    }
  };
  
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-2xl font-bold mb-6">Add New Warehouse</h2>
      {message && (
        <div className={`mb-4 p-3 rounded ${message.includes('success') ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {message}
        </div>
      )}
      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Warehouse Code*</label>
            <input
              type="text"
              name="warehouseCode"
              value={warehouse.warehouseCode}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Warehouse Name*</label>
            <input
              type="text"
              name="warehouseName"
              value={warehouse.warehouseName}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Warehouse Location</label>
            <input
              type="text"
              name="warehouseLocation"
              value={warehouse.warehouseLocation}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>
        <div className="mt-6">
          <button
            type="submit"
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition"
          >
            Add Warehouse
          </button>
        </div>
      </form>
    </div>
  );
}

export default WarehouseForm;