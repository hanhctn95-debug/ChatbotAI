import { useState, useEffect, useRef, type ChangeEvent, type SubmitEvent } from "react";

type ComposerProps = {
    inputMessage: string;
    selectedImage: File | null;
    isLoading: boolean;
    onInputChange: (text: string) => void;
    onSelectImage: (image: File | null) => void;
    onViewImage: (url: string) => void;
    onError: (message: string) => void;
    onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
    onStop: () => void;
};

export default function MessageComposer({
    inputMessage,
    selectedImage,
    isLoading,
    onInputChange,
    onSelectImage,
    onViewImage,
    onError,
    onSubmit,
    onStop,
}: ComposerProps) {
    const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
    const messageInputRef = useRef<HTMLTextAreaElement>(null);
    const oneLineHeightRef = useRef<number | null>(null);
    const [isMultilineInput, setIsMultilineInput] = useState(false);

    // Auto resize text area to fit content (max 200px)
    useEffect(() => {
        const textarea = messageInputRef.current;
        if (!textarea) return;
        textarea.style.height = "auto";

        if (oneLineHeightRef.current === null) {
            oneLineHeightRef.current = textarea.scrollHeight;
        }
        if (inputMessage.length === 0) {
            setIsMultilineInput(false);
        } else if (
            textarea.scrollHeight > oneLineHeightRef.current &&
            !isMultilineInput &&
            oneLineHeightRef.current !== null
        ) {
            setIsMultilineInput(true);
        }

        const maxHeight = 200;
        textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
        textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
    }, [inputMessage, isMultilineInput]);

    // Handle choose image
    function handleChooseImage(event: ChangeEvent<HTMLInputElement>) {
        const input = event.currentTarget;
        const file = input.files?.[0];

        if (!file) return;
        input.value = "";

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(file.type)) {
            onError("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            onError("File ảnh không được lớn hơn 5 MB");
            return;
        }

        onSelectImage(file);
    }

    // Show image preview url
    useEffect(() => {
        if (!selectedImage) {
            setImagePreviewUrl(null);
            return;
        }
        const objectUrl = URL.createObjectURL(selectedImage);
        setImagePreviewUrl(objectUrl);

        return () => URL.revokeObjectURL(objectUrl);
    }, [selectedImage]);

    return (
        <form onSubmit={onSubmit} className="bg-white p-3">
            <div className="mx-auto flex w-full max-w-3xl flex-wrap items-end gap-2 rounded-3xl border border-slate-300 bg-white px-3 py-2 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100">
                <div className={`flex items-center gap-2 ${isMultilineInput ? "order-2" : "order-1"}`}>
                    <label
                        htmlFor="chat-image-upload"
                        aria-label="Đính kèm ảnh"
                        title="Đính kèm ảnh"
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                    >
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            className="h-5 w-5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                        >
                            <path d="M12 5v14M5 12h14" />
                        </svg>
                    </label>

                    <input
                        id="chat-image-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={handleChooseImage}
                        disabled={isLoading}
                    />
                </div>
                {selectedImage && imagePreviewUrl && (
                    <div className="order-0 basis-full">
                        <div className="relative h-20 w-24 overflow-hidden rounded-xl border border-slate-300">
                            <img
                                src={imagePreviewUrl}
                                alt={selectedImage.name}
                                className="h-full w-full object-cover"
                                onClick={() => onViewImage(imagePreviewUrl)}
                            />
                            <button
                                type="button"
                                onClick={() => onSelectImage(null)}
                                aria-label="Gỡ ảnh đã chọn"
                                className="absolute right-1 top-1 rounded-full bg-black/70 px-2 py-1 text-xs text-white hover:bg-black"
                            >
                                X
                            </button>
                        </div>
                    </div>
                )}
                <textarea
                    rows={1}
                    onKeyDown={(event) => {
                        if (event.key !== "Enter" || event.shiftKey) return;
                        if (event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                    }}
                    ref={messageInputRef}
                    value={inputMessage}
                    placeholder="Nhập tin nhắn..."
                    className={`min-w-0 resize-none bg-transparent px-2 py-2 text-[15px] leading-5 text-slate-900 outline-none placeholder:text-slate-500 ${
                        isMultilineInput ? "order-1 basis-full" : "order-2 flex-1"
                    }`}
                    disabled={isLoading}
                    onChange={(event) => onInputChange(event.target.value)}
                />
                <div className="order-3 ml-auto flex items-center">
                    {isLoading ? (
                        <button
                            key="stop"
                            type="button"
                            onClick={(event) => {
                                event.preventDefault();
                                onStop();
                            }}
                            aria-label="Dừng tạo phản hồi"
                            title="Dừng"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700"
                        >
                            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 fill-current">
                                <rect x="3" y="3" width="10" height="10" rx="1.5" />
                            </svg>
                        </button>
                    ) : (
                        <button
                            key="send"
                            type="submit"
                            disabled={!inputMessage.trim() && !selectedImage}
                            aria-label="Gửi tin nhắn"
                            title="Gửi"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                className="h-5 w-5"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M12 19V5M5 12l7-7 7 7" />
                            </svg>
                        </button>
                    )}
                </div>
            </div>
        </form>
    );
}
