import { API } from "../shared/http";

// Login
export const login = async (email: string, password: string) => {
    const response = await API.post(`/api/login`, {
        email: email,
        password: password,
    });
    return response.data;
};

// Register
export const register = async (email: string, password: string) => {
    const response = await API.post(`/api/register`, {
        email: email,
        password: password,
    });
    return response.data;
};

// Log out
export const logout = async () => {
    const response = await API.post("/api/logout");
    localStorage.removeItem("access_token");
    return response.data;
};
