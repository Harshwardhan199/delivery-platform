const express = require("express");

const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");

const { getAvailableOrders, acceptOrder, currentOrder, updateOrderStatus } = require("../controllers/orderController");

const router = express.Router();

router.use(authenticate);
router.use(authorize("DELIVERY_PARTNER"));

router.get("/available", getAvailableOrders);
router.post("/:orderId/accept", acceptOrder);
router.get("/current", currentOrder);
router.patch("/:orderId/status", updateOrderStatus);

module.exports = router;