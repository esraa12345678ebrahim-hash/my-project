require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mysql = require("mysql2");

const { router: authRoutes } = require("./routes/auth");

const app = express();

app.use(cors());
app.use(express.json());

// Log incoming requests
app.use((req, res, next) => {
    console.log("REQUEST:", req.method, req.url);
    next();
});

// Database connection
const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: process.env.DB-PASSWORD,
    database: "campus_hub"
});

app.locals.db = db;

db.connect((err) => {
    if (err) {
        console.log("Database connection failed:", err.message);
    } else {
        console.log("MySQL Connected Successfully!");
    }
});

// Auth routes
app.use("/api/auth", authRoutes);

// Test route
app.post("/test", (req, res) => {
    console.log("Test request received");
    res.json({ message: "Backend is working" });
});

// Home route
app.get("/", (req, res) => {
    res.send("Campus Hub Backend is running!");
});

// Start server
app.listen(3000, () => {
    console.log("Server running on port 3000");
});