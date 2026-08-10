const Order = require("../models/Order");
const { decrypt } = require("../utils/crypto");
const { getRedis } = require("../config/redis");
const { getIO } = require("../socket");

const CACHE_KEY = "available-orders";
const CACHE_TTL = 30;

const getCache = async () => {
    const redis = getRedis();

    if (!redis) {
        console.warn("Redis unavailable. Skipping cache get.");
        return null;
    }

    try {
        const cached = await redis.get(CACHE_KEY);
        return cached ? JSON.parse(cached) : null;
    } catch (error) {
        console.error("Failed to get Redis cache:", error.message);
        return null;
    }
};

const setCache = async (orders) => {
    const redis = getRedis();

    if (!redis) {
        console.warn("Redis unavailable. Skipping cache set.");
        return;
    }

    try {
        await redis.set(CACHE_KEY, JSON.stringify(orders), { EX: CACHE_TTL });
    } catch (error) {
        console.error("Failed to set Redis cache:", error.message);
    }
};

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

const decryptForPartner = (order) => {
    const obj = order.toObject ? order.toObject() : { ...order };
    obj.customerName = decrypt(obj.customerName);
    obj.pickup.address = decrypt(obj.pickup?.address);
    obj.delivery.address = decrypt(obj.delivery?.address);
    obj.customerPhone = decrypt(obj.customerPhone);
    return obj;
};

const decryptAvailableForPartner = (order) => {
    const obj = order.toObject ? order.toObject() : { ...order };
    delete obj.customerName;
    delete obj.customerPhone;
    delete obj.customerEmail;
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

const getAvailableOrders = async (req, res) => {
    try {
        const cached = await getCache();

        if (cached) {
            return res.json({ source: "redis", orders: cached });
        }

        const orders = await Order.find({ status: "AVAILABLE" }).sort({ createdAt: 1 });
        const sanitized = orders.map(decryptAvailableForPartner);

        await setCache(sanitized);

        return res.json({ source: "mongodb", orders: sanitized });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const acceptOrder = async (req, res) => {
    try {
        const order = await Order.findOneAndUpdate(
            { _id: req.params.orderId, status: "AVAILABLE" },
            { $set: { status: "ASSIGNED", deliveryPartner: req.user.id, assignedAt: new Date() } },
            { new: true }
        ).populate("deliveryPartner", "name");

        if (!order) {
            return res.status(409).json({ message: "Order is no longer available" });
        }

        await clearCache();

        const decrypted = decryptForPartner(order);

        emitSocketEvent("available_orders_updated", null, "delivery_partners");
        emitSocketEvent("user_orders_updated", { action: "status", order: decrypted }, `user:${order.userId}`);
        emitSocketEvent("partner_current_order_updated", { order: decrypted }, `user:${req.user.id}`);

        return res.json({ message: "Order accepted", order: decrypted });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const currentOrder = async (req, res) => {
    try {
        const order = await Order.findOne({
            deliveryPartner: req.user.id,
            status: { $in: ["ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"] },
        }).populate("deliveryPartner", "name");

        return res.json({ order: order ? decryptForPartner(order) : null });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const updateOrderStatus = async (req, res) => {
    try {
        const { status: newStatus } = req.body;

        const order = await Order.findOne({ _id: req.params.orderId, deliveryPartner: req.user.id }).populate("deliveryPartner", "name");

        if (!order) {
            return res.status(404).json({ message: "Order not found or not assigned to you" });
        }

        const transitions = {
            ASSIGNED: ["PICKED_UP"],
            PICKED_UP: ["OUT_FOR_DELIVERY"],
            OUT_FOR_DELIVERY: ["DELIVERED"],
        };

        if (!transitions[order.status]?.includes(newStatus)) {
            return res.status(400).json({
                message: `Invalid transition: ${order.status} → ${newStatus}`,
            });
        }

        order.status = newStatus;
        if (newStatus === "PICKED_UP") order.pickedUpAt = new Date();
        if (newStatus === "OUT_FOR_DELIVERY") order.outForDeliveryAt = new Date();
        if (newStatus === "DELIVERED") order.deliveredAt = new Date();

        await order.save();

        const decrypted = decryptForPartner(order);

        emitSocketEvent("user_orders_updated", { action: "status", order: decrypted }, `user:${order.userId}`);
        emitSocketEvent(
            "partner_current_order_updated",
            { order: newStatus === "DELIVERED" ? null : decrypted },
            `user:${req.user.id}`
        );

        return res.json({ message: "Order status updated", order: decrypted });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

module.exports = { getAvailableOrders, acceptOrder, currentOrder, updateOrderStatus };