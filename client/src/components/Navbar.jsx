import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <nav className="flex justify-between items-center bg-gray-100 border-b border-gray-300 p-4 mb-6">
      <div className="flex gap-4 items-center">
        <Link
          to={user?.role === "USER" ? "/order" : "/delivery"}
          className="font-bold text-lg border-r border-gray-400 pr-4"
        >
          {user?.role === "USER" ? "Order Food" : "Delivery Food"}
        </Link>
        {user && (
          user.role === "USER" ?
            <Link to="/delivery" className="text-blue-600 hover:underline">Go to Delivery</Link>
            : <Link to="/order" className="text-blue-600 hover:underline">Go to Orders</Link>
        )
        }
        {!user && (
          <>
            <Link to="/login" className="text-blue-600 hover:underline">Login</Link>
            <Link to="/register" className="text-blue-600 hover:underline">Register</Link>
          </>
        )}
      </div>
      {user && (
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-700">
            {user.name}
          </span>
          <button
            onClick={handleLogout}
            className="bg-red-500 text-white px-3 py-1 rounded text-sm cursor-pointer"
          >
            Logout
          </button>
        </div>
      )}
    </nav>
  );
}
