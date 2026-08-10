const bcrypt = require("bcryptjs");

const User = require("../models/User");
const DeliveryPartner = require("../models/DeliveryPartner");

const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require("../utils/jwt");

const generateTokens = (id, role) => {
    const payload = {
        id: id.toString(),
        role
    };
    return {
        accessToken: generateAccessToken(payload),
        refreshToken: generateRefreshToken(payload),
    };
};

const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const setRefreshCookie = (res, refreshToken) => {
    res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        sameSite: "strict",
        maxAge: REFRESH_COOKIE_MAX_AGE,
    });
};

const register = async (req, res) => {
    try {
        const { name, email, password, phone, type = "USER" } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ message: "name, email and password are required" });
        }

        if (!phone) {
            return res.status(400).json({ message: "phone is required" });
        }

        if (type === "DELIVERY_PARTNER") {
            const existing = await DeliveryPartner.findOne({ $or: [{ email }, { phone }] });

            if (existing) {
                return res.status(400).json({ message: "Delivery partner already exists" });
            }

            const passwordHash = await bcrypt.hash(password, 12);

            const partner = await DeliveryPartner.create({
                name: name,
                phone: phone,
                email: email,
                passwordHash: passwordHash
            });

            const { accessToken, refreshToken } = generateTokens(partner._id, "DELIVERY_PARTNER");

            setRefreshCookie(res, refreshToken);

            return res.status(201).json({
                message: "Delivery partner registered successfully",
                id: partner._id,
                name: partner.name,
                accessToken,
            });
        }

        const existing = await User.findOne({ email });

        if (existing) {
            return res.status(400).json({ message: "Email is already registered" });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const user = await User.create({
            name: name,
            phone: phone,
            email: email,
            passwordHash: passwordHash
        });

        const { accessToken, refreshToken } = generateTokens(user._id, "USER");

        setRefreshCookie(res, refreshToken);

        return res.status(201).json({
            message: "User registered successfully",
            id: user._id,
            name: user.name,
            accessToken,
        });
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
};

const login = async (req, res) => {
    try {
        const { email, password, type = "USER" } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "email and password are required" });
        }

        if (type === "DELIVERY_PARTNER") {
            const partner = await DeliveryPartner.findOne({ email: email });

            if (!partner || !(await bcrypt.compare(password, partner.passwordHash))) {
                return res.status(401).json({ message: "Invalid credentials" });
            }

            const { accessToken, refreshToken } = generateTokens(partner._id, "DELIVERY_PARTNER");

            setRefreshCookie(res, refreshToken);

            return res.json({
                message: "Login successful",
                id: partner._id,
                name: partner.name,
                accessToken,
            });
        }

        const user = await User.findOne({ email });

        if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const { accessToken, refreshToken } = generateTokens(user._id, "USER");

        setRefreshCookie(res, refreshToken);

        return res.json({
            message: "Login successful",
            id: user._id,
            name: user.name,
            accessToken,
        });
    } catch (error) {
        return res.status(401).json({ message: error.message });
    }
};

const refresh = (req, res) => {
    try {
        const token = req.cookies?.refreshToken;

        if (!token) {
            return res.status(401).json({ message: "Refresh token missing" });
        }
        const decoded = verifyRefreshToken(token);
        const { accessToken, refreshToken } = generateTokens(decoded.id, decoded.role);

        setRefreshCookie(res, refreshToken);

        return res.json({ accessToken });
    } catch {
        return res.status(401).json({ message: "Invalid or expired refresh token" });
    }
};

const logout = (_req, res) => {
    res.clearCookie("refreshToken", {
        httpOnly: true,
        sameSite: "strict",
    });

    return res.json({ message: "Logged out successfully" });
};

module.exports = { register, login, refresh, logout };
