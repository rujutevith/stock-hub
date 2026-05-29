const mysql = require('mysql2');
require('dotenv').config();

const connection = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

connection.connect((err) => {
    if (err) {
        console.error('Error connecting to MySQL:', err);
    } else {
        console.log('Connected to MySQL successfully!');
        connection.query('SHOW TABLES', (err, results) => {
            if (err) {
                console.error('Error showing tables:', err);
            } else {
                console.log('Tables:', results);
            }
            connection.end();
        });
    }
});