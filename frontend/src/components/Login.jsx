import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const Login = ({ setIsAuthenticated }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Clear all form fields
  const clearForm = () => {
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setEmail('');
    setError('');
    setSuccess('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    
    // Validation
    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password');
      setLoading(false);
      return;
    }
    
    try {
      const response = await axios.post('http://localhost:5000/api/login', { 
        username: username.trim(), 
        password: password.trim()
      });
      
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('username', response.data.username);
      setIsAuthenticated(true);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please check your credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    
    // Validation
    if (!username.trim()) {
      setError('Username is required');
      setLoading(false);
      return;
    }
    
    if (!password.trim()) {
      setError('Password is required');
      setLoading(false);
      return;
    }
    
    if (password.length < 4) {
      setError('Password must be at least 4 characters');
      setLoading(false);
      return;
    }
    
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }
    
    try {
      const response = await axios.post('http://localhost:5000/api/signup', { 
        username: username.trim(), 
        password: password.trim(),
        email: email.trim() || null
      });
      
      setSuccess('Account created successfully! Please login.');
      clearForm();
      setIsLogin(true); // Switch to login form after successful signup
      
    } catch (err) {
      setError(err.response?.data?.error || 'Signup failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const switchToLogin = () => {
    setIsLogin(true);
    clearForm();
  };

  const switchToSignup = () => {
    setIsLogin(false);
    clearForm();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-black flex items-center justify-center p-4">
      <div className="bg-white/10 backdrop-blur-lg rounded-2xl shadow-2xl p-8 w-full max-w-md border border-blue-500/20">
        <div className="text-center mb-8">
          <div className="inline-block p-3 bg-gradient-to-r from-sky-500 to-blue-600 rounded-full mb-4">
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">StockHub SMS</h1>
          <p className="text-blue-200">Stock Management System</p>
        </div>
        
        <div className="flex mb-6 border-b border-blue-500/30">
          <button
            onClick={switchToLogin}
            className={`flex-1 pb-2 text-center font-medium transition ${
              isLogin 
                ? 'text-sky-400 border-b-2 border-sky-400' 
                : 'text-gray-400 hover:text-blue-300'
            }`}
          >
            Login
          </button>
          <button
            onClick={switchToSignup}
            className={`flex-1 pb-2 text-center font-medium transition ${
              !isLogin 
                ? 'text-sky-400 border-b-2 border-sky-400' 
                : 'text-gray-400 hover:text-blue-300'
            }`}
          >
            Sign Up
          </button>
        </div>
        
        {/* Success Message */}
        {success && (
          <div className="mb-4 p-3 bg-green-500/20 border border-green-500/50 rounded-lg">
            <p className="text-green-300 text-sm">{success}</p>
          </div>
        )}
        
        {/* Error Message */}
        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg">
            <p className="text-red-300 text-sm">{error}</p>
          </div>
        )}
        
        <form onSubmit={isLogin ? handleLogin : handleSignup}>
          <div className="mb-4">
            <label className="block text-blue-200 text-sm font-bold mb-2">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-2 bg-white/10 border border-blue-500/30 rounded-lg text-white placeholder-blue-300/50 focus:outline-none focus:border-sky-400 transition"
              placeholder="Enter your username"
              autoComplete="off"
              autoFocus={false}
            />
          </div>
          
          {!isLogin && (
            <div className="mb-4">
              <label className="block text-blue-200 text-sm font-bold mb-2">
                Email (Optional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2 bg-white/10 border border-blue-500/30 rounded-lg text-white placeholder-blue-300/50 focus:outline-none focus:border-sky-400 transition"
                placeholder="Enter your email"
                autoComplete="off"
              />
            </div>
          )}
          
          <div className="mb-4">
            <label className="block text-blue-200 text-sm font-bold mb-2">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 bg-white/10 border border-blue-500/30 rounded-lg text-white placeholder-blue-300/50 focus:outline-none focus:border-sky-400 transition"
              placeholder={isLogin ? "Enter your password" : "Create a password (min 4 characters)"}
              autoComplete="off"
            />
          </div>
          
          {!isLogin && (
            <div className="mb-6">
              <label className="block text-blue-200 text-sm font-bold mb-2">
                Confirm Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2 bg-white/10 border border-blue-500/30 rounded-lg text-white placeholder-blue-300/50 focus:outline-none focus:border-sky-400 transition"
                placeholder="Confirm your password"
                autoComplete="off"
              />
            </div>
          )}
          
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-sky-500 to-blue-600 text-white font-bold py-2 px-4 rounded-lg hover:from-sky-600 hover:to-blue-700 transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                {isLogin ? 'Logging in...' : 'Creating account...'}
              </span>
            ) : (
              isLogin ? 'Login' : 'Create Account'
            )}
          </button>
        </form>
        
        <div className="mt-6 text-center">
          <p className="text-blue-300 text-sm">
            {isLogin ? "Don't have an account? " : "Already have an account? "}
            <button
              onClick={isLogin ? switchToSignup : switchToLogin}
              className="text-sky-400 hover:text-sky-300 font-medium"
            >
              {isLogin ? 'Sign Up' : 'Login'}
            </button>
          </p>
        </div>
        
        {/* Instructions */}
        <div className="mt-6 p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
          <p className="text-blue-300 text-xs text-center">
            {isLogin ? (
              <>Enter your username and password to login</>
            ) : (
              <>Fill all fields to create a new account. Password must be at least 4 characters.</>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;