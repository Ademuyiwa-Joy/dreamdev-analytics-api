const express = require('express');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser')
const { Pool } = require('pg')
require('dotenv').config({ path: '../.env' })

const app = express()
app.use(express.json())

// I created my database manually in pgAdmin4 and i'm connecting to it here with pool
//also I’m using environment variables here to keep my DB credentials safe (healthy security practice)

const pool = new Pool({
    host: `${process.env.DB_HOST}`,
    user: `${process.env.DB_USER}`,
    password: `${process.env.DB_PASSWORD}`,
    database: `${process.env.DB_NAME}`,
    port: process.env.DB_PORT,
})

// next, creating the table and setting up the columns with the correct types
const createTable = async () => {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS merchant_activity (
      event_id UUID PRIMARY KEY,
      merchant_id VARCHAR(20),
      event_timestamp TIMESTAMP,
      product VARCHAR(50),
      event_type VARCHAR(50),
      amount NUMERIC(15,2),
      status VARCHAR(20),
      channel VARCHAR(20),
      region VARCHAR(50),
      merchant_tier VARCHAR(20)
    )`)
};

// csv import
const importCsvData = async () => {
    const dataDir = path.join(__dirname, "../data");
    if (!fs.existsSync(dataDir)) return console.log("No data folder found");

    const files = fs.readdirSync(dataDir).filter(f => f.endsWith(".csv"));
    let filesAlreadyProcessed = 0;

    for (const file of files) {
        const results = [];
        fs.createReadStream(path.join(dataDir, file))
            .pipe(csv())
            .on("data", (row) => {
                //for checking amount
                row.amount = parseFloat(row.amount) || 0;

                //checking timestamp
                if (!row.event_timestamp || isNaN(new Date(row.event_timestamp).getTime())) {
                    console.warn(`Skipping row with invalid timestamp in ${file}: ${row.event_id}`);
                    return; // Skipping rows with problem
                }

                // checking mandatory fields
                if (!row.event_id || !row.merchant_id || !row.product || !row.event_type || !row.status) {
                    console.warn(`Skipping row with missing required fields in ${file}: ${row.event_id}`);
                    return;
                }

                results.push(row);
            })
            .on("end", async () => {
                for (const row of results) {
                    try {
                        await pool.query(
                            `INSERT INTO merchant_activity (event_id, merchant_id, event_timestamp, product, event_type, amount, status, channel, region, merchant_tier) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) 
                            ON CONFLICT (event_id) DO NOTHING`,
                            [
                                row.event_id,
                                row.merchant_id,
                                row.event_timestamp,
                                row.product,
                                row.event_type,
                                row.amount,
                                row.status,
                                row.channel,
                                row.region,
                                row.merchant_tier,
                            ]
                        )
                    } catch (err) {
                        console.error(`Error inserting row from ${file}:`, err.message);
                    }
                }
                console.log(`Imported ${results.length} rows from ${file}`);
                filesAlreadyProcessed++;
                if (filesAlreadyProcessed === files.length) {
                    console.log("All CSV files have been imported successfully")
                }
            });
    }
};

//creating api endpoints

//my homepage api endpoint
app.get("/", (req, res) => {
    try {
        res.status(200).json({ message: "Welcomeeeeeeee" })
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
})

//here is api endpoint for top merchant
app.get("/analytics/top-merchant", async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT merchant_id, SUM(amount) AS total_volume
      FROM merchant_activity
      WHERE status='SUCCESS'
      GROUP BY merchant_id
      ORDER BY total_volume DESC
      LIMIT 1
    `);
        res.status(200).json(result.rows[0] || {});
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

//this is the endpoint for monthly qctive merchants
app.get("/analytics/monthly-active-merchants", async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT TO_CHAR(event_timestamp, 'YYYY-MM') AS month,
             COUNT(DISTINCT merchant_id) AS merchant_count
      FROM merchant_activity
      WHERE status='SUCCESS'
      GROUP BY month
      ORDER BY month
    `);
        const response = {};
        result.rows.forEach(r => (response[r.month] = parseInt(r.merchant_count)));
        res.status(200).json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

//here is endpoint for Product Adoption
app.get("/analytics/product-adoption", async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT product, COUNT(DISTINCT merchant_id) AS merchant_count
      FROM merchant_activity
      GROUP BY product
      ORDER BY merchant_count DESC
    `);
        const response = {};
        result.rows.forEach(r => (response[r.product] = parseInt(r.merchant_count)));
        res.status(200).json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

//KYC Funnel
app.get("/analytics/kyc-funnel", async (req, res) => {
    try {
        const stages = {
            documents_submitted: 'DOCUMENT_SUBMITTED',
            verifications_completed: 'VERIFICATION_COMPLETED',
            tier_upgrades: 'TIER_UPGRADE'
        };
        const response = {};
        for (const [key, type] of Object.entries(stages)) {
            const result = await pool.query(`
        SELECT COUNT(DISTINCT merchant_id) AS count
        FROM merchant_activity
        WHERE product='KYC' AND event_type=$1 AND status='SUCCESS'
      `, [type]);
            response[key] = parseInt(result.rows[0].count);
        }
        res.status(200).json(response);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// endpoint for failure Rates
app.get("/analytics/failure-rates", async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT product,
             ROUND(
               SUM(CASE WHEN status='FAILED' THEN 1 ELSE 0 END)::decimal
               /
               SUM(CASE WHEN status IN ('SUCCESS','FAILED') THEN 1 ELSE 0 END)::decimal
               * 100, 1
             ) AS failure_rate
      FROM merchant_activity
      GROUP BY product
      ORDER BY failure_rate DESC
    `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

//function for starting the server
const startServer = async () => {
    try {
        await createTable();
        await importCsvData();
        app.listen(8080, () => console.log('API is running on port 8080'));
    } catch (err) {
        console.error("Error occured in starting server:", err.message);
    }
};

startServer();