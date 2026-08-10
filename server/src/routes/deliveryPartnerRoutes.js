const express = require("express");

const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");

const { getProfile } = require("../controllers/deliveryPartnerController");

const router = express.Router();

router.use(authenticate);
router.use(authorize("DELIVERY_PARTNER"));

router.get("/profile", getProfile);

module.exports = router;