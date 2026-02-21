Name: Joy Oluwatobi Ademuyiwa

*What this project is all about

This is a REST API that analyzes merchant activity data for moniepoint, it provides some useful insights about transactions, product usage and performance  

It can tell you things like:  

-Which merchant has the highest total transactions  
-How many merchants were active each month  
- How merchants use different products  
- KYC verification progress  
- Failure rates per product  

All data comes from CSV files and is stored in PostgreSQL 
The API runs on port 8080

*For Getting Started

1. Things you need

Make sure you have:  

- Node.js v18+  
- Postgresql installed  
- pgAdmin4 (optional, for managing the database. I use it, it will make your life better)  

2. Creating Database

Before running the API, create a PostgreSQL database manually. For example:  

Database name: `moniepoint`  
User: `postgres` (or your DB user, postgres is the default, incase you're not sure)  
Password: your DB password  

The API will then automatically create the table `merchant_activity`, if it doesn't exist.

3. Clone & Setup Project

in bash
git clone <your-repo-url>
cd <your-repo-folder>
npm install

4. Add Environment Variables

Create a .env file in the root folder with your own DB credentials:
DB_HOST=localhost
DB_USER=postgres
DB_PASS=yourpassword
DB_NAME=maybeMoniepoint
DB_PORT=5432

5. Add CSV Data

Download the CSV files from the starter pack and put them in a folder called data inside the project

*Upon Running the API
You should see logs like this:

    Imported 432 rows from activities_0000000.csv
    ...
    Analytics API running on port 8080

Telling you that the CSV files are already being imported and the API is running

*Testing the Endpoints

Try the following commands (I use Postman, you can too):
    http://localhost:8080/analytics/top-merchant
    http://localhost:8080/analytics/monthly-active-merchants
    http://localhost:8080/analytics/product-adoption
    http://localhost:8080/analytics/kyc-funnel
    http://localhost:8080/analytics/failure-rates

all responses are in JSON format

*Some Assumptions

    Rows with empty or invalid timestamps are skipped

    Rows missing srequired fields like (event_id, merchant_id, product, event_type, status) are skipped

    the Monetary values are stored with 2 decimal places

    Percentages rounded to 1 decimal place

    Database must exist manually, the API only creates the table, not the database.

    You can start testing endpoints even while CSV files are still importing, results may just be partial until all the files finish.

*How I built it

I used node.js with express for the API and PostgreSql for the database
The CSV files are read using csv-parser and inserted into psql using node-postgres (pg)

I created the database manually in pgAdmin4 and connected to it with environment variables for security purposes

The API automatically creates the table and columns if they don't already exist

Each endpoint queries the database to return insights in JSON format
