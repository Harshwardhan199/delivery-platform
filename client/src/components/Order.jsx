import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api";
import { useAuth } from "../context/AuthContext";
import { socket, updateSocketAuth } from "../socket";

export default function Order() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Create order state
  const [pickupAddress, setPickupAddress] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("");

  // Edit order state
  const [editingOrderId, setEditingOrderId] = useState(null);
  const [editDeliveryAddress, setEditDeliveryAddress] = useState("");

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const data = await apiFetch("/users/orders");
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user || user.role !== "USER") {
      navigate("/login", { replace: true });
      return;
    }

    fetchOrders();
    updateSocketAuth();

    const handleUserOrdersUpdated = () => {
      fetchOrders();
    };

    socket.on("user_orders_updated", handleUserOrdersUpdated);

    return () => {
      socket.off("user_orders_updated", handleUserOrdersUpdated);
    };
  }, [user, navigate]);

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      await apiFetch("/users/orders", {
        method: "POST",
        body: JSON.stringify({
          pickupAddress,
          deliveryAddress,
          amount: Number(amount),
          deliveryFee: Number(deliveryFee),
        }),
      });
      setSuccess("Order created successfully!");
      setPickupAddress("");
      setDeliveryAddress("");
      setAmount("");
      setDeliveryFee("");
      fetchOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateOrder = async (orderId) => {
    setError("");
    setSuccess("");
    try {
      await apiFetch(`/users/orders/${orderId}`, {
        method: "PATCH",
        body: JSON.stringify({ deliveryAddress: editDeliveryAddress }),
      });
      setSuccess("Order updated successfully!");
      setEditingOrderId(null);
      setEditDeliveryAddress("");
      fetchOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteOrder = async (orderId) => {
    setError("");
    setSuccess("");
    try {
      await apiFetch(`/users/orders/${orderId}`, {
        method: "DELETE",
      });
      setSuccess("Order deleted successfully!");
      fetchOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  const currentOrders = orders.filter((o) => o.status !== "DELIVERED");
  const historyOrders = orders.filter((o) => o.status === "DELIVERED");

  const renderOrderCard = (order) => (
    <div key={order._id} className="border border-gray-200 p-4 rounded flex flex-col gap-2">
      <div className="flex justify-between items-start">
        <div>
          <span className="font-bold">{order.orderNumber}</span>
          <span className="ml-2 px-2 py-0.5 text-xs rounded border border-gray-400 bg-gray-50">
            {order.status}
          </span>
        </div>
        <span className="text-sm text-gray-600">
          Created: {new Date(order.createdAt).toLocaleString()}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm mt-2">
        <div>
          <strong>Pickup:</strong> {order.pickup?.address}
        </div>
        <div>
          <strong>Delivery:</strong>{" "}
          {editingOrderId === order._id ? (
            <div className="flex gap-2 items-center mt-1">
              <input
                type="text"
                value={editDeliveryAddress}
                onChange={(e) => setEditDeliveryAddress(e.target.value)}
                className="border border-gray-300 p-1 rounded text-sm"
              />
              <button
                onClick={() => handleUpdateOrder(order._id)}
                className="bg-blue-600 text-white px-2 py-1 rounded text-xs cursor-pointer"
              >
                Save
              </button>
              <button
                onClick={() => setEditingOrderId(null)}
                className="bg-gray-300 text-black px-2 py-1 rounded text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            order.delivery?.address
          )}
        </div>
        <div>
          <strong>Amount:</strong> ${order.amount} | <strong>Fee:</strong> ${order.deliveryFee}
        </div>
        <div>
          <strong>Delivery Partner:</strong> {order.deliveryPartner?.name || "Not assigned"}
        </div>
      </div>

      {order.status === "AVAILABLE" && editingOrderId !== order._id && (
        <div className="flex gap-2 mt-2">
          <button
            onClick={() => {
              setEditingOrderId(order._id);
              setEditDeliveryAddress(order.delivery?.address || "");
            }}
            className="bg-yellow-500 text-white px-3 py-1 rounded text-xs cursor-pointer"
          >
            Edit Delivery Address
          </button>
          <button
            onClick={() => handleDeleteOrder(order._id)}
            className="bg-red-600 text-white px-3 py-1 rounded text-xs cursor-pointer"
          >
            Delete Order
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto p-4 flex flex-col gap-6">
      <h2 className="text-2xl font-bold">User Orders</h2>

      {user && user.role !== "USER" && (
        <div className="p-3 bg-yellow-100 border border-yellow-400 text-yellow-800 rounded text-sm">
          Warning: You are currently logged in as a {user.role}. User orders operations require a USER account.
        </div>
      )}

      {error && <div className="p-3 bg-red-50 border border-red-300 text-red-700 rounded text-sm">{error}</div>}
      {success && <div className="p-3 bg-green-50 border border-green-300 text-green-700 rounded text-sm">{success}</div>}

      {/* Create Order Form */}
      <div className="border border-gray-300 p-4 rounded bg-white">
        <h3 className="text-lg font-semibold mb-3">Create New Order</h3>
        <form onSubmit={handleCreateOrder} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">Pickup Address</label>
            <input
              type="text"
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              required
              className="border border-gray-300 p-2 rounded"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">Delivery Address</label>
            <input
              type="text"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              required
              className="border border-gray-300 p-2 rounded"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">Amount ($)</label>
            <input
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="border border-gray-300 p-2 rounded"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium">Delivery Fee ($)</label>
            <input
              type="number"
              step="0.01"
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
              required
              className="border border-gray-300 p-2 rounded"
            />
          </div>

          <div className="md:col-span-2">
            <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded cursor-pointer">
              Create Order
            </button>
          </div>
        </form>
      </div>

      {/* Current Orders */}
      <div className="border border-gray-300 p-4 rounded bg-white">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Current Orders</h3>
          <button onClick={fetchOrders} className="text-sm bg-gray-200 px-3 py-1 rounded cursor-pointer">
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="text-gray-500">Loading orders...</p>
        ) : currentOrders.length === 0 ? (
          <p className="text-gray-500">No active orders.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {currentOrders.map(renderOrderCard)}
          </div>
        )}
      </div>

      {/* Delivered Orders under Your Order History */}
      <div className="border border-gray-300 p-4 rounded bg-white">
        <h3 className="text-lg font-semibold mb-4">Your Order History</h3>

        {loading ? (
          <p className="text-gray-500">Loading orders...</p>
        ) : historyOrders.length === 0 ? (
          <p className="text-gray-500">No delivered orders in history.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {historyOrders.map(renderOrderCard)}
          </div>
        )}
      </div>
    </div>
  );
}
