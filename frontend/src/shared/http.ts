import axios from "axios";

export const API = axios.create({
    baseURL: "http://localhost:5000",
    headers: {
        "Content-Type": "application/json",
    },
    withCredentials: true,
});

const refreshAPI = axios.create({
    baseURL: "http://localhost:5000",
    headers: {
        "Content-Type": "application/json",
    },
    withCredentials: true,
});

// Use an access token with every request
API.interceptors.request.use((config) => {
    const token = localStorage.getItem("access_token");
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Create object api error
export class ApiError extends Error {
    status: number | undefined;
    code: string | undefined;
    constructor(status: number | undefined, message: string, code?: string) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

// Error response format
const toApiError = (err: unknown) => {
    if (axios.isAxiosError(err)) {
        const serverMessage = err.response?.data?.error ?? err.response?.data?.message;
        return new ApiError(
            err.response?.status ?? 0,
            typeof serverMessage === "string" ? serverMessage : "Lỗi kết nối máy chủ",
        );
    }
    return new ApiError(undefined, err instanceof Error ? err.message : "Lỗi không xác định");
};

// Axios requests and the chat stream can expire at the same time.
let pendingRefresh: Promise<string> | null = null;

async function requestNewToken(): Promise<string> {
    try {
        const response = await refreshAPI.post("/api/refresh");
        const token = response.data.access_token;
        localStorage.setItem("access_token", token);
        return token;
    } catch (error) {
        localStorage.removeItem("access_token");
        window.dispatchEvent(new Event("auth:expired"));
        throw toApiError(error);
    }
}

export function refreshAccessToken(): Promise<string> {
    if (!pendingRefresh) {
        pendingRefresh = requestNewToken().finally(() => {
            pendingRefresh = null;
        });
    }
    return pendingRefresh;
}

API.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        const isExpired =
            error.response?.status === 401 && error.response?.data?.error === "Token has expired";
        if (!isExpired || !originalRequest || originalRequest._retry) {
            throw toApiError(error);
        }
        originalRequest._retry = true;
        await refreshAccessToken();
        return API(originalRequest);
    },
);
