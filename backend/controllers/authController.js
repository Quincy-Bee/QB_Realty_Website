
import User from "../models/User.js";
import jwt from "jsonwebtoken";

// =========================================
// GENERATE JWT
// =========================================

const generateToken = (user) => {
    return jwt.sign(
        {
            id: user._id,
            role: user.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: "7d"
        }
    );
};

// =========================================
// USER LOGIN
// =========================================

export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const user = await User.findOne({
            email: normalizedEmail
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        if (user.accountStatus !== "active") {
            return res.status(403).json({
                message: "This account is not active."
            });
        }

        const passwordMatches = await user.comparePassword(password);

        if (!passwordMatches) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        user.lastLogin = new Date();
        await user.save();

        const token = generateToken(user);

        return res.status(200).json({
            message: "Login successful.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                brokerage: user.brokerage,
                headshot: user.headshot,
                role: user.role,
                accountStatus: user.accountStatus,
                lastLogin: user.lastLogin
            }
        });
    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            message: "Unable to log in."
        });
    }
};

// =========================================
// GET CURRENT USER
// =========================================

export const getCurrentUser = async (req, res) => {
    try {
        const user = req.user;

        return res.status(200).json({
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                brokerage: user.brokerage,
                headshot: user.headshot,
                role: user.role,
                accountStatus: user.accountStatus,
                lastLogin: user.lastLogin
            }
        });
    } catch (error) {
        console.error("Get current user error:", error.message);

        return res.status(500).json({
            message: "Unable to retrieve account."
        });
    }
};
