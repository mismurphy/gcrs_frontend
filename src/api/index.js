import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

// Request interceptor to add Bearer token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("authToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// authMiddleware answers 403 for a dead token and a dead account, so those
// still end the session. Every other 403 is a rights denial from requireRight
// or a service - the user is properly logged in and just can't do this one
// thing, and throwing them out to /login loses whatever they were doing.
const SESSION_ENDING_403 = [
  "Invalid or expired token",
  "Employee deleted or inactive",
  "This login has been deactivated",
];

const endsSession = (response) => {
  if (!response) return false;
  if (response.status === 401) return true;
  return response.status === 403 && SESSION_ENDING_403.includes(response.data?.message);
};

// Response interceptor to handle unauthorized errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error(error);
    // error.response is undefined when the request never landed (server down,
    // CORS, offline) - reading .status off it unguarded threw a TypeError that
    // masked the real error.
    if (endsSession(error.response)) {
      localStorage.clear();
      // Optional: redirect to login page
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;



