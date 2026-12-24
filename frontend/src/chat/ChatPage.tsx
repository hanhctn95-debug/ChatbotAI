import { useState, useEffect, useRef, type SubmitEvent } from "react";
import { useParams, useNavigate } from "react-router";
import { logout } from "../auth/api";
import { ApiError } from "../shared/http";
import {
    createConversation,
    getConversations,
    getMessages,
    sendMessage,
    deleteConversation,
    renameConversation,
    generateTitle,
} from "./api";
import type { Conversation, Message } from "./types";
import ConversationSidebar from "./components/ConversationSidebar";
import MessageList from "./components/MessageList";
import MessageComposer from "./components/MessageComposer";

type ChatPageProps = {
    onLogoutSuccess: (token: string | null) => void;
};

type ScrollSnapshot = {
    top: number;
    atBottom: boolean;
};

function ChatPage({ onLogoutSuccess }: ChatPageProps) {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [error, setError] = useState("");
    const [messagesByConversationId, setMessagesByConversationId] = useState<Record<string, Message[]>>({});
    const [inputMessage, setInputMessage] = useState("");
    const messageImageUrlRef = useRef<string[]>([]);
    const [selectedImage, setSelectedImage] = useState<File | null>(null);
    const [imageViewerUrl, setImageViewerUrl] = useState<string | null>();
    const [isLoading, setIsLoading] = useState(false);
    const activeAbortControllerRef = useRef<AbortController | null>(null);

    // Scroll
    const chatContainerRef = useRef<HTMLDivElement>(null);
    const scrollPositionRef = useRef<Record<string, ScrollSnapshot>>({});

    // navigate URL by conversation id
    const { conversationId } = useParams<{ conversationId: string }>();
    const navigate = useNavigate();
    const selectedConversationId = conversationId ?? "";
    function setSelectedConversationId(id: string | null) {
        navigate(id ? `/chat/${id}` : `/chat`);
    }

    function handleChatScroll() {
        const element = chatContainerRef.current;
        if (!element) return;

        const atBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
        if (selectedConversationId) {
            scrollPositionRef.current[selectedConversationId] = {
                top: element.scrollTop,
                atBottom: atBottom,
            };
        }
    }

    function removeRequestMessages(conversationId: string, requestId: string) {
        setMessagesByConversationId((prev) => {
            const current = prev[conversationId] ?? [];
            const assistantIndex = current.findIndex(
                (message) => message.role === "assistant" && message.requestId === requestId,
            );

            if (assistantIndex <= 0 || current[assistantIndex - 1].role !== "user") {
                return prev;
            }

            const updated = current.filter(
                (_, index) => index !== assistantIndex && index !== assistantIndex - 1,
            );

            return { ...prev, [conversationId]: updated };
        });
    }

    const selectedMessages = messagesByConversationId[selectedConversationId];
    const messages = selectedMessages ?? [];

    // Restore the saved position or follow the latest message after the DOM updates.
    useEffect(() => {
        const element = chatContainerRef.current;
        if (!element || !selectedConversationId || selectedMessages === undefined) return;

        const snapshot = scrollPositionRef.current[selectedConversationId];
        const maxScrollTop = Math.max(0, element.scrollHeight - element.clientHeight);
        const nextTop = snapshot && !snapshot.atBottom ? Math.min(snapshot.top, maxScrollTop) : maxScrollTop;

        element.scrollTop = nextTop;

        const atBottom = maxScrollTop - nextTop < 80;
        scrollPositionRef.current[selectedConversationId] = {
            top: nextTop,
            atBottom,
        };
    }, [selectedConversationId, selectedMessages]);

    // Handle log out
    async function onLogout() {
        await logout();
        onLogoutSuccess(null);
    }

    // Load all conversations when starting the page
    useEffect(() => {
        async function loadConversations() {
            try {
                const data = await getConversations();
                setConversations(data);
            } catch (error) {
                if (error instanceof ApiError) {
                    if (error.status === 500) {
                        setError("Lỗi máy chủ");
                        return;
                    }
                    setError("Đã xảy ra lỗi khi tải cuộc trò chuyện");
                    return;
                }
                setError("Đã xảy ra lỗi khi tải cuộc trò chuyện");
            }
        }
        loadConversations();
    }, []);

    // Load messages
    useEffect(() => {
        if (!selectedConversationId) return;
        async function loadMessages() {
            try {
                const data = await getMessages(selectedConversationId);
                setMessagesByConversationId((prev) => {
                    if (prev[selectedConversationId] !== undefined) return prev;
                    return { ...prev, [selectedConversationId]: data };
                });
            } catch (error) {
                if (error instanceof ApiError) {
                    if (error.status === 500) {
                        setError("Lỗi máy chủ");
                        return;
                    }
                    if (error.status === 403) {
                        setError("Bạn không có quyền truy cập cuộc trò chuyện này");
                        return;
                    }
                    if (error.status === 404) {
                        setError("Cuộc trò chuyện đã bị xóa hoặc không tồn tại");
                        return;
                    }
                    setError("Lỗi không thể tải tin nhắn");
                    return;
                }
                setError("Lỗi không thể tải tin nhắn");
            }
        }
        loadMessages();
    }, [selectedConversationId]);

    // Handle create new conversation
    async function handleCreateNewConversation() {
        try {
            setSelectedConversationId("");
        } catch (error) {
            if (error instanceof ApiError) {
                if (error.status === 500) {
                    setError("Lỗi máy chủ");
                    return;
                }
                setError("Xảy ra lỗi khi tạo cuộc trò chuyện");
                return;
            }
            setError("Xảy ra lỗi khi tạo cuộc trò chuyện");
        }
    }

    // Handle send messages
    async function handleSendMessages(event: SubmitEvent<HTMLElement>) {
        event.preventDefault();
        if (!inputMessage.trim() && !selectedImage) return;

        let targetConversationId = selectedConversationId;
        const isNewConversation = !targetConversationId;
        const userMessage = inputMessage;
        const imageToSend = selectedImage;
        setInputMessage("");
        setIsLoading(true);
        // Give each new send a unique ID; retries reuse the ID stored on its assistant message.
        const requestId = crypto.randomUUID();

        let assistantMessageAdded = false;
        const abortController = new AbortController();
        activeAbortControllerRef.current = abortController;
        try {
            if (isNewConversation) {
                const newConv = await createConversation();
                targetConversationId = newConv.id;
                setConversations((prev) => [newConv, ...prev]);
                setSelectedConversationId(newConv.id);
            }

            scrollPositionRef.current[targetConversationId] = {
                top: chatContainerRef.current?.scrollTop ?? 0,
                atBottom: true,
            };

            const messageImagePreviewUrl = imageToSend ? URL.createObjectURL(imageToSend) : undefined;
            if (messageImagePreviewUrl) {
                messageImageUrlRef.current.push(messageImagePreviewUrl);
            }

            setMessagesByConversationId((prev) => {
                const updated = prev[targetConversationId] ? [...prev[targetConversationId]] : [];
                return {
                    ...prev,
                    [targetConversationId]: [
                        ...updated,
                        { role: "user", content: userMessage, imagePreviewUrl: messageImagePreviewUrl },
                        { role: "assistant", content: "", requestId },
                    ],
                };
            });
            assistantMessageAdded = true;

            // Move the active conversation to the top of the list.
            if (!isNewConversation) {
                setConversations((preConversations) => {
                    const activeConversation = preConversations.find(
                        (conv) => conv.id === targetConversationId,
                    );
                    if (!activeConversation) return preConversations;
                    const Conversations = preConversations.filter((conv) => conv.id !== targetConversationId);
                    return [activeConversation, ...Conversations];
                });
            }

            if (isNewConversation) {
                void generateTitle(targetConversationId, userMessage)
                    .then((data) => {
                        setConversations((prev) =>
                            prev.map((conv) =>
                                conv.id === targetConversationId ? { ...conv, title: data.title } : conv,
                            ),
                        );
                    })
                    .catch(() => {
                        setError("Lỗi sinh tiêu đề cuộc trò truyện");
                    });
            }

            setSelectedImage(null);
            await sendMessage(
                targetConversationId,
                userMessage,
                requestId,
                (chunk) => {
                    setMessagesByConversationId((prev) => {
                        const updated = [...prev[targetConversationId]];
                        const last = updated[updated.length - 1];
                        updated[updated.length - 1] = { ...last, content: last.content + chunk };
                        return { ...prev, [targetConversationId]: updated };
                    });
                },
                abortController.signal,
                imageToSend,
            );
        } catch (error) {
            if (abortController.signal.aborted) {
                removeRequestMessages(targetConversationId, requestId);
                setInputMessage(userMessage);
                return;
            }
            if (assistantMessageAdded) {
                // Keep the partial reply visible and mark it as retryable.
                setMessagesByConversationId((prev) => {
                    const lastIndex = prev[targetConversationId].length - 1;
                    const lastMessage = prev[targetConversationId][lastIndex];
                    if (!lastMessage || lastMessage.role !== "assistant") return prev;
                    const updated = [...prev[targetConversationId]];
                    updated[lastIndex] = { ...lastMessage, incomplete: true };
                    return { ...prev, [targetConversationId]: updated };
                });
            }
            if (error instanceof ApiError) {
                if (error.status === 404) {
                    setError("Không tìm thấy cuộc trò chuyện");
                    return;
                }
                if (error.status === 403) {
                    setError("Bạn không có quyền truy cập cuộc trò truyện này");
                    return;
                }
                if (error.status === 400) {
                    setError("Tin nhắn không hợp lệ");
                    return;
                }
                if (error.status === 500) {
                    setError("Lỗi máy chủ");
                    return;
                }
                if (error.status === 502) {
                    setError(error.message);
                    return;
                }
                setError("Lỗi phản hồi từ máy chủ");
                return;
            }
            setError("Lỗi không thể gửi tin nhắn");
        } finally {
            if (activeAbortControllerRef.current === abortController) {
                activeAbortControllerRef.current = null;
            }
            setIsLoading(false);
        }
    }

    // Retry a message when incomplete
    async function handleRetryMessage(assistantIndex: number) {
        // The user message is immediately before the assistant; its request ID identifies this send.
        const assistantMessage = messages[assistantIndex];
        const userMessage = messages[assistantIndex - 1];
        const requestId = assistantMessage?.requestId;

        if (isLoading || !selectedConversationId) return;
        if (assistantMessage?.role !== "assistant" || !assistantMessage.incomplete) return;
        if (!requestId || !userMessage || userMessage.role !== "user") {
            setError("Không tìm thấy thông tin yêu cầu để thử lại");
            return;
        }

        setIsLoading(true);
        setError("");
        // Clear the partial reply before replaying or regenerating the response.
        setMessagesByConversationId((prev) => {
            const updated = prev[selectedConversationId].map((item, index) =>
                index === assistantIndex ? { ...item, content: "", incomplete: true, retrying: true } : item,
            );
            return { ...prev, [selectedConversationId]: updated };
        });

        const abortController = new AbortController();
        activeAbortControllerRef.current = abortController;
        try {
            // A 409/processing response means the original request is active; poll with the same ID.
            for (let attempt = 0; attempt < 100; attempt++) {
                try {
                    await sendMessage(
                        selectedConversationId,
                        userMessage.content,
                        requestId,
                        (chunk) => {
                            setMessagesByConversationId((prev) => {
                                const updated = [...prev[selectedConversationId]].map((item, index) =>
                                    index === assistantIndex
                                        ? { ...item, content: item.content + chunk }
                                        : item,
                                );
                                return { ...prev, [selectedConversationId]: updated };
                            });
                        },
                        abortController.signal,
                        selectedImage,
                    );
                    // sendMessage resolves only after the SSE done event arrives.
                    setMessagesByConversationId((prev) => {
                        const updated = [...prev[selectedConversationId]].map((item, index) =>
                            index === assistantIndex ? { ...item, incomplete: false } : item,
                        );
                        return { ...prev, [selectedConversationId]: updated };
                    });
                    return;
                } catch (retryError) {
                    if (abortController.signal.aborted) {
                        removeRequestMessages(selectedConversationId, requestId);
                        setInputMessage(userMessage.content);
                        return;
                    }

                    // Poll again only for processing responses; surface other errors to the user.
                    if (
                        !(retryError instanceof ApiError) ||
                        retryError.code !== "processing" ||
                        attempt === 99
                    ) {
                        throw retryError;
                    }
                    await new Promise((resolve) => setTimeout(resolve, 1500));
                }
            }
        } catch (retryError) {
            setMessagesByConversationId((prev) => {
                const updated = [...prev[selectedConversationId]].map((item, index) =>
                    index === assistantIndex ? { ...item, incomplete: true, retrying: false } : item,
                );
                return { ...prev, [selectedConversationId]: updated };
            });
            if (retryError instanceof ApiError && retryError.code === "processing") {
                setError("Yêu cầu vẫn đang xử lý. Vui lòng thử lại sau.");
            } else {
                setError(retryError instanceof ApiError ? retryError.message : "Lỗi không thể gửi tin nhắn");
            }
        } finally {
            if (activeAbortControllerRef.current === abortController) {
                activeAbortControllerRef.current = null;
            }
            setMessagesByConversationId((prev) => {
                const updated = [...prev[selectedConversationId]].map((item, index) =>
                    index === assistantIndex ? { ...item, retrying: false } : item,
                );
                return { ...prev, [selectedConversationId]: updated };
            });
            setIsLoading(false);
        }
    }

    // Delete conversation
    async function handleDeleteConversation(idToDelete: string) {
        if (!idToDelete) return;
        const data = await deleteConversation(idToDelete);
        if (data.error) {
            setError("Lỗi không thể xóa, vui lòng thử lại sau");
            return;
        }
        setConversations((preConversations) => {
            return preConversations.filter((conv) => conv.id !== idToDelete);
        });
        if (selectedConversationId === idToDelete) {
            setMessagesByConversationId((prev) => {
                const updated = { ...prev };
                delete updated[idToDelete];
                return updated;
            });
            setSelectedConversationId("");
        }
    }

    async function handleRenameConversation(idToRename: string, newTitle: string) {
        try {
            const data = await renameConversation(idToRename, newTitle);
            setConversations((preConversation) => {
                return preConversation.map((conv) =>
                    conv.id === idToRename ? { ...conv, title: data.title } : conv,
                );
            });
            return true;
        } catch {
            setError("Lỗi khi đổi tên");
            return false;
        }
    }

    // Delete error in 4 seconds
    useEffect(() => {
        if (!error) return;
        const timer = setTimeout(() => setError(""), 4000);
        return () => clearTimeout(timer);
    }, [error]);

    useEffect(() => {
        const urls = messageImageUrlRef.current;
        return () => urls.forEach((url) => URL.revokeObjectURL(url));
    }, []);

    return (
        <main className="flex h-screen bg-white text-slate-900">
            {error && (
                <div
                    role="alert"
                    className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-lg"
                >
                    <span>{error}</span>
                    <button
                        type="button"
                        aria-label="Đóng"
                        onClick={() => setError("")}
                        className="text-red-600 hover:text-red-900"
                    >
                        X
                    </button>
                </div>
            )}
            <ConversationSidebar
                conversations={conversations}
                selectedConversationId={selectedConversationId}
                onSelect={setSelectedConversationId}
                onCreate={handleCreateNewConversation}
                onDelete={handleDeleteConversation}
                onRename={handleRenameConversation}
                onLogout={onLogout}
            />
            <section className="flex flex-1 flex-col">
                <header className="flex justify-center border-b border-slate-200 p-4">
                    <h1 className="text-lg font-semibold text-blue-600">CHATBOT</h1>
                </header>
                <div
                    className="flex-1 overflow-y-auto px-4 py-6"
                    ref={chatContainerRef}
                    onScroll={handleChatScroll}
                >
                    <MessageList
                        messages={messages}
                        isLoading={isLoading}
                        onRetry={handleRetryMessage}
                        onViewImage={setImageViewerUrl}
                    />
                </div>
                <MessageComposer
                    inputMessage={inputMessage}
                    selectedImage={selectedImage}
                    isLoading={isLoading}
                    onInputChange={setInputMessage}
                    onSelectImage={setSelectedImage}
                    onViewImage={setImageViewerUrl}
                    onError={setError}
                    onSubmit={handleSendMessages}
                    onStop={() => activeAbortControllerRef.current?.abort()}
                />
            </section>
            {imageViewerUrl && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Xem ảnh"
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-6"
                    onClick={() => setImageViewerUrl(null)}
                >
                    <button
                        type="button"
                        aria-label="Đóng ảnh"
                        className="absolute right-5 top-5 rounded-full bg-slate-800 px-3 py-2 text-white hover:bg-slate-700"
                        onClick={() => setImageViewerUrl(null)}
                    >
                        X
                    </button>

                    <img
                        src={imageViewerUrl}
                        alt={selectedImage?.name ?? "Ảnh đã chọn"}
                        className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain"
                        onClick={(event) => event.stopPropagation()}
                    />
                </div>
            )}
        </main>
    );
}

export default ChatPage;
