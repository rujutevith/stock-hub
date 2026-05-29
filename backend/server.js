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
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'SMS',
    port: 3306
});

db.connect(async (err) => {
    if (err) {
        console.error('Database connection failed:', err);
        console.log('Please check your MySQL credentials in .env file');
        process.exit(1);
    }
    console.log('Connected to MySQL database');
    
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
            console.log('Users table ready');
            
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
                                console.log('Default admin user created (username: admin, password: admin123)');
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
            category VARCHAR(50),
            quantityInStock INT DEFAULT 0,
            unitPrice DECIMAL(10,2),
            supplierName VARCHAR(100),
            dateReceived DATE
        )
    `;
    
    db.query(createProductTable, (err) => {
        if (err) {
            console.error('Error creating Product table:', err);
        } else {
            console.log('Product table ready');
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
            console.log('Warehouse table ready');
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
            console.log('StockTransaction table ready');
        }
    });
});

// Middleware to verify token
const authenticateToken = (req, res, next) => {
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
};

// ==================== AUTHENTICATION ENDPOINTS ====================

// Sign Up endpoint
app.post('/api/signup', async (req, res) => {
    const { username, password, email } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    if (password.length < 4) {
        return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }
    
    try {
        db.query('SELECT * FROM Users WHERE username = ?', [username], async (err, results) => {
            if (err) {
                return res.status(500).json({ error: 'Database error' });
            }
            
            if (results.length > 0) {
                return res.status(400).json({ error: 'Username already exists' });
            }
            
            const hashedPassword = await bcrypt.hash(password, 10);
            const insertQuery = 'INSERT INTO Users (username, password, email) VALUES (?, ?, ?)';
            db.query(insertQuery, [username, hashedPassword, email || null], (err, result) => {
                if (err) {
                    return res.status(500).json({ error: 'Error creating user' });
                }
                
                const token = jwt.sign(
                    { username: username, userId: result.insertId }, 
                    process.env.JWT_SECRET || 'your_secret_key_here', 
                    { expiresIn: '24h' }
                );
                
                res.status(201).json({ 
                    message: 'User created successfully', 
                    token, 
                    username 
                });
            });
        });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    db.query('SELECT * FROM Users WHERE username = ?', [username], async (err, results) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (results.length === 0) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        
        try {
            const validPassword = await bcrypt.compare(password, results[0].password);
            if (!validPassword) {
                return res.status(401).json({ error: 'Invalid username or password' });
            }
            
            const token = jwt.sign(
                { username: username, userId: results[0].userID }, 
                process.env.JWT_SECRET || 'your_secret_key_here', 
                { expiresIn: '24h' }
            );
            
            res.json({ 
                message: 'Login successful', 
                token, 
                username: username 
            });
        } catch (error) {
            res.status(500).json({ error: 'Internal server error' });
        }
    });
});

// ==================== PRODUCT ENDPOINTS (CRUD) ====================

// Create product
app.post('/api/products', authenticateToken, (req, res) => {
    console.log('Received product data:', req.body);
    
    const { productCode, productName, category, quantityInStock, unitPrice, supplierName, dateReceived } = req.body;
    
    if (!productCode || !productName) {
        return res.status(400).json({ error: 'Product code and name are required' });
    }
    
    const query = `INSERT INTO Product 
                   (productCode, productName, category, quantityInStock, unitPrice, supplierName, dateReceived) 
                   VALUES (?, ?, ?, ?, ?, ?, ?)`;
    
    const values = [
        productCode, 
        productName, 
        category || null, 
        quantityInStock || 0, 
        unitPrice || 0, 
        supplierName || null, 
        dateReceived || null
    ];
    
    db.query(query, values, (err, result) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Product added successfully', productCode });
    });
});

// Get all products
app.get('/api/products', authenticateToken, (req, res) => {
    db.query('SELECT * FROM Product ORDER BY productName', (err, results) => {
        if (err) {
            console.error('Error fetching products:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Update product
app.put('/api/products/:code', authenticateToken, (req, res) => {
    const { code } = req.params;
    const { productName, category, quantityInStock, unitPrice, supplierName, dateReceived } = req.body;
    
    const query = `UPDATE Product 
                   SET productName=?, category=?, quantityInStock=?, unitPrice=?, supplierName=?, dateReceived=? 
                   WHERE productCode=?`;
    
    db.query(query, [productName, category, quantityInStock, unitPrice, supplierName, dateReceived, code], (err, result) => {
        if (err) {
            console.error('Error updating product:', err);
            return res.status(500).json({ error: err.message });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Product not found' });
        }
        res.json({ message: 'Product updated successfully' });
    });
});

// Delete product
app.delete('/api/products/:code', authenticateToken, (req, res) => {
    const { code } = req.params;
    
    db.query('DELETE FROM Product WHERE productCode = ?', [code], (err, result) => {
        if (err) {
            console.error('Error deleting product:', err);
            return res.status(500).json({ error: err.message });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Product not found' });
        }
        res.json({ message: 'Product deleted successfully' });
    });
});

// ==================== WAREHOUSE ENDPOINTS (CRUD) ====================

// Create warehouse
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

// Get all warehouses
app.get('/api/warehouses', authenticateToken, (req, res) => {
    db.query('SELECT * FROM Warehouse ORDER BY warehouseName', (err, results) => {
        if (err) {
            console.error('Error fetching warehouses:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Update warehouse
app.put('/api/warehouses/:code', authenticateToken, (req, res) => {
    const { code } = req.params;
    const { warehouseName, warehouseLocation } = req.body;
    
    const query = 'UPDATE Warehouse SET warehouseName=?, warehouseLocation=? WHERE warehouseCode=?';
    db.query(query, [warehouseName, warehouseLocation, code], (err, result) => {
        if (err) {
            console.error('Error updating warehouse:', err);
            return res.status(500).json({ error: err.message });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Warehouse not found' });
        }
        res.json({ message: 'Warehouse updated successfully' });
    });
});

// Delete warehouse
app.delete('/api/warehouses/:code', authenticateToken, (req, res) => {
    const { code } = req.params;
    
    db.query('DELETE FROM Warehouse WHERE warehouseCode = ?', [code], (err, result) => {
        if (err) {
            console.error('Error deleting warehouse:', err);
            return res.status(500).json({ error: err.message });
        }
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Warehouse not found' });
        }
        res.json({ message: 'Warehouse deleted successfully' });
    });
});

// ==================== STOCK TRANSACTION ENDPOINTS (CRUD) ====================

// Create transaction
app.post('/api/transactions', authenticateToken, (req, res) => {
    const { transactionDate, quantityMoved, transactionType, productCode, warehouseCode } = req.body;
    
    if (!transactionDate || !quantityMoved || !productCode || !warehouseCode) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    // Check if product exists
    db.query('SELECT quantityInStock FROM Product WHERE productCode = ?', [productCode], (err, product) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (product.length === 0) {
            return res.status(404).json({ error: 'Product not found' });
        }
        
        // Check if warehouse exists
        db.query('SELECT * FROM Warehouse WHERE warehouseCode = ?', [warehouseCode], (err, warehouse) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            if (warehouse.length === 0) {
                return res.status(404).json({ error: 'Warehouse not found' });
            }
            
            // Check if enough stock for OUT transaction
            if (transactionType === 'OUT' && product[0].quantityInStock < quantityMoved) {
                return res.status(400).json({ error: 'Insufficient stock' });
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
    });
});

// Get all transactions
app.get('/api/transactions', authenticateToken, (req, res) => {
    const query = `
        SELECT t.*, p.productName, w.warehouseName 
        FROM StockTransaction t
        JOIN Product p ON t.productCode = p.productCode
        JOIN Warehouse w ON t.warehouseCode = w.warehouseCode
        ORDER BY t.transactionDate DESC, t.transactionID DESC
    `;
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Update transaction
app.put('/api/transactions/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const { transactionDate, quantityMoved, transactionType, productCode, warehouseCode } = req.body;
    
    db.query('SELECT * FROM StockTransaction WHERE transactionID = ?', [id], (err, oldTransaction) => {
        if (err || oldTransaction.length === 0) {
            return res.status(500).json({ error: 'Transaction not found' });
        }
        
        db.beginTransaction((err) => {
            if (err) return res.status(500).json({ error: err.message });
            
            // Reverse old transaction effect
            const reverseOld = oldTransaction[0].transactionType === 'IN'
                ? 'UPDATE Product SET quantityInStock = quantityInStock - ? WHERE productCode = ?'
                : 'UPDATE Product SET quantityInStock = quantityInStock + ? WHERE productCode = ?';
            
            db.query(reverseOld, [oldTransaction[0].quantityMoved, oldTransaction[0].productCode], (err) => {
                if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                
                const updateQuery = 'UPDATE StockTransaction SET transactionDate = ?, quantityMoved = ?, transactionType = ?, productCode = ?, warehouseCode = ? WHERE transactionID = ?';
                db.query(updateQuery, [transactionDate, quantityMoved, transactionType, productCode, warehouseCode, id], (err) => {
                    if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                    
                    // Apply new transaction effect
                    const applyNew = transactionType === 'IN'
                        ? 'UPDATE Product SET quantityInStock = quantityInStock + ? WHERE productCode = ?'
                        : 'UPDATE Product SET quantityInStock = quantityInStock - ? WHERE productCode = ?';
                    
                    db.query(applyNew, [quantityMoved, productCode], (err) => {
                        if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                        
                        db.commit((err) => {
                            if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                            res.json({ message: 'Transaction updated successfully' });
                        });
                    });
                });
            });
        });
    });
});

// Delete transaction
app.delete('/api/transactions/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    
    db.query('SELECT * FROM StockTransaction WHERE transactionID = ?', [id], (err, transaction) => {
        if (err || transaction.length === 0) {
            return res.status(500).json({ error: 'Transaction not found' });
        }
        
        db.beginTransaction((err) => {
            if (err) return res.status(500).json({ error: err.message });
            
            const reverseStock = transaction[0].transactionType === 'IN'
                ? 'UPDATE Product SET quantityInStock = quantityInStock - ? WHERE productCode = ?'
                : 'UPDATE Product SET quantityInStock = quantityInStock + ? WHERE productCode = ?';
            
            db.query(reverseStock, [transaction[0].quantityMoved, transaction[0].productCode], (err) => {
                if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                
                db.query('DELETE FROM StockTransaction WHERE transactionID = ?', [id], (err) => {
                    if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                    
                    db.commit((err) => {
                        if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                        res.json({ message: 'Transaction deleted successfully' });
                    });
                });
            });
        });
    });
});

// ==================== REPORTS ENDPOINTS ====================

// Daily report
app.get('/api/reports/daily', authenticateToken, (req, res) => {
    const query = `
        SELECT 
            p.productCode, 
            p.productName, 
            p.quantityInStock,
            COALESCE(SUM(CASE WHEN t.transactionType = 'IN' AND DATE(t.transactionDate) = CURDATE() THEN t.quantityMoved ELSE 0 END), 0) as stockIn,
            COALESCE(SUM(CASE WHEN t.transactionType = 'OUT' AND DATE(t.transactionDate) = CURDATE() THEN t.quantityMoved ELSE 0 END), 0) as stockOut
        FROM Product p
        LEFT JOIN StockTransaction t ON p.productCode = t.productCode AND DATE(t.transactionDate) = CURDATE()
        GROUP BY p.productCode, p.productName, p.quantityInStock
        ORDER BY p.productName
    `;
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Weekly report
app.get('/api/reports/weekly', authenticateToken, (req, res) => {
    const query = `
        SELECT 
            p.productCode, 
            p.productName, 
            p.quantityInStock,
            COALESCE(SUM(CASE WHEN t.transactionType = 'IN' AND YEARWEEK(t.transactionDate) = YEARWEEK(CURDATE()) THEN t.quantityMoved ELSE 0 END), 0) as stockIn,
            COALESCE(SUM(CASE WHEN t.transactionType = 'OUT' AND YEARWEEK(t.transactionDate) = YEARWEEK(CURDATE()) THEN t.quantityMoved ELSE 0 END), 0) as stockOut
        FROM Product p
        LEFT JOIN StockTransaction t ON p.productCode = t.productCode AND YEARWEEK(t.transactionDate) = YEARWEEK(CURDATE())
        GROUP BY p.productCode, p.productName, p.quantityInStock
        ORDER BY p.productName
    `;
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Monthly report
app.get('/api/reports/monthly', authenticateToken, (req, res) => {
    const query = `
        SELECT 
            p.productCode, 
            p.productName, 
            p.quantityInStock,
            COALESCE(SUM(CASE WHEN t.transactionType = 'IN' AND MONTH(t.transactionDate) = MONTH(CURDATE()) AND YEAR(t.transactionDate) = YEAR(CURDATE()) THEN t.quantityMoved ELSE 0 END), 0) as stockIn,
            COALESCE(SUM(CASE WHEN t.transactionType = 'OUT' AND MONTH(t.transactionDate) = MONTH(CURDATE()) AND YEAR(t.transactionDate) = YEAR(CURDATE()) THEN t.quantityMoved ELSE 0 END), 0) as stockOut
        FROM Product p
        LEFT JOIN StockTransaction t ON p.productCode = t.productCode AND MONTH(t.transactionDate) = MONTH(CURDATE()) AND YEAR(t.transactionDate) = YEAR(CURDATE())
        GROUP BY p.productCode, p.productName, p.quantityInStock
        ORDER BY p.productName
    `;
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// ==================== DASHBOARD STATISTICS ====================

app.get('/api/dashboard/stats', authenticateToken, (req, res) => {
    const queries = {
        totalProducts: 'SELECT COUNT(*) as count FROM Product',
        totalWarehouses: 'SELECT COUNT(*) as count FROM Warehouse',
        totalTransactions: 'SELECT COUNT(*) as count FROM StockTransaction',
        lowStock: 'SELECT COUNT(*) as count FROM Product WHERE quantityInStock < 10',
        recentTransactions: `
            SELECT t.*, p.productName, w.warehouseName 
            FROM StockTransaction t
            JOIN Product p ON t.productCode = p.productCode
            JOIN Warehouse w ON t.warehouseCode = w.warehouseCode
            ORDER BY t.transactionDate DESC 
            LIMIT 5
        `
    };
    
    const results = {};
    
    db.query(queries.totalProducts, (err, productCount) => {
        if (err) return res.status(500).json({ error: err.message });
        results.totalProducts = productCount[0].count;
        
        db.query(queries.totalWarehouses, (err, warehouseCount) => {
            if (err) return res.status(500).json({ error: err.message });
            results.totalWarehouses = warehouseCount[0].count;
            
            db.query(queries.totalTransactions, (err, transactionCount) => {
                if (err) return res.status(500).json({ error: err.message });
                results.totalTransactions = transactionCount[0].count;
                
                db.query(queries.lowStock, (err, lowStockCount) => {
                    if (err) return res.status(500).json({ error: err.message });
                    results.lowStockItems = lowStockCount[0].count;
                    
                    db.query(queries.recentTransactions, (err, recentTransactions) => {
                        if (err) return res.status(500).json({ error: err.message });
                        results.recentTransactions = recentTransactions;
                        res.json(results);
                    });
                });
            });
        });
    });
});

// ==================== START SERVER ====================

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`\n=================================`);
    console.log(`🚀 Server is running on port ${PORT}`);
    console.log(`📍 URL: http://localhost:${PORT}`);
    console.log(`=================================\n`);
    console.log('📋 Available Endpoints:');
    console.log('\n🔐 Authentication:');
    console.log('  POST   /api/signup              - Create new user');
    console.log('  POST   /api/login               - Login user');
    console.log('\n📦 Products:');
    console.log('  POST   /api/products            - Add new product');
    console.log('  GET    /api/products            - Get all products');
    console.log('  PUT    /api/products/:code      - Update product');
    console.log('  DELETE /api/products/:code      - Delete product');
    console.log('\n🏭 Warehouses:');
    console.log('  POST   /api/warehouses          - Add new warehouse');
    console.log('  GET    /api/warehouses          - Get all warehouses');
    console.log('  PUT    /api/warehouses/:code    - Update warehouse');
    console.log('  DELETE /api/warehouses/:code    - Delete warehouse');
    console.log('\n🔄 Transactions:');
    console.log('  POST   /api/transactions        - Add new transaction');
    console.log('  GET    /api/transactions        - Get all transactions');
    console.log('  PUT    /api/transactions/:id    - Update transaction');
    console.log('  DELETE /api/transactions/:id    - Delete transaction');
    console.log('\n📊 Reports:');
    console.log('  GET    /api/reports/daily       - Daily stock report');
    console.log('  GET    /api/reports/weekly      - Weekly stock report');
    console.log('  GET    /api/reports/monthly     - Monthly stock report');
    console.log('  GET    /api/dashboard/stats     - Dashboard statistics');
    console.log('\n=================================\n');
});