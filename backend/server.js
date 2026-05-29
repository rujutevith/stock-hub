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
    database: process.env.DB_NAME || 'SMS'
});

db.connect(async (err) => {
    if (err) {
        console.error('Database connection failed:', err);
        return;
    }
    console.log('Connected to MySQL database');
    
    // Create Users table without email column first
    const createUsersTable = `
        CREATE TABLE IF NOT EXISTS Users (
            userID INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `;
    
    db.query(createUsersTable, (err) => {
        if (err) {
            console.error('Error creating Users table:', err);
        } else {
            console.log('Users table ready');
            
            // Check if email column exists, add it if not
            db.query("SHOW COLUMNS FROM Users LIKE 'email'", (err, results) => {
                if (err) {
                    console.error('Error checking email column:', err);
                } else if (results.length === 0) {
                    db.query("ALTER TABLE Users ADD COLUMN email VARCHAR(100) NULL", (err) => {
                        if (err) {
                            console.error('Error adding email column:', err);
                        } else {
                            console.log('Email column added to Users table');
                        }
                    });
                }
            });
            
            // Insert default admin user if not exists
            const checkAdmin = 'SELECT * FROM Users WHERE username = ?';
            db.query(checkAdmin, ['admin'], async (err, results) => {
                if (err) {
                    console.error('Error checking admin user:', err);
                } else if (results.length === 0) {
                    const hashedPassword = await bcrypt.hash('admin123', 10);
                    const insertAdmin = 'INSERT INTO Users (username, password) VALUES (?, ?)';
                    db.query(insertAdmin, ['admin', hashedPassword], (err) => {
                        if (err) {
                            console.error('Error creating admin user:', err);
                        } else {
                            console.log('Default admin user created');
                        }
                    });
                }
            });
        }
    });
    
    // Create other tables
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
    
    const createWarehouseTable = `
        CREATE TABLE IF NOT EXISTS Warehouse (
            warehouseCode VARCHAR(50) PRIMARY KEY,
            warehouseName VARCHAR(100) NOT NULL,
            warehouseLocation VARCHAR(200)
        )
    `;
    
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
    
    db.query(createProductTable);
    db.query(createWarehouseTable);
    db.query(createStockTransactionTable);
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

// Sign Up endpoint (works with or without email)
app.post('/api/signup', async (req, res) => {
    const { username, password, email } = req.body;
    
    console.log('Signup attempt for:', username);
    
    // Validation
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    if (password.length < 4) {
        return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }
    
    try {
        // Check if user exists
        db.query('SELECT * FROM Users WHERE username = ?', [username], async (err, results) => {
            if (err) {
                console.error('Database error:', err);
                return res.status(500).json({ error: 'Database error: ' + err.message });
            }
            
            if (results.length > 0) {
                return res.status(400).json({ error: 'Username already exists' });
            }
            
            // Hash password
            const hashedPassword = await bcrypt.hash(password, 10);
            
            // Insert new user - check if email column exists
            db.query("SHOW COLUMNS FROM Users LIKE 'email'", (err, columns) => {
                let insertQuery;
                let params;
                
                if (columns && columns.length > 0) {
                    // Email column exists
                    insertQuery = 'INSERT INTO Users (username, password, email) VALUES (?, ?, ?)';
                    params = [username, hashedPassword, email || null];
                } else {
                    // Email column doesn't exist
                    insertQuery = 'INSERT INTO Users (username, password) VALUES (?, ?)';
                    params = [username, hashedPassword];
                }
                
                db.query(insertQuery, params, (err, result) => {
                    if (err) {
                        console.error('Error inserting user:', err);
                        return res.status(500).json({ error: 'Error creating user: ' + err.message });
                    }
                    
                    // Create token
                    const token = jwt.sign(
                        { username: username, userId: result.insertId }, 
                        process.env.JWT_SECRET || 'your_secret_key_here', 
                        { expiresIn: '24h' }
                    );
                    
                    console.log('User created successfully:', username);
                    res.status(201).json({ 
                        message: 'User created successfully', 
                        token, 
                        username 
                    });
                });
            });
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ error: 'Internal server error: ' + error.message });
    }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    
    console.log('Login attempt for:', username);
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    db.query('SELECT * FROM Users WHERE username = ?', [username], async (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error: ' + err.message });
        }
        
        if (results.length === 0) {
            console.log('User not found:', username);
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        
        try {
            const validPassword = await bcrypt.compare(password, results[0].password);
            if (!validPassword) {
                console.log('Invalid password for:', username);
                return res.status(401).json({ error: 'Invalid username or password' });
            }
            
            const token = jwt.sign(
                { username: username, userId: results[0].userID }, 
                process.env.JWT_SECRET || 'your_secret_key_here', 
                { expiresIn: '24h' }
            );
            
            console.log('Login successful for:', username);
            res.json({ 
                message: 'Login successful', 
                token, 
                username: username 
            });
        } catch (error) {
            console.error('Password comparison error:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });
});

// Product CRUD operations
app.post('/api/products', authenticateToken, (req, res) => {
    const { productCode, productName, category, quantityInStock, unitPrice, supplierName, dateReceived } = req.body;
    const query = 'INSERT INTO Product (productCode, productName, category, quantityInStock, unitPrice, supplierName, dateReceived) VALUES (?, ?, ?, ?, ?, ?, ?)';
    db.query(query, [productCode, productName, category, quantityInStock || 0, unitPrice || 0, supplierName, dateReceived], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Product added successfully', productCode });
    });
});

app.get('/api/products', authenticateToken, (req, res) => {
    db.query('SELECT * FROM Product', (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Warehouse CRUD operations
app.post('/api/warehouses', authenticateToken, (req, res) => {
    const { warehouseCode, warehouseName, warehouseLocation } = req.body;
    const query = 'INSERT INTO Warehouse (warehouseCode, warehouseName, warehouseLocation) VALUES (?, ?, ?)';
    db.query(query, [warehouseCode, warehouseName, warehouseLocation], (err, result) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ message: 'Warehouse added successfully' });
    });
});

app.get('/api/warehouses', authenticateToken, (req, res) => {
    db.query('SELECT * FROM Warehouse', (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Stock Transaction CRUD operations
app.post('/api/transactions', authenticateToken, (req, res) => {
    const { transactionDate, quantityMoved, transactionType, productCode, warehouseCode } = req.body;
    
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

app.put('/api/transactions/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const { transactionDate, quantityMoved, transactionType, productCode, warehouseCode } = req.body;
    
    db.query('SELECT * FROM StockTransaction WHERE transactionID = ?', [id], (err, oldTransaction) => {
        if (err || oldTransaction.length === 0) {
            return res.status(500).json({ error: 'Transaction not found' });
        }
        
        db.beginTransaction((err) => {
            if (err) return res.status(500).json({ error: err.message });
            
            const reverseOld = oldTransaction[0].transactionType === 'IN'
                ? 'UPDATE Product SET quantityInStock = quantityInStock - ? WHERE productCode = ?'
                : 'UPDATE Product SET quantityInStock = quantityInStock + ? WHERE productCode = ?';
            
            db.query(reverseOld, [oldTransaction[0].quantityMoved, oldTransaction[0].productCode], (err) => {
                if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                
                const updateQuery = 'UPDATE StockTransaction SET transactionDate = ?, quantityMoved = ?, transactionType = ?, productCode = ?, warehouseCode = ? WHERE transactionID = ?';
                db.query(updateQuery, [transactionDate, quantityMoved, transactionType, productCode, warehouseCode, id], (err) => {
                    if (err) return db.rollback(() => res.status(500).json({ error: err.message }));
                    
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

// Reports endpoints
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

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Backend server running on port ${PORT}`);
    console.log(`Server URL: http://localhost:${PORT}`);
    console.log('\nAvailable endpoints:');
    console.log('POST   /api/signup     - Create new user');
    console.log('POST   /api/login      - Login user');
    console.log('POST   /api/products   - Add product');
    console.log('GET    /api/products   - Get all products');
    console.log('POST   /api/warehouses - Add warehouse');
    console.log('GET    /api/warehouses - Get all warehouses');
    console.log('POST   /api/transactions - Add transaction');
    console.log('GET    /api/transactions - Get all transactions');
    console.log('PUT    /api/transactions/:id - Update transaction');
    console.log('DELETE /api/transactions/:id - Delete transaction');
    console.log('GET    /api/reports/daily - Daily report');
    console.log('GET    /api/reports/weekly - Weekly report');
    console.log('GET    /api/reports/monthly - Monthly report');
});