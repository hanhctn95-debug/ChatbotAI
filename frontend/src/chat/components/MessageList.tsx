import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Message } from "../types";

type MessageListProps = {
    messages: Message[];
    isLoading: boolean;
    onRetry: (index: number) => void;
    onViewImage: (url: string) => void;
};

export default function MessageList({ messages, isLoading, onRetry, onViewImage }: MessageListProps) {
    return (
        <div className="mx-auto w-full max-w-3xl space-y-4">
            {messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-500">
                    Chưa có tin nhắn nào. Hãy bắt đầu trò chuyện!
                </div>
            ) : (
                messages.map((msg, index) => {
                    const isUser = msg.role === "user";

                    return (
                        <div
                            key={index}
                            className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}
                        >
                            <div
                                className={
                                    isUser
                                        ? "ml-auto flex max-w-[75%] flex-col items-end gap-2"
                                        : "w-full text-sm leading-7 text-slate-900"
                                }
                            >
                                {isUser && msg.imagePreviewUrl && (
                                    <div className="h-20 w-24 overflow-hidden rounded-xl border border-slate-300">
                                        <img
                                            src={msg.imagePreviewUrl}
                                            alt="Ảnh đính kèm"
                                            className="h-full w-full cursor-zoom-in object-cover"
                                            onClick={() =>
                                                msg.imagePreviewUrl && onViewImage(msg.imagePreviewUrl)
                                            }
                                        />
                                    </div>
                                )}
                                {(!isUser || msg.content.trim()) && (
                                    <div
                                        className={
                                            isUser
                                                ? "w-fit rounded-2xl rounded-br-md bg-blue-50 px-4 py-3 text-sm leading-7 text-slate-900 shadow-sm"
                                                : "w-full"
                                        }
                                    >
                                        <div className="prose prose-slate prose-a:text-blue-700 max-w-none [&>p]:my-0">
                                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                                {msg.content}
                                            </ReactMarkdown>
                                        </div>
                                    </div>
                                )}

                                {/* Show retry controls only for incomplete replies. */}
                                {(msg.incomplete || msg.retrying) && (
                                    <div className="mt-3 flex flex-wrap items-center gap-2">
                                        {msg.retrying ? (
                                            <span className="text-xs text-slate-600">
                                                Đang thử lại, vui lòng chờ...
                                            </span>
                                        ) : (
                                            <>
                                                <span className="text-xs text-slate-600">
                                                    Phản hồi chưa hoàn tất
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={isLoading}
                                                    onClick={() => onRetry(index)}
                                                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-medium text-blue-700 transition-colors hover:border-blue-400 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                                                    aria-label="Thử lại phản hồi"
                                                >
                                                    <svg
                                                        aria-hidden="true"
                                                        viewBox="0 0 16 16"
                                                        fill="none"
                                                        className="h-3.5 w-3.5"
                                                    >
                                                        <path
                                                            d="M13.2 6A5.5 5.5 0 0 0 3.1 4.2L2 5.5M2 5.5V2.8M2 5.5h2.7M2.8 10A5.5 5.5 0 0 0 12.9 11.8L14 10.5m0 0v2.7m0-2.7h-2.7"
                                                            stroke="currentColor"
                                                            strokeWidth="1.4"
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                        />
                                                    </svg>
                                                    Thử lại
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })
            )}
        </div>
    );
}
