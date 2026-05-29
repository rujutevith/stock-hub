import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';

const ProductForm = () => {
  const [product, setProduct] = useState({
    productCode: '',
    productName: '',
    quantityInStock: 0,
    unitPrice: 0
  });
  const [products, setProducts] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const formRef = useRef(null);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    const token = localStorage.getItem('token');
    try {
      const response = await axios.get('http://localhost:5000/api/products', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProducts(response.data);
    } catch (err) {
      console.error('Error fetching products:', err);
      showMessage('Error loading products', 'error');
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
    setProduct({ ...product, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!product.productCode || !product.productName) {
      showMessage('Product code and name are required', 'error');
      return;
    }
    
    setLoading(true);
    const token = localStorage.getItem('token');
    
    try {
      if (editingId) {
        await axios.put(`http://localhost:5000/api/products/${editingId}`, product, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMessage('Product updated successfully!', 'success');
      } else {
        await axios.post('http://localhost:5000/api/products', product, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMessage('Product added successfully!', 'success');
      }
      
      resetForm();
      fetchProducts();
    } catch (err) {
      console.error('Error saving product:', err);
      showMessage(err.response?.data?.error || 'Error saving product', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (productItem) => {
    setEditingId(productItem.productCode);
    setProduct({
      productCode: productItem.productCode,
      productName: productItem.productName,
      quantityInStock: productItem.quantityInStock,
      unitPrice: productItem.unitPrice
    });
    // Scroll to form smoothly
    if (formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDelete = async (productCode, productName) => {
    if (window.confirm(`Are you sure you want to delete "${productName}"?`)) {
      setLoading(true);
      const token = localStorage.getItem('token');
      try {
        await axios.delete(`http://localhost:5000/api/products/${productCode}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        showMessage('Product deleted successfully!', 'success');
        fetchProducts();
        if (editingId === productCode) resetForm();
      } catch (err) {
        console.error('Error deleting product:', err);
        showMessage('Error deleting product', 'error');
      } finally {
        setLoading(false);
      }
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setProduct({
      productCode: '',
      productName: '',
      quantityInStock: 0,
      unitPrice: 0
    });
  };

  const filteredProducts = products.filter(product =>
    product.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.productCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Form Section */}
      <div ref={formRef} className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">
            {editingId ? 'Edit Product' : 'Add New Product'}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Product Code <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="productCode"
                value={product.productCode}
                onChange={handleChange}
                disabled={editingId !== null}
                placeholder="e.g., PRD001"
                className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent ${
                  editingId ? 'bg-gray-100 cursor-not-allowed' : ''
                }`}
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Product Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="productName"
                value={product.productName}
                onChange={handleChange}
                placeholder="e.g., Laptop HP"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Quantity in Stock</label>
              <input
                type="number"
                name="quantityInStock"
                value={product.quantityInStock}
                onChange={handleChange}
                placeholder="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Unit Price (RWF)</label>
              <input
                type="number"
                step="0.01"
                name="unitPrice"
                value={product.unitPrice}
                onChange={handleChange}
                placeholder="0.00"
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
              {loading ? 'Processing...' : (editingId ? 'Update Product' : 'Add Product')}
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

      {/* Products List Table */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Products List</h2>
          <div className="flex space-x-3">
            <input
              type="text"
              placeholder="Search products..."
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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Stock</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price (RWF)</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredProducts.map((product) => (
                <tr key={product.productCode} className="hover:bg-gray-50 transition">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{product.productCode}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{product.productName}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                      product.quantityInStock < 10 
                        ? 'bg-red-100 text-red-800' 
                        : 'bg-green-100 text-green-800'
                    }`}>
                      {product.quantityInStock}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {new Intl.NumberFormat().format(product.unitPrice)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button
                      onClick={() => handleEdit(product)}
                      className="text-sky-600 hover:text-sky-900 mr-3 transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(product.productCode, product.productName)}
                      className="text-red-600 hover:text-red-900 transition"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredProducts.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No products found. Add your first product above.
            </div>
          )}
        </div>
        <div className="mt-4 text-sm text-gray-500">
          Total Products: {filteredProducts.length}
        </div>
      </div>
    </div>
  );
};

export default ProductForm;