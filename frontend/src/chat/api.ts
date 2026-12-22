import { API, ApiError, refreshAccessToken } from "../shared/http";

export const getConversations = async () => {
    const response = await API.get("/api/conversations");
    return response.data;
};

// Create conversation
export const createConversation = async () => {
    const response = await API.post("/api/conversations");
    return response.data;
};

// Generate title
export const generateTitle = async (conversationId: string, userMessage: string) => {
    const response = await API.post(`/api/conversations/generate-title/${conversationId}`, {
        user_message: userMessage,
    });
    return response.data;
};

// Delete conversation
export const deleteConversation = async (conversationId: string) => {
    const response = await API.delete(`/api/conversations/${conversationId}`);
    return response.data;
};

// Rename conversation
export const renameConversation = async (conversationId: string, newTitle: string) => {
    const response = await API.patch(`/api/conversations/${conversationId}`, {
        new_title: newTitle,
    });
    return response.data;
};

// Get messages by conversation id
export const getMessages = async (conversationId: string) => {
    const response = await API.get(`/api/conversations/${conversationId}/messages`);
    return response.data;
};

// Send message (streaming)
export const sendMessage = async (
    conversationId: string,
    message: string,
    requestId: string,
    onChunk: (text: string) => void,
    signal?: AbortSignal,
    image?: File | null,
) => {
    const url = `${API.defaults.baseURL}/api/chat/${conversationId}`;

    const doFetch = (token: string | null) => {
        const formData = new FormData();
        formData.append("request_id", requestId);
        formData.append("message", message);

        if (image) formData.append("image", image);
        return fetch(url, {
            method: "POST",
            credentials: "include",
            headers: {
                ...(token && { Authorization: `Bearer ${token}` }),
            },
            body: formData,
            signal,
        });
    };

    let res = await doFetch(localStorage.getItem("access_token"));

    // Refresh token if expired
    if (res.status === 401) {
        const body = await res
            .clone()
            .json()
            .catch(() => null);
        if (body?.error === "Token has expired") {
            const newToken = await refreshAccessToken();
            res = await doFetch(newToken);
        }
    }

    if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new ApiError(res.status, body?.error ?? "Lỗi kết nối máy chủ", body?.status);
    }

    // Read stream SSE
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Mỗi sự kiện SSE kết thúc bằng một dòng trống
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? ""; // phần chưa đủ sự kiện, giữ lại cho lần đọc sau

        for (const raw of events) {
            let event = "message";
            let data = "";
            for (const line of raw.split("\n")) {
                if (line.startsWith("event: ")) event = line.slice(7);
                else if (line.startsWith("data: ")) data = line.slice(6);
            }
            if (!data) continue;

            const parsed = JSON.parse(data);
            if (event === "error") throw new ApiError(500, parsed);
            if (event === "done") return;
            onChunk(parsed);
        }
    }
    throw new ApiError(500, "SSE failed: Unexpected end of stream");
};
