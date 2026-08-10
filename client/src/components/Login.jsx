import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [type, setType] = useState("USER");
  const [error, setError] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const userData = await login(email, password, type);
      if (userData.role === "DELIVERY_PARTNER") {
        navigate("/delivery");
      } else {
        navigate("/order");
      }
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 border border-gray-300 rounded bg-white">
      <h2 className="text-xl font-bold mb-4">Login</h2>
      {error && <div className="mb-4 text-red-600 border border-red-300 bg-red-50 p-2 rounded text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Account Type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="border border-gray-300 p-2 rounded"
          >
            <option value="USER">User (Customer)</option>
            <option value="DELIVERY_PARTNER">Delivery Partner</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="border border-gray-300 p-2 rounded"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="border border-gray-300 p-2 rounded"
          />
        </div>

        <button type="submit" className="bg-blue-600 text-white p-2 rounded cursor-pointer mt-2">
          Login
        </button>
      </form>

      <div className="mt-4 text-sm text-center">
        Don't have an account? <Link to="/register" className="text-blue-600 underline">Register</Link>
      </div>
    </div>
  );
}
