const Order = require("../models/Order");
const User = require("../models/User");

const { encrypt, decrypt } = require("../utils/crypto");
const { getRedis } = require("../config/redis");
const { getIO } = require("../socket");

const CACHE_KEY = "available-orders";

const clearCache = async () => {
    const redis = getRedis();

    if (!redis) {
        console.warn("Redis unavailable. Skipping cache clear.");
        return;
    }

    try {
        await redis.del(CACHE_KEY);
    } catch (error) {
        console.error("Failed to clear Redis cache:", error.message);
    }
};

const generateOrderNumber = () => `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const decryptOrder = (order) => {
    const obj = order.toObject ? order.toObject() : { ...order };

    if (obj.customerName) obj.customerName = decrypt(obj.customerName);
    if (obj.customerPhone) obj.customerPhone = decrypt(obj.customerPhone);
    if (obj.customerEmail) obj.customerEmail = decrypt(obj.customerEmail);
    if (obj.pickup?.address) obj.pickup.address = decrypt(obj.pickup?.address);
    if (obj.delivery?.address) obj.delivery.address = decrypt(obj.delivery?.address);

    return obj;
};

const emitSocketEvent = (event, payload, room) => {
    try {
        const io = getIO();
        if (room) {
            io.to(room).emit(event, payload);
        } else {
            io.emit(event, payload);
        }
    } catch (e) {
        console.warn("Socket emit error:", e.message);
    }
};

const createOrder = async (req, res) => {
    try {
        const {
            pickupAddress,
            deliveryAddress,
            amount,
            deliveryFee
        } = req.body;

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }
        const order = await Order.create({
            userId: req.user.id,
            orderNumber: generateOrderNumber(),

            customerName: encrypt(user.name),
            customerPhone: encrypt(user.phone),
            customerEmail: encrypt(user.email),

            pickup: { address: encrypt(pickupAddress) },
            delivery: { address: encrypt(deliveryAddress) },

            amount,
            deliveryFee,
            status: "AVAILABLE",
        });

        await clearCache();

        const decrypted = decryptOrder(order);

        emitSocketEvent("available_orders_updated", null, "delivery_partners");
        emitSocketEvent("user_orders_updated", { action: "create", order: decrypted }, `user:${req.user.id}`);

        return res.status(201).json({ message: "Order created", order: decrypted });
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
};

const getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find({ userId: req.user.id })
            .populate("deliveryPartner", "name")
            .sort({ createdAt: -1 });

        return res.json({ orders: orders.map(decryptOrder) });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const getOneOrder = async (req, res) => {
    try {
        const order = await Order.findOne({ _id: req.params.orderId, userId: req.user.id }).populate("deliveryPartner", "name");

        if (!order) return res.status(404).json({ message: "Order not found" });

        return res.json({ order: decryptOrder(order) });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const updateOrder = async (req, res) => {
    try {
        const order = await Order.findOne({ _id: req.params.orderId, userId: req.user.id });

        if (!order) return res.status(404).json({ message: "Order not found" });

        if (order.status !== "AVAILABLE") {
            return res.status(400).json({ message: "Order can no longer be updated" });
        }

        const data = req.body;

        if (data.deliveryAddress !== undefined) order.delivery.address = encrypt(data.deliveryAddress);

        await order.save();
        await clearCache();

        const decrypted = decryptOrder(order);

        emitSocketEvent("available_orders_updated", null, "delivery_partners");
        emitSocketEvent("user_orders_updated", { action: "update", order: decrypted }, `user:${req.user.id}`);

        return res.json({ message: "Order updated", order: decrypted });
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
};

const removeOrder = async (req, res) => {
    try {
        const order = await Order.findOne({ _id: req.params.orderId, userId: req.user.id });

        if (!order) return res.status(404).json({ message: "Order not found" });

        if (order.status !== "AVAILABLE") {
            return res.status(400).json({ message: "Order can no longer be deleted" });
        }

        await order.deleteOne();
        await clearCache();

        emitSocketEvent("available_orders_updated", null, "delivery_partners");
        emitSocketEvent("user_orders_updated", { action: "delete", orderId: req.params.orderId }, `user:${req.user.id}`);

        return res.json({ message: "Order deleted" });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

module.exports = { createOrder, getAllOrders, getOneOrder, updateOrder, removeOrder };