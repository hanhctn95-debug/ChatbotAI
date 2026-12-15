import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Conversation } from "../types";

type SidebarProps = {
    conversations: Conversation[];
    selectedConversationId: string;
    onSelect: (id: string) => void;
    onCreate: () => void;
    onDelete: (id: string) => void;
    onRename: (id: string, title: string) => Promise<boolean>;
    onLogout: () => void;
};

export default function ConversationSidebar({
    conversations,
    selectedConversationId,
    onSelect,
    onCreate,
    onDelete,
    onRename,
    onLogout,
}: SidebarProps) {
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [renameId, setRenameId] = useState<string | null>(null);
    const [newTitle, setNewTitle] = useState("");

    function closeRename() {
        setRenameId(null);
        setNewTitle("");
    }

    async function saveTitle(id: string) {
        if (await onRename(id, newTitle)) closeRename();
    }

    useEffect(() => {
        function handleClickOutside() {
            closeRename();
            setOpenMenuId(null);
        }
        if (openMenuId || renameId) {
            window.addEventListener("click", handleClickOutside);
        }
        return () => window.removeEventListener("click", handleClickOutside);
    }, [openMenuId, renameId]);

    return (
        <>
            <aside className="flex flex-col w-64 border-r border-slate-700 p-4">
                <Link to="/" className="mb-4 text-sm hover:underline">
                    ← Cửa hàng
                </Link>
                <h2 className="mb-4 text-lg font-semibold">Cuộc trò chuyện</h2>
                <button onClick={onCreate} className="w-full rounded-lg bg-blue-600 px-3 py-2 text-sm">
                    Cuộc trò chuyện mới
                </button>
                <div className="mt-4 flex-1 overflow-y-auto custom-scrollbar">
                    {conversations.map((conversation) => {
                        const isSelected = conversation.id === selectedConversationId;
                        const isMenuOpen = conversation.id === openMenuId;
                        return (
                            <div
                                onClick={() => onSelect(conversation.id)}
                                key={conversation.id}
                                className={`relative group flex items-center justify-between w-full rounded-lg p-2 mb-1 text-sm hover:bg-slate-800 cursor-pointer
                            ${isSelected ? "bg-slate-700/60" : ""}`}
                            >
                                <span className="truncate flex-1 text-left">{conversation.title}</span>
                                <button
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        setOpenMenuId(openMenuId ? null : conversation.id); // If the menu closed, set the id to open it. If the menu is open set null to close
                                    }}
                                    className={`px-2 py-0.5 rounded text-slate-400 hover:text-white hover:bg-slate-600
                                        ${isMenuOpen ? "block" : "invisible group-hover:visible"}`}
                                >
                                    ...
                                </button>
                                {isMenuOpen && (
                                    <div
                                        className="absolute right-0 top-full mt-1 w-32 bg-slate-800 border border-slate-600 rounded-md shadow-lg z-50 overflow-hidden"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        <button
                                            className="w-full text-left px-3 py-2 text-sm hover:bg-slate-700 text-slate-200"
                                            onClick={() => {
                                                setRenameId(conversation.id);
                                                setOpenMenuId(null);
                                            }}
                                        >
                                            Đổi tên
                                        </button>
                                        <button
                                            className="w-full text-left px-3 py-2 text-sm hover:bg-slate-700 text-red-400"
                                            onClick={() => {
                                                onDelete(conversation.id);
                                                setOpenMenuId(null);
                                            }}
                                        >
                                            Xóa
                                        </button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
                <button
                    type="button"
                    onClick={onLogout}
                    className="w-full mt-4 rounded-lg hover:bg-red-600 px-4 py-2 text-sm border"
                >
                    Đăng xuất
                </button>
            </aside>
            {renameId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div
                        className="w-full max-w-md rounded-xl bg-slate-800 border border-slate-700 p-6 text-white shadow-xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <h3 className="text-lg font-semibold mb-4">Đổi tên cuộc trò chuyện</h3>

                        <input
                            type="text"
                            placeholder="Nhập tên mới..."
                            className="w-full rounded-lg bg-slate-900 border border-slate-600 px-4 py-2.5 text-sm outline-none focus:border-blue-500 mb-6"
                            value={newTitle}
                            onChange={(event) => setNewTitle(event.target.value)}
                        />
                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                className="rounded-lg px-4 py-2 text-sm bg-slate-700 hover:bg-slate-600 transition-colors"
                                onClick={() => {
                                    closeRename();
                                }}
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="rounded-lg px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 transition-colors font-medium"
                                onClick={() => {
                                    saveTitle(renameId);
                                }}
                            >
                                Đổi tên
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
