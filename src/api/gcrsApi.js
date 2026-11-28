import axios from "axios";

// GCRS screens talk to gcrs_backend; login and profile still go to murphy_backend through api/index.js.
const gcrsApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

gcrsApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("authToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Same messages gcrs_backend's auth middleware sends for a dead session; any other 403 is a rights denial.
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

gcrsApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (endsSession(error.response)) {
      localStorage.clear();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default gcrsApi;
