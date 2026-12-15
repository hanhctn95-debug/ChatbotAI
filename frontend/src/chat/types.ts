export type Conversation = {
    id: string;
    title: string;
};

export type Message = {
    content: string;
    role: "user" | "assistant";
    incomplete?: boolean;
    retrying?: boolean;
    requestId?: string;
    imagePreviewUrl?: string;
};
