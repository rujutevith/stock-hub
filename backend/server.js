const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Database connection
const db = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'king@90048T',
    database: process.env.DB_NAME || 'SMS'
});

db.connect(async (err) => {
    if (err) {
        console.error('Database connection failed:', err);
        console.log('\nPlease check:');
        console.log('1. MySQL is running');
        console.log('2. Database credentials in .env file are correct');
        console.log('3. Database "SMS" exists\n');
        return;
    }
    console.log('✅ Connected to MySQL database');
    
    // Create Users table
    const createUsersTable = `
        CREATE TABLE IF NOT EXISTS Users (
            userID INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            email VARCHAR(100),
            createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `;
    
    db.query(createUsersTable, (err) => {
        if (err) {
            console.error('Error creating Users table:', err);
        } else {
            console.log('✅ Users table ready');
            
            // Insert default admin user if not exists
            db.query('SELECT * FROM Users WHERE username = ?', ['admin'], async (err, results) => {
                if (err) {
                    console.error('Error checking admin user:', err);
                } else if (results.length === 0) {
                    const hashedPassword = await bcrypt.hash('admin123', 10);
                    db.query('INSERT INTO Users (username, password, email) VALUES (?, ?, ?)', 
                        ['admin', hashedPassword, 'admin@stockhub.com'], 
                        (err) => {
                            if (err) {
                                console.error('Error creating admin user:', err);
                            } else {
                                console.log('✅ Default admin user created (username: admin, password: admin123)');
                            }
                        }
                    );
                }
            });
        }
    });
    
    // Create Product table
    const createProductTable = `
        CREATE TABLE IF NOT EXISTS Product (
            productCode VARCHAR(50) PRIMARY KEY,
            productName VARCHAR(100) NOT NULL,
            quantityInStock INT DEFAULT 0,
            unitPrice DECIMAL(10,2)
        )
    `;
    
    db.query(createProductTable, (err) => {
        if (err) {
            console.error('Error creating Product table:', err);
        } else {
            console.log('✅ Product table ready');
        }
    });
    
    // Create Warehouse table
    const createWarehouseTable = `
        CREATE TABLE IF NOT EXISTS Warehouse (
            warehouseCode VARCHAR(50) PRIMARY KEY,
            warehouseName VARCHAR(100) NOT NULL,
            warehouseLocation VARCHAR(200)
        )
    `;
    
    db.query(createWarehouseTable, (err) => {
        if (err) {
            console.error('Error creating Warehouse table:', err);
        } else {
            console.log('✅ Warehouse table ready');
        }
    });
    
    // Create StockTransaction table
    const createStockTransactionTable = `
        CREATE TABLE IF NOT EXISTS StockTransaction (
            transactionID INT AUTO_INCREMENT PRIMARY KEY,
            transactionDate DATE NOT NULL,
            quantityMoved INT NOT NULL,
            transactionType ENUM('IN', 'OUT') NOT NULL,
            productCode VARCHAR(50),
            warehouseCode VARCHAR(50),
            FOREIGN KEY (productCode) REFERENCES Product(productCode) ON DELETE CASCADE,
            FOREIGN KEY (warehouseCode) REFERENCES Warehouse(warehouseCode) ON DELETE CASCADE
        )
    `;
    
    db.query(createStockTransactionTable, (err) => {
        if (err) {
            console.error('Error creating StockTransaction table:', err);
        } else {
            console.log('✅ StockTransaction table ready');
        }
    });
});

// ==================== AUTHENTICATION ENDPOINTS ====================

