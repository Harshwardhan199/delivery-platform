import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api";
import { useAuth } from "../context/AuthContext";
import { socket, updateSocketAuth } from "../socket";

export default function Delivery() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [availableOrders, setAvailableOrders] = useState([]);
  const [currentOrder, setCurrentOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchAvailableOrders = async () => {
    try {
      const availableRes = await apiFetch("/orders/available").catch(() => ({ orders: [] }));
      setAvailableOrders(availableRes.orders || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const profileRes = await apiFetch("/delivery-partners/profile").catch(() => null);
      if (profileRes) setProfile(profileRes.partner);

      await fetchAvailableOrders();

      const currentRes = await apiFetch("/orders/current").catch(() => ({ order: null }));
      setCurrentOrder(currentRes.order || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user || user.role === "USER") {
      navigate("/login", { replace: true });
      return;
    }

    fetchData();
    updateSocketAuth();

    const handleAvailableUpdated = () => {
      fetchAvailableOrders();
    };

    const handleCurrentUpdated = (data) => {
      if (data && data.order !== undefined) {
        setCurrentOrder(data.order);
      } else {
        fetchData();
      }
      fetchAvailableOrders();
    };

    socket.on("available_orders_updated", handleAvailableUpdated);
    socket.on("partner_current_order_updated", handleCurrentUpdated);

    return () => {
      socket.off("available_orders_updated", handleAvailableUpdated);
      socket.off("partner_current_order_updated", handleCurrentUpdated);
    };
  }, [user, navigate]);

  const handleAcceptOrder = async (orderId) => {
    setError("");
    setSuccess("");
    try {
      await apiFetch(`/orders/${orderId}/accept`, { method: "POST" });
      setSuccess("Order accepted successfully!");
      fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    setError("");
    setSuccess("");
    try {
      await apiFetch(`/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      setSuccess(`Order status updated to ${newStatus}!`);
      fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  const getNextStatusAction = (status) => {
    switch (status) {
      case "ASSIGNED":
        return { label: "Mark Picked Up", next: "PICKED_UP" };
      case "PICKED_UP":
        return { label: "Mark Out for Delivery", next: "OUT_FOR_DELIVERY" };
      case "OUT_FOR_DELIVERY":
        return { label: "Mark Delivered", next: "DELIVERED" };
      default:
        return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-4 flex flex-col gap-6">
      <h2 className="text-2xl font-bold">Delivery Partner Portal</h2>

      {user && user.role !== "DELIVERY_PARTNER" && (
        <div className="p-3 bg-yellow-100 border border-yellow-400 text-yellow-800 rounded text-sm">
          Warning: You are logged in as {user.role}. Delivery partner features require a DELIVERY_PARTNER account.
        </div>
      )}

      {error && <div className="p-3 bg-red-50 border border-red-300 text-red-700 rounded text-sm">{error}</div>}
      {success && <div className="p-3 bg-green-50 border border-green-300 text-green-700 rounded text-sm">{success}</div>}

      {/* Profile Overview */}
      {profile && (
        <div className="border border-gray-300 p-4 rounded bg-white flex justify-between items-center">
          <div>
            <h3 className="font-semibold text-lg">{profile.name}</h3>
            <p className="text-sm text-gray-600">Email: {profile.email} | Phone: {profile.phone}</p>
          </div>
        </div>
      )}

      {/* Current Active Order */}
      <div className="border border-gray-300 p-4 rounded bg-white">
        <h3 className="text-lg font-semibold mb-3">Current Active Order</h3>

        {loading ? (
          <p className="text-gray-500">Loading current order...</p>
        ) : currentOrder ? (
          <div className="border border-blue-200 bg-blue-50 p-4 rounded flex flex-col gap-3">
            <div className="flex justify-between items-start">
              <div>
                <span className="font-bold text-lg">{currentOrder.orderNumber}</span>
                <span className="ml-3 px-2 py-1 text-xs rounded font-semibold bg-blue-200 text-blue-800">
                  {currentOrder.status}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
              <div>
                <strong>Customer:</strong> {currentOrder.customerName} ({currentOrder.customerPhone})
              </div>
              <div>
                <strong>Pickup Address:</strong> {currentOrder.pickup?.address}
              </div>
              <div>
                <strong>Delivery Address:</strong> {currentOrder.delivery?.address}
              </div>
              <div>
                <strong>Amount:</strong> ${currentOrder.amount} | <strong>Fee:</strong> ${currentOrder.deliveryFee}
              </div>
            </div>

            {getNextStatusAction(currentOrder.status) && (
              <div className="mt-2">
                <button
                  onClick={() =>
                    handleUpdateStatus(currentOrder._id, getNextStatusAction(currentOrder.status).next)
                  }
                  className="bg-blue-600 text-white px-4 py-2 rounded text-sm cursor-pointer"
                >
                  {getNextStatusAction(currentOrder.status).label}
                </button>
              </div>
            )}
          </div>
        ) : (
          <p className="text-gray-500">No active order assigned at the moment.</p>
        )}
      </div>

      {/* Available Orders to Accept */}
      <div className="border border-gray-300 p-4 rounded bg-white">
        <h3 className="text-lg font-semibold mb-3">Available Orders for Pickup</h3>

        {loading ? (
          <p className="text-gray-500">Loading available orders...</p>
        ) : availableOrders.length === 0 ? (
          <p className="text-gray-500">No available orders right now.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {availableOrders.map((order) => (
              <div key={order._id} className="border border-gray-200 p-4 rounded flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold">{order.orderNumber}</span>
                  <button
                    onClick={() => handleAcceptOrder(order._id)}
                    disabled={Boolean(currentOrder)}
                    className={`px-3 py-1 rounded text-sm text-white cursor-pointer ${currentOrder ? "bg-gray-400 cursor-not-allowed" : "bg-green-600"
                      }`}
                  >
                    {currentOrder ? "Finish Current Order First" : "Accept Order"}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                  <div>
                    <strong>Pickup:</strong> {order.pickup?.address}
                  </div>
                  <div>
                    <strong>Delivery:</strong> {order.delivery?.address}
                  </div>
                  <div>
                    <strong>Delivery Fee:</strong> ${order.deliveryFee}
                  </div>
                  <div>
                    <strong>Amount:</strong> ${order.amount}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
