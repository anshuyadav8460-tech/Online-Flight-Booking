
const API_BASE_URL = "https://online-flight-booking.onrender.com/api";

// Login ke baad token save karne ke liye
function saveToken(token) {
  localStorage.setItem("token", token);
}

// Saved token access karne ke liye
function getToken() {
  return localStorage.getItem("token");
}

// Backend API call
async function apiRequest(endpoint, options = {}) {
  const token = getToken();

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
}
