const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const router = express.Router();

const SECRET_KEY = process.env.JWT_SECRET;

if (!SECRET_KEY) {
    throw new Error("JWT_SECRET is missing from .env file");
}

// Check user token
function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access denied"
        });
    }

    const token = authHeader.split(" ")[1];

    jwt.verify(token, SECRET_KEY, (err, decoded) => {
        if (err) {
            return res.status(401).json({
                message: "Invalid or expired token"
            });
        }

        req.user = decoded;
        next();
    });
}

// Allow doctors only
function doctorOnly(req, res, next) {
    if (!req.user || req.user.role !== "doctor") {
        return res.status(403).json({
            message: "Doctors only"
        });
    }

    next();
}

// Register
router.post("/register", (req, res) => {

    // Log request without exposing password
    console.log("REGISTER RECEIVED:", {
        name: req.body.name,
        email: req.body.email,
        role: req.body.role
    });

    const { name, email, password, role } = req.body;

    if (!name || !email || !password || !role) {
        return res.status(400).json({
            message: "All fields are required"
        });
    }

    if (!["student", "doctor"].includes(role)) {
        return res.status(400).json({
            message: "Invalid role"
        });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);

    const sql = `
        INSERT INTO users (name, email, password, role)
        VALUES (?, ?, ?, ?)
    `;

    req.app.locals.db.query(
        sql,
        [name, email, hashedPassword, role],
        (err, result) => {
            if (err) {
                console.log("Registration error:", err.message);

                return res.status(500).json({
                    message: "Registration failed"
                });
            }

            console.log("USER SAVED SUCCESSFULLY:", result.insertId);

            res.status(201).json({
                message: "Account created successfully"
            });
        }
    );
});

// Login
router.post("/login", (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({
            message: "Email and password are required"
        });
    }

    const sql = "SELECT * FROM users WHERE email = ?";

    req.app.locals.db.query(sql, [email], (err, results) => {
        if (err) {
            console.log("Login error:", err.message);

            return res.status(500).json({
                message: "Server error"
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: "Email not found"
            });
        }

        const user = results[0];

        const validPassword = bcrypt.compareSync(
            password,
            user.password
        );

        if (!validPassword) {
            return res.status(401).json({
                message: "Wrong password"
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                role: user.role
            },
            SECRET_KEY,
            {
                expiresIn: "1d"
            }
        );

        res.json({
            message: "Login successful",
            token: token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    });
});

// Get Profile
router.get("/profile", verifyToken, (req, res) => {
    const sql = `
        SELECT id, name, email, role
        FROM users
        WHERE id = ?
    `;

    req.app.locals.db.query(
        sql,
        [req.user.id],
        (err, results) => {
            if (err) {
                return res.status(500).json({
                    message: "Server error"
                });
            }

            if (results.length === 0) {
                return res.status(404).json({
                    message: "User not found"
                });
            }

            res.json({
                message: "Profile loaded successfully",
                user: results[0]
            });
        }
    );
});

// Edit Profile
router.put("/profile", verifyToken, (req, res) => {
    const { name, email } = req.body;

    if (!name || !email) {
        return res.status(400).json({
            message: "Name and email are required"
        });
    }

    const sql = `
        UPDATE users
        SET name = ?, email = ?
        WHERE id = ?
    `;

    req.app.locals.db.query(
        sql,
        [name, email, req.user.id],
        (err, result) => {
            if (err) {
                console.log("Profile update error:", err.message);

                return res.status(500).json({
                    message: "Profile update failed"
                });
            }

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "User not found"
                });
            }

            res.json({
                message: "Profile updated successfully"
            });
        }
    );
});

// Export
module.exports = {
    router,
    verifyToken,
    doctorOnly
};