// Sign Up endpoint
app.post('/api/signup', async (req, res) => {
    console.log('📝 Signup request received:', req.body);
    
    const { username, password, email } = req.body;
    
    if (!username || !password) {
        console.log('❌ Missing username or password');
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    if (password.length < 4) {
        console.log('❌ Password too short');
        return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }
    
    try {
        db.query('SELECT * FROM Users WHERE username = ?', [username], async (err, results) => {
            if (err) {
                console.error('❌ Database error:', err);
                return res.status(500).json({ error: 'Database error' });
            }
            
            if (results.length > 0) {
                console.log('❌ Username already exists:', username);
                return res.status(400).json({ error: 'Username already exists' });
            }
            
            const hashedPassword = await bcrypt.hash(password, 10);
            const insertQuery = 'INSERT INTO Users (username, password, email) VALUES (?, ?, ?)';
            db.query(insertQuery, [username, hashedPassword, email || null], (err, result) => {
                if (err) {
                    console.error('❌ Error creating user:', err);
                    return res.status(500).json({ error: 'Error creating user' });
                }
                
                const token = jwt.sign(
                    { username: username, userId: result.insertId }, 
                    process.env.JWT_SECRET || 'your_secret_key_here', 
                    { expiresIn: '24h' }
                );
                
                console.log('✅ User created successfully:', username);
                res.status(201).json({ 
                    message: 'User created successfully', 
                    token, 
                    username 
                });
            });
        });
    } catch (error) {
        console.error('❌ Signup error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
    console.log('🔐 Login request received:', req.body.username);
    
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    db.query('SELECT * FROM Users WHERE username = ?', [username], async (err, results) => {
        if (err) {
            console.error('❌ Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (results.length === 0) {
            console.log('❌ User not found:', username);
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        
        try {
            const validPassword = await bcrypt.compare(password, results[0].password);
            if (!validPassword) {
                console.log('❌ Invalid password for:', username);
                return res.status(401).json({ error: 'Invalid username or password' });
            }
            
            const token = jwt.sign(
                { username: username, userId: results[0].userID }, 
                process.env.JWT_SECRET || 'your_secret_key_here', 
                { expiresIn: '24h' }
            );
            
            console.log('✅ Login successful for:', username);
            res.json({ 
                message: 'Login successful', 
                token, 
                username: username 
            });
        } catch (error) {
            console.error('❌ Login error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });
});

// Test endpoint
app.get('/api/test', (req, res) => {
    res.json({ message: 'Backend is working!' });
});

// ==================== PRODUCT ENDPOINTS ====================

app.post('/api/products', authenticateToken, (req, res) => {
    const { productCode, productName, quantityInStock, unitPrice } = req.body;
    
    if (!productCode || !productName) {
        return res.status(400).json({ error: 'Product code and name are required' });
    }
    
    const query = `INSERT INTO Product (productCode, productName, quantityInStock, unitPrice) VALUES (?, ?, ?, ?)`;
    db.query(query, [productCode, productName, quantityInStock || 0, unitPrice || 0], (err, result) => {
        if (err) {
            console.error('Error adding product:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Product added successfully', productCode });
    });
});

app.get('/api/products', authenticateToken, (req, res) => {
    db.query('SELECT * FROM Product ORDER BY productName', (err, results) => {
        if (err) {
            console.error('Error fetching products:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

app.put('/api/products/:code', authenticateToken, (req, res) => {
    const { code } = req.params;
    const { productName, quantityInStock, unitPrice } = req.body;
    
    const query = `UPDATE Product SET productName=?, quantityInStock=?, unitPrice=? WHERE productCode=?`;
    db.query(query, [productName, quantityInStock, unitPrice, code], (err, result) => {
        if (err) {
            console.error('Error updating product:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Product updated successfully' });
    });
});

app.delete('/api/products/:code', authenticateToken, (req, res) => {
    const { code } = req.params;
    
    db.query('DELETE FROM Product WHERE productCode = ?', [code], (err, result) => {
        if (err) {
            console.error('Error deleting product:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Product deleted successfully' });
    });
});

// ==================== WAREHOUSE ENDPOINTS ====================

app.post('/api/warehouses', authenticateToken, (req, res) => {
    const { warehouseCode, warehouseName, warehouseLocation } = req.body;
    
    if (!warehouseCode || !warehouseName) {
        return res.status(400).json({ error: 'Warehouse code and name are required' });
    }
    
    const query = 'INSERT INTO Warehouse (warehouseCode, warehouseName, warehouseLocation) VALUES (?, ?, ?)';
    db.query(query, [warehouseCode, warehouseName, warehouseLocation || null], (err, result) => {
        if (err) {
            console.error('Error adding warehouse:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Warehouse added successfully' });
    });
});

app.get('/api/warehouses', authenticateToken, (req, res) => {
    db.query('SELECT * FROM Warehouse ORDER BY warehouseName', (err, results) => {
        if (err) {
            console.error('Error fetching warehouses:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

app.put('/api/warehouses/:code', authenticateToken, (req, res) => {
    const { code } = req.params;
    const { warehouseName, warehouseLocation } = req.body;
    
    const query = 'UPDATE Warehouse SET warehouseName=?, warehouseLocation=? WHERE warehouseCode=?';
    db.query(query, [warehouseName, warehouseLocation, code], (err, result) => {
        if (err) {
            console.error('Error updating warehouse:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Warehouse updated successfully' });
    });
});

app.delete('/api/warehouses/:code', authenticateToken, (req, res) => {
    const { code } = req.params;
    
    db.query('DELETE FROM Warehouse WHERE warehouseCode = ?', [code], (err, result) => {
        if (err) {
            console.error('Error deleting warehouse:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Warehouse deleted successfully' });
    });
});

// ==================== TRANSACTION ENDPOINTS ====================

app.post('/api/transactions', authenticateToken, (req, res) => {
    const { transactionDate, quantityMoved, transactionType, productCode, warehouseCode } = req.body;
    
    if (!transactionDate || !quantityMoved || !productCode || !warehouseCode) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    db.beginTransaction((err) => {
        if (err) return res.status(500).json({ error: err.message });
        
        const insertQuery = 'INSERT INTO StockTransaction (transactionDate, quantityMoved, transactionType, productCode, warehouseCode) VALUES (?, ?, ?, ?, ?)';
        db.query(insertQuery, [transactionDate, quantityMoved, transactionType, productCode, warehouseCode], (err, result) => {
            if (err) {
                return db.rollback(() => res.status(500).json({ error: err.message }));
            }
            
            const updateStock = transactionType === 'IN' 
                ? 'UPDATE Product SET quantityInStock = quantityInStock + ? WHERE productCode = ?'
                : 'UPDATE Product SET quantityInStock = quantityInStock - ? WHERE productCode = ?';
            
            db.query(updateStock, [quantityMoved, productCode], (err, updateResult) => {
                if (err) {
                    return db.rollback(() => res.status(500).json({ error: err.message }));
                }
                db.commit((err) => {
                    if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                    res.json({ message: 'Transaction recorded successfully', transactionID: result.insertId });
                });
            });
        });
    });
});

app.get('/api/transactions', authenticateToken, (req, res) => {
    const query = `
        SELECT t.*, p.productName, w.warehouseName 
        FROM StockTransaction t
        JOIN Product p ON t.productCode = p.productCode
        JOIN Warehouse w ON t.warehouseCode = w.warehouseCode
        ORDER BY t.transactionDate DESC
    `;
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// ==================== REPORTS ENDPOINTS ====================

app.get('/api/reports/daily', authenticateToken, (req, res) => {
    const query = `
        SELECT 
            p.productCode, p.productName, p.quantityInStock,
            COALESCE(SUM(CASE WHEN t.transactionType = 'IN' AND DATE(t.transactionDate) = CURDATE() THEN t.quantityMoved ELSE 0 END), 0) as stockIn,
            COALESCE(SUM(CASE WHEN t.transactionType = 'OUT' AND DATE(t.transactionDate) = CURDATE() THEN t.quantityMoved ELSE 0 END), 0) as stockOut
        FROM Product p
        LEFT JOIN StockTransaction t ON p.productCode = t.productCode AND DATE(t.transactionDate) = CURDATE()
        GROUP BY p.productCode
    `;
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.get('/api/reports/weekly', authenticateToken, (req, res) => {
    const query = `
        SELECT 
            p.productCode, p.productName, p.quantityInStock,
            COALESCE(SUM(CASE WHEN t.transactionType = 'IN' AND YEARWEEK(t.transactionDate) = YEARWEEK(CURDATE()) THEN t.quantityMoved ELSE 0 END), 0) as stockIn,
            COALESCE(SUM(CASE WHEN t.transactionType = 'OUT' AND YEARWEEK(t.transactionDate) = YEARWEEK(CURDATE()) THEN t.quantityMoved ELSE 0 END), 0) as stockOut
        FROM Product p
        LEFT JOIN StockTransaction t ON p.productCode = t.productCode AND YEARWEEK(t.transactionDate) = YEARWEEK(CURDATE())
        GROUP BY p.productCode
    `;
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.get('/api/reports/monthly', authenticateToken, (req, res) => {
    const query = `
        SELECT 
            p.productCode, p.productName, p.quantityInStock,
            COALESCE(SUM(CASE WHEN t.transactionType = 'IN' AND MONTH(t.transactionDate) = MONTH(CURDATE()) AND YEAR(t.transactionDate) = YEAR(CURDATE()) THEN t.quantityMoved ELSE 0 END), 0) as stockIn,
            COALESCE(SUM(CASE WHEN t.transactionType = 'OUT' AND MONTH(t.transactionDate) = MONTH(CURDATE()) AND YEAR(t.transactionDate) = YEAR(CURDATE()) THEN t.quantityMoved ELSE 0 END), 0) as stockOut
        FROM Product p
        LEFT JOIN StockTransaction t ON p.productCode = t.productCode AND MONTH(t.transactionDate) = MONTH(CURDATE()) AND YEAR(t.transactionDate) = YEAR(CURDATE())
        GROUP BY p.productCode
    `;
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Middleware to verify token
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }
    
    jwt.verify(token, process.env.JWT_SECRET || 'your_secret_key_here', (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
}

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`\n=================================`);
    console.log(`🚀 Server is running on port ${PORT}`);
    console.log(`📍 URL: http://localhost:${PORT}`);
    console.log(`=================================\n`);
    console.log('📋 Available Endpoints:');
    console.log('  POST   /api/signup     - Create new user');
    console.log('  POST   /api/login      - Login user');
    console.log('  GET    /api/test       - Test endpoint');
    console.log('=================================\n');
}); 