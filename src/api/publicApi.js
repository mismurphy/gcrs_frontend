import axios from "axios";

// Axios instance for PUBLIC (unauthenticated) pages.
// Deliberately has no Bearer-token request interceptor and no 401 -> /login
// redirect, so a logged-out visitor is never bounced away from a public form.
const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

export default publicApi;
