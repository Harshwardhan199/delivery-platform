const DeliveryPartner = require("../models/DeliveryPartner");

const getProfile = async (req, res) => {
  try {
    const partner = await DeliveryPartner.findById(
      req.user.id
    ).select("-passwordHash");

    if (!partner) {
      return res.status(404).json({
        message: "Delivery partner not found",
      });
    }

    res.json({ partner });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = { getProfile };