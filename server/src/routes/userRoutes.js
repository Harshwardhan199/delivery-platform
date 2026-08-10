const express = require("express");

const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");

const { createOrder, getAllOrders, getOneOrder, updateOrder, removeOrder } = require("../controllers/userController");

const router = express.Router();

router.use(authenticate);
router.use(authorize("USER"));

router.post("/orders", createOrder);

router.get("/orders", getAllOrders);

router.get("/orders/:orderId", getOneOrder);

router.patch("/orders/:orderId", updateOrder);

router.delete("/orders/:orderId", removeOrder);

module.exports = router;