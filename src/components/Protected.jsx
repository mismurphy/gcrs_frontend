
export default async function Protected() {
    const token = localStorage.getItem("authToken");
    const baseURL = import.meta.env.VITE_API_URL;
    if (!token) return false;

    try {
        const response = await fetch(`${baseURL}/api/auth/token-validation`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                authorization: `Bearer ${token}`,
            },
        });

        return response.ok;
    } catch {
        return false;
    }
}
