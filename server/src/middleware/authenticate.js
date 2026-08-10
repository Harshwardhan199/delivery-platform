const { verifyAccessToken } = require("../utils/jwt");
const User = require("../models/User");
const DeliveryPartner = require("../models/DeliveryPartner");

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = verifyAccessToken(token);

    const Model = decoded.role === "DELIVERY_PARTNER" ? DeliveryPartner : User;
    const account = await Model.findById(decoded.id);

    if (!account || account.tokenVersion !== decoded.tokenVersion) {
      return res.status(401).json({
        message: "Invalid or expired token",
      });
    }

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }
};

module.exports = authenticate;